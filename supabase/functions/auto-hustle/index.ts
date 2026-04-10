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
    // Can be called by cron or by frontend on login
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const googleApiKey = Deno.env.get('GOOGLE_AI_STUDIO_KEY') || Deno.env.get('GEMINI_API_KEY');
    if (!googleApiKey) {
      return new Response(JSON.stringify({ error: 'Not configured' }), {
        status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if called for a specific user (frontend) or all users (cron)
    let targetUserId: string | null = null;
    try {
      const body = await req.json();
      targetUserId = body.userId || null;
    } catch { /* no body = cron mode */ }

    // For specific user: check if they already have today's hustle
    if (targetUserId) {
      const today = new Date().toISOString().split('T')[0];
      const { data: existing } = await supabase
        .from('daily_hustles')
        .select('id, strategies, is_read')
        .eq('user_id', targetUserId)
        .gte('generated_at', today)
        .maybeSingle();

      if (existing) {
        return new Response(JSON.stringify({ hustle: existing }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Get users to generate for
    let userIds: string[] = [];
    if (targetUserId) {
      userIds = [targetUserId];
    } else {
      // Cron mode: get active users from last 3 days
      const { data: activeUsers } = await supabase
        .from('user_conversations')
        .select('user_id')
        .gte('updated_at', new Date(Date.now() - 3 * 86400000).toISOString())
        .limit(50);
      userIds = [...new Set((activeUsers || []).map(u => u.user_id))];
    }

    const results: any[] = [];
    for (const userId of userIds.slice(0, 20)) {
      try {
        // Get user's recent prompts for context
        const { data: convos } = await supabase
          .from('user_conversations')
          .select('title, last_message')
          .eq('user_id', userId)
          .order('updated_at', { ascending: false })
          .limit(5);

        const context = (convos || []).map(c => c.title || c.last_message).filter(Boolean).join(', ');

        const prompt = `You are SSGPT's Auto-Hustle Engine. Based on this user's recent interests: "${context || 'general productivity'}",
generate exactly 3 morning strategy tasks. Each must be:
- Actionable and specific (something they can DO today)
- Related to their interests/goals
- Motivating and slightly savage in tone

Return as JSON array: [{"title": "...", "description": "...", "emoji": "🔥"}]
Only return the JSON array, nothing else.`;

        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash:generateContent?key=${googleApiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.9, maxOutputTokens: 512 },
            }),
          }
        );

        if (!response.ok) continue;
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
        
        let strategies;
        try {
          const jsonMatch = text.match(/\[[\s\S]*\]/);
          strategies = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
        } catch {
          strategies = [
            { title: 'Dominate your inbox', description: 'Clear all pending emails in 30 minutes. No excuses.', emoji: '📧' },
            { title: 'Ship something today', description: 'Build one small thing and put it out there. Perfection is the enemy.', emoji: '🚀' },
            { title: 'Learn for 20 minutes', description: 'Read, watch, or code something new. Growth is non-negotiable.', emoji: '📚' },
          ];
        }

        const { data: inserted } = await supabase.from('daily_hustles').insert({
          user_id: userId,
          strategies,
          generated_at: new Date().toISOString(),
        }).select().single();

        results.push({ userId, success: true, hustle: inserted });
      } catch (userErr) {
        console.error(`Hustle gen failed for ${userId}:`, userErr);
      }
    }

    return new Response(JSON.stringify({ generated: results.length, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Auto-hustle error:', err);
    return new Response(JSON.stringify({ error: 'Failed' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
