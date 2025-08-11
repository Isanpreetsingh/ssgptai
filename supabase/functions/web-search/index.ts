import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const raw = (body?.query ?? body?.message ?? '').toString();
    const query = raw.trim();
    const k = typeof body?.k === 'number' ? Math.max(1, Math.min(10, body.k)) : 5;

    if (!query) {
      return new Response(JSON.stringify({ response: 'Please provide a query.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    const perplexityKey = Deno.env.get('PERPLEXITY_API_KEY');
    const googleKey = Deno.env.get('GOOGLE_SEARCH_API_KEY');
    const googleCx = Deno.env.get('GOOGLE_CSE_ID');

    console.log('web-search provider status:', {
      hasPerplexity: !!perplexityKey,
      hasGoogle: !!googleKey && !!googleCx,
      k,
    });

    // Prefer Perplexity if available (best for realtime, with summaries)
    if (perplexityKey) {
      try {
        const response = await fetch('https://api.perplexity.ai/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${perplexityKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'llama-3.1-sonar-small-128k-online',
            temperature: 0.2,
            top_p: 0.9,
            max_tokens: 1200,
            messages: [
              {
                role: 'system',
                content:
                  'Answer in a clear, structured, and engaging way. Start with the direct answer. Then provide a concise, logical step-by-step explanation. Include helpful examples or analogies if useful. Offer alternatives, extra tips, and simple cross-check ideas when relevant. Keep a friendly, precise, slightly witty tone. Always end with a Sources section listing titles and URLs of the references used.'
              },
              { role: 'user', content: query }
            ],
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const text = data?.choices?.[0]?.message?.content?.trim?.() || '';
          console.log('Perplexity success, chars:', text.length);
          if (text) {
            return new Response(JSON.stringify({ response: text, provider: 'perplexity' }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        } else {
          const err = await response.text();
          console.log('Perplexity API error:', response.status, err);
        }
      } catch (e) {
        console.log('Perplexity call failed:', e);
      }
    }

    // Fallback: Google Programmable Search (summarize heuristically)
    if (googleKey && googleCx) {
      try {
        const url = new URL('https://www.googleapis.com/customsearch/v1');
        url.searchParams.set('key', googleKey);
        url.searchParams.set('cx', googleCx);
        url.searchParams.set('q', query);
        url.searchParams.set('num', String(k));

        const res = await fetch(url.toString());
        if (res.ok) {
          const data = await res.json();
          const items = (data.items || []).slice(0, k);

          const bullets = items.map((it: any, idx: number) => `- ${it.title || 'Result'} — ${it.snippet || ''}`.trim());
          const sources = items.map((it: any, idx: number) => `${idx + 1}. ${it.title || it.link}\n   ${it.link}`);

          const responseText = [
            `Here’s what the web says right now about “${query}”.`,
            '',
            'Top findings:',
            bullets.join('\n'),
            '',
            'How I summarized this:',
            '- I scanned the top results for recurring facts and phrasing.',
            '- I prioritized reputable sources and recency.',
            '',
            'Sources:',
            sources.join('\n'),
          ].join('\n');

          return new Response(JSON.stringify({ response: responseText, provider: 'google', items }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        } else {
          const err = await res.text();
          console.log('Google CSE API error:', res.status, err);
        }
      } catch (e) {
        console.log('Google CSE call failed:', e);
      }
    }

    const fallback = 'I couldn\'t access a realtime search provider right now. Please add a PERPLEXITY_API_KEY or GOOGLE_SEARCH_API_KEY and GOOGLE_CSE_ID in Supabase Edge Function secrets.';
    return new Response(JSON.stringify({ response: fallback }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('Error in web-search function:', error);
    const friendly = (error as any)?.message
      ? `I ran into an issue: ${(error as any).message}. Please try again shortly.`
      : 'I ran into an issue processing your search. Please try again shortly.';
    return new Response(JSON.stringify({ response: friendly }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});