import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Return errors as 200 so supabase.functions.invoke surfaces the message instead of
// the generic "Edge Function returned a non-2xx status code".
const errJson = (message: string, status = 200) =>
  new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

// Veo model fallback chain — when one is rate-limited or unavailable we try the next.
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

function classifyGoogleError(status: number, body: string): StartResult['reason'] {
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
        parameters: {
          aspectRatio: aspectRatio || '16:9',
          sampleCount: 1,
          durationSeconds: 8,
        },
      }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    const reason = classifyGoogleError(res.status, text);
    console.warn(`Model ${model} start error ${res.status} (${reason}):`, text.slice(0, 400));
    return { ok: false, status: res.status, errorBody: text, reason };
  }

  const op = await res.json();
  if (!op.name) {
    return { ok: false, status: 500, errorBody: 'no operation name' };
  }
  return { ok: true, operationName: op.name };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errJson('Authentication required.');

    const { prompt, aspectRatio } = await req.json();

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return errJson('Prompt is required.');
    }
    if (prompt.trim().length > 2000) {
      return errJson('Prompt too long (max 2000 characters).');
    }

    const GOOGLE_AI_STUDIO_KEY = Deno.env.get('GOOGLE_AI_STUDIO_KEY');
    if (!GOOGLE_AI_STUDIO_KEY) {
      console.error('GOOGLE_AI_STUDIO_KEY is not configured');
      return errJson('Video engine is offline. Please contact support.');
    }

    console.log('Starting video generation with prompt:', prompt.substring(0, 100));

    // Try each model in the fallback chain until one accepts the request.
    let operationName: string | null = null;
    let usedModel: string | null = null;
    let lastStatus = 0;
    let lastBody = '';
    let sawCapacityIssue = false;

    for (const model of MODEL_CHAIN) {
      const result = await startOperation(model, prompt, aspectRatio, GOOGLE_AI_STUDIO_KEY);
      if (result.ok && result.operationName) {
        operationName = result.operationName;
        usedModel = model;
        console.log(`Using model: ${model}`);
        break;
      }
      lastStatus = result.status || 0;
      lastBody = result.errorBody || '';
      if (result.reason === 'quota' || result.reason === 'billing' || result.reason === 'temporary') {
        sawCapacityIssue = true;
        continue;
      }
      // Only true invalid-argument 400s are prompt rejections. Billing/precondition 400s are capacity issues.
      if (result.reason === 'prompt') {
        return errJson('Your prompt was rejected by the video engine. Try rephrasing it (avoid editing instructions like "cut to" or "split-screen" — describe one continuous shot).');
      }
    }

    if (!operationName || !usedModel) {
      console.error('All Veo models exhausted. Last status:', lastStatus, lastBody.slice(0, 300));
      if (sawCapacityIssue) {
        return errJson('🎬 Aeterna Video is overloaded right now. Your prompt is okay — please try again in a few minutes.');
      }
      return errJson('Video generation is temporarily unavailable. Please try again shortly.');
    }

    console.log('Operation started:', operationName);

    // Poll for completion (max ~3 minutes)
    const maxAttempts = 36;
    const pollInterval = 5000;

    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, pollInterval));

      const pollResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${GOOGLE_AI_STUDIO_KEY}`
      );

      if (!pollResponse.ok) {
        console.error('Poll error:', pollResponse.status);
        continue;
      }

      const pollData = await pollResponse.json();

      if (pollData.done) {
        if (pollData.error) {
          console.error('Generation failed:', JSON.stringify(pollData.error));
          return errJson(pollData.error.message || 'Video generation failed. Try a different prompt.');
        }

        const videos = pollData.response?.generateVideoResponse?.generatedSamples;
        if (!videos || videos.length === 0) {
          return errJson('No video was generated. Try a different prompt.');
        }

        const videoUri = videos[0]?.video?.uri;
        if (!videoUri) {
          return errJson('Video URI not found in response.');
        }

        const videoDownloadUrl = new URL(videoUri);
        videoDownloadUrl.searchParams.set('key', GOOGLE_AI_STUDIO_KEY);

        const videoResponse = await fetch(videoDownloadUrl.toString());
        if (!videoResponse.ok || !videoResponse.body) {
          return errJson('Failed to download generated video.');
        }

        console.log('Video generation complete via', usedModel);
        return new Response(videoResponse.body, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/octet-stream',
            'X-Video-Content-Type': videoResponse.headers.get('Content-Type') || 'video/mp4',
            'X-Veo-Model': usedModel,
            'Cache-Control': 'no-store',
          },
        });
      }

      console.log(`Polling attempt ${i + 1}/${maxAttempts}...`);
    }

    return errJson('Video generation timed out. Please try again.');
  } catch (error) {
    console.error('Error in generate-video function:', error);
    return errJson('An unexpected error occurred while generating the video.');
  }
});
