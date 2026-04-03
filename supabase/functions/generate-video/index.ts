import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { prompt, aspectRatio } = await req.json();

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'Prompt is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (prompt.trim().length > 2000) {
      return new Response(
        JSON.stringify({ error: 'Prompt too long (max 2000 characters)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const GOOGLE_AI_STUDIO_KEY = Deno.env.get('GOOGLE_AI_STUDIO_KEY');
    if (!GOOGLE_AI_STUDIO_KEY) {
      console.error('GOOGLE_AI_STUDIO_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Video generation service is not configured' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Starting video generation with prompt:', prompt.substring(0, 100));

    // Step 1: Start the generation (long-running operation)
    const generateResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/veo-3.1-generate-preview:predictLongRunning?key=${GOOGLE_AI_STUDIO_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: {
            aspectRatio: aspectRatio || "16:9",
            sampleCount: 1,
            durationSeconds: 8,
          },
        }),
      }
    );

    if (!generateResponse.ok) {
      const errorText = await generateResponse.text();
      console.error('Veo API error:', generateResponse.status, errorText);

      if (generateResponse.status === 400) {
        return new Response(
          JSON.stringify({ error: 'The video request was rejected by Veo. Please try a different prompt.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (generateResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Failed to start video generation. Please try again.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const operation = await generateResponse.json();
    const operationName = operation.name;

    if (!operationName) {
      console.error('No operation name returned:', JSON.stringify(operation));
      return new Response(
        JSON.stringify({ error: 'Failed to initiate video generation.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Operation started:', operationName);

    // Step 2: Poll for completion (max ~3 minutes)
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
          return new Response(
            JSON.stringify({ error: pollData.error.message || 'Video generation failed.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const videos = pollData.response?.generateVideoResponse?.generatedSamples;
        if (!videos || videos.length === 0) {
          return new Response(
            JSON.stringify({ error: 'No video was generated.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const videoUri = videos[0]?.video?.uri;
        if (!videoUri) {
          return new Response(
            JSON.stringify({ error: 'Video URI not found in response.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const videoDownloadUrl = new URL(videoUri);
        videoDownloadUrl.searchParams.set('key', GOOGLE_AI_STUDIO_KEY);

        const videoResponse = await fetch(videoDownloadUrl.toString());
        if (!videoResponse.ok) {
          return new Response(
            JSON.stringify({ error: 'Failed to download generated video.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        if (!videoResponse.body) {
          return new Response(
            JSON.stringify({ error: 'Generated video stream was empty.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log('Video generation complete');
        return new Response(videoResponse.body, {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/octet-stream',
            'X-Video-Content-Type': videoResponse.headers.get('Content-Type') || 'video/mp4',
            'Cache-Control': 'no-store',
          },
        });
      }

      console.log(`Polling attempt ${i + 1}/${maxAttempts}...`);
    }

    return new Response(
      JSON.stringify({ error: 'Video generation timed out. Please try again.' }),
      { status: 504, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in generate-video function:', error);
    return new Response(
      JSON.stringify({ error: 'An error occurred while generating the video.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
