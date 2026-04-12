import "https://deno.land/x/xhr@0.1.0/mod.ts";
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

    const { message } = await req.json();

    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ title: 'New Chat' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');

    if (!geminiApiKey) {
      // Fallback: truncate message
      const fallback = message.split(/\s+/).slice(0, 5).join(' ');
      return new Response(
        JSON.stringify({ title: fallback }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const prompt = `Generate a conversation title for the following user message.

Strict Rules:
- Maximum 5 words.
- No emojis.
- No quotation marks.
- No punctuation.
- Capitalize Each Word.
- Do not add extra words.
- Do not explain anything.
- Return only the title text.

The title must summarize the main topic of the message.

User's first message:
${message.substring(0, 500)}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-04-17:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 20,
          },
        }),
      }
    );

    if (response.ok) {
      const data = await response.json();
      let title = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

      // Clean up: remove quotes, punctuation, emojis, limit to 5 words
      title = title.replace(/["""''`]/g, '').replace(/[.!?,;:]/g, '').trim();
      title = title.split(/\s+/).slice(0, 5).join(' ');

      if (title) {
        return new Response(
          JSON.stringify({ title }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Fallback
    const fallback = message.split(/\s+/).slice(0, 5).join(' ');
    return new Response(
      JSON.stringify({ title: fallback }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error generating title:', error);
    return new Response(
      JSON.stringify({ title: 'New Chat' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
