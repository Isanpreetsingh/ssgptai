import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const RUNWAY_API_BASE = 'https://api.dev.runwayml.com/v1';
const RUNWAY_VERSION = '2024-11-06';
const POLL_INTERVAL_MS = 5000;
const MAX_POLL_TIME_MS = 120000; // 2 minutes timeout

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

    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== 'string') {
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

    const RUNWAY_API_KEY = Deno.env.get('RUNWAY_API_KEY');
    if (!RUNWAY_API_KEY) {
      console.error('RUNWAY_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'Video generation service is not configured' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Starting video generation with prompt:', prompt.substring(0, 100));

    // Create a text-to-video generation task
    const createResponse = await fetch(`${RUNWAY_API_BASE}/text_to_video`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RUNWAY_API_KEY}`,
        'Content-Type': 'application/json',
        'X-Runway-Version': RUNWAY_VERSION,
      },
      body: JSON.stringify({
        model: 'gen3a_turbo',
        promptText: prompt,
        ratio: '1280:768',
        duration: 5,
      }),
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error('Runway create task error:', createResponse.status, errorText);

      if (createResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (createResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: 'Runway credits exhausted. Please add credits to your Runway account.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: 'Failed to start video generation. Please try again.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const taskData = await createResponse.json();
    const taskId = taskData.id;

    if (!taskId) {
      console.error('No task ID returned:', JSON.stringify(taskData));
      return new Response(
        JSON.stringify({ error: 'Failed to create video generation task.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Video generation task created:', taskId);

    // Poll for completion
    const startTime = Date.now();
    while (Date.now() - startTime < MAX_POLL_TIME_MS) {
      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));

      const statusResponse = await fetch(`${RUNWAY_API_BASE}/tasks/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${RUNWAY_API_KEY}`,
          'X-Runway-Version': RUNWAY_VERSION,
        },
      });

      if (!statusResponse.ok) {
        const errorText = await statusResponse.text();
        console.error('Runway poll error:', statusResponse.status, errorText);
        continue;
      }

      const statusData = await statusResponse.json();
      console.log('Task status:', statusData.status);

      if (statusData.status === 'SUCCEEDED') {
        const videoUrl = statusData.output?.[0];
        if (!videoUrl) {
          return new Response(
            JSON.stringify({ error: 'Video generation completed but no output URL found.' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        return new Response(
          JSON.stringify({ videoUrl }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (statusData.status === 'FAILED') {
        console.error('Video generation failed:', statusData.failure);
        return new Response(
          JSON.stringify({ error: statusData.failureCode || 'Video generation failed. Please try again.' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // THROTTLED, RUNNING, PENDING - continue polling
    }

    // Timeout
    return new Response(
      JSON.stringify({ error: 'Video generation timed out. Please try again with a simpler prompt.' }),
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
