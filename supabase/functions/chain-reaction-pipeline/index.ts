import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.50.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (data: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
          sendEvent({ status: 'error', message: 'Authentication required' });
          controller.close();
          return;
        }

        const { concept, style = 'cinematic', aspectRatio = '16:9' } = await req.json();
        if (!concept || typeof concept !== 'string' || concept.trim().length === 0) {
          sendEvent({ status: 'error', message: 'Please provide a concept' });
          controller.close();
          return;
        }

        const googleApiKey = Deno.env.get('GOOGLE_AI_STUDIO_KEY') || Deno.env.get('GEMINI_API_KEY');
        if (!googleApiKey) {
          sendEvent({ status: 'error', message: 'SSGPT Core is being configured' });
          controller.close();
          return;
        }

        // Extract user ID for credit check
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
        const supabase = createClient(supabaseUrl, supabaseServiceKey);

        // Decode JWT to get user ID
        const token = authHeader.replace('Bearer ', '');
        const { data: { user }, error: authError } = await supabase.auth.getUser(token);
        if (authError || !user) {
          sendEvent({ status: 'error', message: 'Invalid session' });
          controller.close();
          return;
        }

        // ═══ STEP 1: BRAINSTORMING ═══
        sendEvent({ status: 'brainstorming', message: 'Expanding your concept into a cinematic vision...' });

        const expandPrompt = `You are a world-class video prompt engineer. Take this simple concept and expand it into a highly detailed, cinematic video generation prompt (2-3 sentences max). Include camera angles, lighting, mood, and motion details. Style: ${style}.\n\nConcept: "${concept}".\n\nReturn ONLY the expanded prompt, nothing else.`;

        const expandResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-pro:generateContent?key=${googleApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: expandPrompt }] }],
              generationConfig: { temperature: 0.8, maxOutputTokens: 512 },
            }),
          }
        );

        if (!expandResponse.ok) {
          const errText = await expandResponse.text();
          console.error('Step 1 failed:', errText);
          sendEvent({ status: 'error', message: 'SSGPT Core is currently overclocked. Please try again.' });
          controller.close();
          return;
        }

        const expandData = await expandResponse.json();
        const expandedPrompt = expandData.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (!expandedPrompt) {
          sendEvent({ status: 'error', message: 'Failed to expand concept' });
          controller.close();
          return;
        }

        sendEvent({ status: 'brainstorming_done', expandedPrompt });

        // ═══ STEP 2: PAINTING (Image Generation via Imagen) ═══
        sendEvent({ status: 'painting', message: 'Generating the base visual asset...' });

        let imageBase64: string | null = null;
        try {
          const imageResponse = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-generate-preview-06-06:predict?key=${googleApiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                instances: [{ prompt: `High quality still frame: ${expandedPrompt}` }],
                parameters: { sampleCount: 1, aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9' },
              }),
            }
          );

          if (imageResponse.ok) {
            const imageData = await imageResponse.json();
            imageBase64 = imageData.predictions?.[0]?.bytesBase64Encoded;
          }
        } catch (imgErr) {
          console.error('Imagen failed, continuing without first frame:', imgErr);
        }

        sendEvent({ status: 'painting_done', hasImage: !!imageBase64 });

        // ═══ STEP 3: ANIMATING (Video Generation via Veo) ═══
        sendEvent({ status: 'animating', message: 'Bringing your vision to life...' });

        // Check credits BEFORE the expensive video call
        const { data: creditCheck, error: creditError } = await supabase.rpc('check_video_limit', { p_user_id: user.id });
        if (creditError || !(creditCheck as any)?.allowed) {
          sendEvent({ status: 'error', message: 'No video credits remaining. Refill or wait for daily reset.' });
          controller.close();
          return;
        }

        const veoPayload: any = {
          instances: [{ prompt: expandedPrompt }],
          parameters: { aspectRatio, sampleCount: 1, durationSeconds: 8 },
        };

        if (imageBase64) {
          veoPayload.instances[0].image = { bytesBase64Encoded: imageBase64 };
        }

        const veoResponse = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:predictLongRunning?key=${googleApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(veoPayload),
          }
        );

        if (!veoResponse.ok) {
          const errText = await veoResponse.text();
          console.error('Veo failed:', errText);
          sendEvent({ status: 'error', message: 'Video generation failed. Please try again.' });
          controller.close();
          return;
        }

        const veoData = await veoResponse.json();
        const operationName = veoData.name;
        if (!operationName) {
          sendEvent({ status: 'error', message: 'Video generation did not start properly.' });
          controller.close();
          return;
        }

        // Poll for completion
        let videoBytes: Uint8Array | null = null;
        for (let i = 0; i < 40; i++) {
          await new Promise(r => setTimeout(r, 5000));
          sendEvent({ status: 'animating', message: `Rendering... (${Math.min(95, (i + 1) * 2.5).toFixed(0)}%)` });

          const pollResp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${googleApiKey}`
          );
          if (!pollResp.ok) continue;
          const pollData = await pollResp.json();

          if (pollData.done) {
            const videoUri = pollData.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
            if (videoUri) {
              const videoResp = await fetch(`${videoUri}?key=${googleApiKey}`);
              if (videoResp.ok) {
                videoBytes = new Uint8Array(await videoResp.arrayBuffer());
              }
            }
            break;
          }
        }

        if (!videoBytes) {
          sendEvent({ status: 'error', message: 'Video generation timed out. Please try again.' });
          controller.close();
          return;
        }

        // Save to storage
        const videoPath = `${user.id}/chain-${Date.now()}.mp4`;
        const { error: uploadError } = await supabase.storage
          .from('user-creations')
          .upload(videoPath, videoBytes, { contentType: 'video/mp4' });

        let videoUrl = '';
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from('user-creations').getPublicUrl(videoPath);
          videoUrl = urlData.publicUrl;

          await supabase.from('user_creations').insert({
            user_id: user.id,
            type: 'video',
            url: videoUrl,
            prompt: concept,
            metadata: { style, aspectRatio, expandedPrompt, source: 'chain-reaction' },
          });
        }

        // Award rank points
        await supabase.rpc('add_rank_points', { p_user_id: user.id, p_points: 100 });

        sendEvent({ status: 'complete', videoUrl, message: 'Your cinematic vision is ready!' });
        controller.close();
      } catch (err) {
        console.error('Chain reaction error:', err);
        sendEvent({ status: 'error', message: err instanceof Error ? err.message : 'Pipeline failed' });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
});
