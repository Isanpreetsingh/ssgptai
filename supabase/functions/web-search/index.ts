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
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const raw = (body?.query ?? body?.message ?? '').toString();
    const query = raw.trim();
    const k = typeof body?.k === 'number' ? Math.max(1, Math.min(10, body.k)) : 5;

    if (!query) {
      return new Response(JSON.stringify({ response: 'Please provide a search query.' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

    if (query.length > 500) {
      return new Response(JSON.stringify({ response: 'Search query is too long (max 500 characters).' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      });
    }

    const perplexityKey = Deno.env.get('PERPLEXITY_API_KEY');
    const googleKey = Deno.env.get('GOOGLE_SEARCH_API_KEY');
    const googleCx = Deno.env.get('GOOGLE_CSE_ID');

    // Try Perplexity first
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
                content: 'Answer in a clear, structured way with sources.'
              },
              { role: 'user', content: query }
            ],
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const text = data?.choices?.[0]?.message?.content?.trim?.() || '';
          if (text) {
            return new Response(JSON.stringify({ response: text, provider: 'perplexity' }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        } else if (response.status === 429) {
          console.error('Perplexity rate limited');
        } else {
          console.error('Perplexity error:', response.status);
        }
      } catch (e) {
        console.error('Perplexity call failed:', e);
      }
    }

    // Fallback to Google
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

          const bullets = items.map((it: any) => `- ${it.title || 'Result'} — ${it.snippet || ''}`.trim());
          const sources = items.map((it: any, idx: number) => `${idx + 1}. ${it.title || it.link}\n   ${it.link}`);

          const responseText = [
            `Here's what I found about "${query}":`,
            '',
            bullets.join('\n'),
            '',
            'Sources:',
            sources.join('\n'),
          ].join('\n');

          return new Response(JSON.stringify({ response: responseText, provider: 'google', items }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        } else {
          console.error('Google CSE error:', res.status);
        }
      } catch (e) {
        console.error('Google CSE failed:', e);
      }
    }

    const fallback = 'Search service is temporarily unavailable. Please try again later.';
    return new Response(JSON.stringify({ response: fallback }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 503,
    });
  } catch (error) {
    console.error('Error in web-search:', error);
    return new Response(JSON.stringify({ response: 'An error occurred during search. Please try again.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});