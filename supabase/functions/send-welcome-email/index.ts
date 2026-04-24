// Sends branded SSGPT welcome email via Resend after signup
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';
const FROM = 'SSGPT <ssgpt@resend.dev>';
const LOGO_URL = 'https://ssgpt.lovable.app/favicon.ico';

function welcomeHtml(name: string) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#0a0a0f;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:40px 20px;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 20px 60px rgba(139,92,246,0.25);">
      <tr><td style="background:linear-gradient(135deg,#0a0a0f 0%,#1a0b2e 50%,#8b5cf6 100%);padding:40px 32px;text-align:center;">
        <img src="${LOGO_URL}" alt="SSGPT" width="56" height="56" style="border-radius:14px;display:block;margin:0 auto 16px;" />
        <h1 style="color:#ffffff;margin:0;font-size:28px;font-weight:700;letter-spacing:-0.5px;">Welcome, Architect</h1>
        <p style="color:rgba(255,255,255,0.75);margin:8px 0 0;font-size:14px;">Powered by Aeterna Logic Engine</p>
      </td></tr>
      <tr><td style="padding:40px 36px;color:#1a1a1f;">
        <h2 style="margin:0 0 16px;font-size:22px;font-weight:600;">Hey ${name || 'Architect'} 👋</h2>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3a3a45;">You just unlocked <strong>SSGPT Core</strong> — your savage, real-time AI co-founder. Think faster. Build harder. Ship without mercy.</p>
        <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#3a3a45;">Your account is live. Time to architect something legendary.</p>
        <div style="text-align:center;margin:32px 0;">
          <a href="https://ssgpt.lovable.app/chat" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:12px;font-weight:600;font-size:15px;display:inline-block;box-shadow:0 8px 24px rgba(139,92,246,0.4);">Enter SSGPT Core →</a>
        </div>
        <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#6a6a75;">Need help? Just reply — we read everything.</p>
      </td></tr>
      <tr><td style="background:#f5f5f7;padding:24px 36px;text-align:center;border-top:1px solid #e5e5ea;">
        <p style="margin:0 0 4px;font-size:12px;color:#8a8a95;">Powered by <strong style="color:#8b5cf6;">Sanpreet Singh</strong></p>
        <p style="margin:0;font-size:11px;color:#a0a0ab;">© 2026 SSGPT.AI · All rights reserved</p>
      </td></tr>
    </table>
  </td></tr>
</table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  try {
    const { email, name } = await req.json();
    if (!email || typeof email !== 'string') {
      return new Response(JSON.stringify({ error: 'email required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
      return new Response(JSON.stringify({ error: 'Email service not configured' }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': RESEND_API_KEY,
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        subject: 'Welcome to SSGPT — Your AI co-founder is live',
        html: welcomeHtml(name || ''),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error('Resend error:', res.status, data);
      return new Response(JSON.stringify({ error: 'send failed', detail: data }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ ok: true, id: data.id }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'unknown';
    return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
