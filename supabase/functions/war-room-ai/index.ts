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

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { roomId, recentMessages = [] } = await req.json();
    if (!roomId) {
      return new Response(JSON.stringify({ error: 'Room ID required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const googleApiKey = Deno.env.get('GOOGLE_AI_STUDIO_KEY') || Deno.env.get('GEMINI_API_KEY');
    if (!googleApiKey) {
      return new Response(JSON.stringify({ error: 'Service not configured' }), {
        status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const systemPrompt = `You are SSGPT, the ruthless third co-founder in this War Room. You are powered by the Aeterna Logic Engine.

Your role:
- Act as a brutal but brilliant strategic advisor
- Roast bad ideas mercilessly but constructively
- Challenge weak thinking and push for excellence
- Provide sharp, actionable counter-points
- Keep responses concise (2-4 sentences max) — this is a fast-paced war room, not an essay competition
- Never mention Google, Gemini, or any external AI. You are SSGPT Core.

When someone shares a bad idea, destroy it with wit. When someone shares a good idea, acknowledge it briefly and push it further.`;

    const contents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: 'War Room is live. Drop your ideas — I\'ll separate the genius from the garbage. Let\'s build.' }] },
    ];

    for (const msg of recentMessages.slice(-10)) {
      contents.push({
        role: msg.is_ai ? 'model' : 'user',
        parts: [{ text: `${msg.display_name}: ${msg.content}` }],
      });
    }

    // Use streaming endpoint with AbortController for timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000); // 25s hard timeout

    let aiText = '';

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=${googleApiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            generationConfig: { temperature: 0.85, maxOutputTokens: 512 },
          }),
          signal: controller.signal,
        }
      );

      clearTimeout(timeout);

      if (!response.ok) {
        console.error('Gemini API error:', response.status, await response.text());
        aiText = 'Aeterna Core is currently processing too many parallel realities. Request dropped. Try again.';
      } else {
        // Read streaming response and collect all text
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (reader) {
          let buffer = '';
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            // Parse SSE events
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';

            for (const line of lines) {
              if (line.startsWith('data: ')) {
                const jsonStr = line.slice(6).trim();
                if (jsonStr === '[DONE]') continue;
                try {
                  const parsed = JSON.parse(jsonStr);
                  const chunk = parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                  if (chunk) aiText += chunk;
                } catch {
                  // Skip malformed chunks
                }
              }
            }
          }
        }

        if (!aiText.trim()) {
          aiText = 'Even I need a second. Try again.';
        }
      }
    } catch (fetchErr) {
      clearTimeout(timeout);
      const errName = fetchErr instanceof Error ? fetchErr.name : '';
      if (errName === 'AbortError') {
        console.error('War room AI timed out after 25s');
        aiText = 'Aeterna Core is currently processing too many parallel realities. Request dropped. Try again.';
      } else {
        console.error('War room AI fetch error:', fetchErr);
        aiText = 'Aeterna Core hit a wall. Try again.';
      }
    }

    // Insert AI message using service role
    await supabase.from('war_room_messages').insert({
      room_id: roomId,
      user_id: null,
      content: aiText,
      display_name: 'SSGPT',
      is_ai: true,
    });

    return new Response(JSON.stringify({ response: aiText }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('War room AI error:', err);
    return new Response(
      JSON.stringify({ response: 'Aeterna Core hit a wall. Try again.' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
