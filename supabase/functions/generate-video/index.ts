// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Veo model fallback chain
const MODEL_CHAIN = [
  'veo-3.1-generate-preview',
  'veo-3.0-generate-001',
  'veo-2.0-generate-001',
];

interface StartResult {
  ok: boolean;
  operationName?: string;
  status?: number;
  errorBody?: string;
  reason?: 'quota' | 'billing' | 'prompt' | 'temporary' | 'unknown';
}

function classify(status: number, body: string): StartResult['reason'] {
  const lower = body.toLowerCase();
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) return 'quota';
  if (lower.includes('failed_precondition') || lower.includes('billing') || lower.includes('exclusively available')) return 'billing';
  if (status >= 500 || lower.includes('unavailable') || lower.includes('deadline_exceeded')) return 'temporary';
  if (status === 400) return 'prompt';
  return 'unknown';
}

async function startOperation(model: string, prompt: string, aspectRatio: string, key: string): Promise<StartResult> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:predictLongRunning?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { aspectRatio: aspectRatio || '16:9', sampleCount: 1, durationSeconds: 8 },
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, status: res.status, errorBody: text, reason: classify(res.status, text) };
  }
  const op = await res.json();
  if (!op.name) return { ok: false, status: 500, errorBody: 'no operation name' };
  return { ok: true, operationName: op.name };
}

// Background worker: polls Google, downloads video, uploads to storage, updates job row.
async function processJob(params: {
  jobId: string;
  trace: string;
  userId: string;
  prompt: string;
  aspectRatio: string;
  googleKey: string;
  admin: ReturnType<typeof createClient>;
}) {
  const { jobId, trace, userId, prompt, aspectRatio, googleKey, admin } = params;
  const log = (...a: unknown[]) => console.log(`[${trace}]`, ...a);
  const fail = async (msg: string) => {
    log('FAIL:', msg);
    await admin.from('video_generation_jobs').update({
      status: 'failed', error_message: msg, completed_at: new Date().toISOString(),
    }).eq('id', jobId);
  };

  try {
    await admin.from('video_generation_jobs').update({
      status: 'processing', started_at: new Date().toISOString(),
    }).eq('id', jobId);

    // Try each model
    let operationName: string | null = null;
    let usedModel: string | null = null;
    let sawCapacity = false;
    for (const model of MODEL_CHAIN) {
      log('Trying model:', model);
      const r = await startOperation(model, prompt, aspectRatio, googleKey);
      if (r.ok && r.operationName) {
        operationName = r.operationName; usedModel = model; break;
      }
      log('Model failed:', model, r.status, r.reason, r.errorBody?.slice(0, 200));
      if (r.reason === 'quota' || r.reason === 'billing' || r.reason === 'temporary') { sawCapacity = true; continue; }
      if (r.reason === 'prompt') {
        return await fail('Your prompt was rejected by the video engine. Try rephrasing it (avoid editing instructions like "cut to" or "split-screen" — describe one continuous shot).');
      }
    }
    if (!operationName || !usedModel) {
      return await fail(sawCapacity
        ? '🎬 Aeterna Video is overloaded right now. Your prompt is okay — please try again in a few minutes.'
        : 'Video generation is temporarily unavailable. Please try again shortly.');
    }
    log('Operation started via', usedModel, operationName);
    await admin.from('video_generation_jobs').update({ model_used: usedModel }).eq('id', jobId);

    // Poll up to ~5 min
    const maxAttempts = 60;
    let pollData: any = null;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const pr = await fetch(`https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${googleKey}`);
      if (!pr.ok) { log('Poll http', pr.status); continue; }
      pollData = await pr.json();
      if (pollData.done) break;
      log(`Poll ${i + 1}/${maxAttempts} — still running`);
    }
    if (!pollData?.done) return await fail('Video generation timed out. Please try again.');
    if (pollData.error) return await fail(pollData.error.message || 'Video generation failed.');

    const videos = pollData.response?.generateVideoResponse?.generatedSamples;
    const videoUri = videos?.[0]?.video?.uri;
    if (!videoUri) return await fail('No video was generated. Try a different prompt.');

    const dlUrl = new URL(videoUri); dlUrl.searchParams.set('key', googleKey);
    const vr = await fetch(dlUrl.toString());
    if (!vr.ok) return await fail('Failed to download generated video from the engine.');
    const bytes = new Uint8Array(await vr.arrayBuffer());

    // Upload to storage
    const path = `${userId}/video-${Date.now()}-${trace.slice(0, 8)}.mp4`;
    const { error: upErr } = await admin.storage.from('user-creations').upload(path, bytes, {
      contentType: 'video/mp4', upsert: false,
    });
    if (upErr) { log('Upload error', upErr); return await fail('Generated video could not be saved.'); }
    const { data: urlData } = admin.storage.from('user-creations').getPublicUrl(path);
    const publicUrl = urlData.publicUrl;

    // Save to user creations
    await admin.from('user_creations').insert({
      user_id: userId, type: 'video', url: publicUrl, prompt,
      metadata: { aspectRatio, model: usedModel, trace },
    });

    // Consume credit
    const { data: creditCheck } = await admin.rpc('check_video_limit', { p_user_id: userId });
    log('credit check post-success:', JSON.stringify(creditCheck));

    // Award rank
    await admin.rpc('add_rank_points', { p_user_id: userId, p_points: 50 });

    await admin.from('video_generation_jobs').update({
      status: 'completed', video_url: publicUrl, completed_at: new Date().toISOString(),
    }).eq('id', jobId);
    log('Completed.');
  } catch (e) {
    log('Worker exception', e);
    await fail(e instanceof Error ? e.message : 'Unexpected error.');
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Authentication required.' }, 401);

    const url = new URL(req.url);
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authErr } = await admin.auth.getUser(token);
    if (authErr || !user) return json({ error: 'Invalid session.' }, 401);

    // GET = poll job status by traceId or id
    if (req.method === 'GET') {
      const traceId = url.searchParams.get('traceId');
      const jobId = url.searchParams.get('jobId');
      if (!traceId && !jobId) return json({ error: 'traceId or jobId required' }, 400);
      const q = admin.from('video_generation_jobs').select('*').eq('user_id', user.id).limit(1);
      const { data, error } = traceId ? await q.eq('trace_id', traceId).maybeSingle() : await q.eq('id', jobId!).maybeSingle();
      if (error) return json({ error: error.message }, 500);
      if (!data) return json({ error: 'Job not found' }, 404);
      return json({ job: data });
    }

    // POST = enqueue a new generation job
    const body = await req.json().catch(() => ({}));
    const { prompt, aspectRatio = '16:9', traceId: clientTrace } = body;
    const trace = clientTrace || `vid-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return json({ error: 'Prompt is required.', traceId: trace }, 400);
    }
    if (prompt.trim().length > 2000) {
      return json({ error: 'Prompt too long (max 2000 characters).', traceId: trace }, 400);
    }
    if (!['16:9', '9:16'].includes(aspectRatio)) {
      return json({ error: 'Invalid aspect ratio.', traceId: trace }, 400);
    }

    const googleKey = Deno.env.get('GOOGLE_AI_STUDIO_KEY');
    if (!googleKey) {
      console.error(`[${trace}] GOOGLE_AI_STUDIO_KEY not configured`);
      return json({ error: 'Video engine is offline. Please contact support.', traceId: trace }, 500);
    }

    // Pre-check credits
    const { data: pre } = await admin.from('user_subscriptions')
      .select('plan, daily_video_count, video_credits').eq('user_id', user.id).maybeSingle();
    if (!pre) return json({ error: 'No subscription found.', traceId: trace }, 403);
    const dailyLimit = pre.plan === 'aeterna' ? 20 : pre.plan === 'pro' ? 2 : 0;
    const dailyAvail = (pre.plan === 'pro' || pre.plan === 'aeterna') && pre.daily_video_count < dailyLimit;
    if (!dailyAvail && (pre.video_credits ?? 0) <= 0) {
      return json({ error: '🎬 No video credits remaining. Refill or wait for daily reset.', traceId: trace }, 402);
    }

    // Create job row
    const { data: job, error: insErr } = await admin.from('video_generation_jobs').insert({
      user_id: user.id, prompt: prompt.trim(), aspect_ratio: aspectRatio, trace_id: trace, status: 'queued',
    }).select('id').single();
    if (insErr || !job) {
      console.error(`[${trace}] insert job error`, insErr);
      return json({ error: 'Could not queue your video. Please try again.', traceId: trace }, 500);
    }

    console.log(`[${trace}] Enqueued job ${job.id}, starting background worker`);

    // Run worker in background — keeps running after response is sent.
    const workerPromise = processJob({
      jobId: job.id, trace, userId: user.id, prompt: prompt.trim(),
      aspectRatio, googleKey, admin,
    });
    // @ts-ignore EdgeRuntime is provided by Supabase
    if (typeof EdgeRuntime !== 'undefined' && (EdgeRuntime as any).waitUntil) {
      // @ts-ignore
      EdgeRuntime.waitUntil(workerPromise);
    } else {
      workerPromise.catch((e) => console.error(`[${trace}] background worker rejected`, e));
    }

    return json({ jobId: job.id, traceId: trace, status: 'queued' }, 202);
  } catch (e) {
    console.error('generate-video top-level error:', e);
    return json({ error: 'Unexpected error in video service.' }, 500);
  }
});
