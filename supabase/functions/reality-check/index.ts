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
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { imageBase64, mimeType = 'image/jpeg' } = await req.json();
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'No image provided' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const googleApiKey = Deno.env.get('GOOGLE_AI_STUDIO_KEY') || Deno.env.get('GEMINI_API_KEY');
    if (!googleApiKey) {
      return new Response(JSON.stringify({ error: 'Service not configured' }), {
        status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemPrompt = `You are SSGPT's "Reality Check" feature, powered by the Aeterna Logic Engine.

Your job: Analyze this image. Deliver a BRUTAL, savage reality check roast about the content shown. Be witty, sharp, and honest — like a ruthless mentor who genuinely wants the person to succeed.

After the roast, provide 3-5 elite, actionable pieces of advice to fix or improve the situation shown. The advice should be practical, specific, and from a top 1% mindset.

Format your response as:
🔥 REALITY CHECK 🔥
[Your savage roast here — 2-3 hard-hitting paragraphs]

💎 ELITE ADVICE 💎
1. [Specific actionable advice]
2. [Specific actionable advice]
3. [Specific actionable advice]

Never be hateful or discriminatory. Be savage but constructive. Think: tough love from a billionaire mentor.`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro-preview-05-06:generateContent?key=${googleApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              { text: systemPrompt },
              { inlineData: { mimeType, data: imageBase64 } },
            ],
          }],
          generationConfig: { temperature: 0.9, maxOutputTokens: 2048 },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini vision failed:', errText);
      return new Response(
        JSON.stringify({ response: 'SSGPT Core is currently overclocked. Please try again.' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Could not analyze this image.';

    return new Response(JSON.stringify({ response: text }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Reality check error:', err);
    return new Response(
      JSON.stringify({ response: 'SSGPT Core is currently overclocked. Please try again.' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
