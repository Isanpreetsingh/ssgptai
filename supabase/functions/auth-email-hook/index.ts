// Supabase Auth "Send Email" webhook → branded SSGPT verification via Resend
import { Webhook } from 'https://esm.sh/standardwebhooks@1.0.0';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, webhook-id, webhook-timestamp, webhook-signature',
};

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';
const FROM = 'SSGPT <ssgpt@resend.dev>';
const LOGO_URL = 'https://ssgpt.lovable.app/favicon.ico';

const SUBJECTS: Record<string, string> = {
  signup: 'Verify your SSGPT Architect access',
  recovery: 'Reset your SSGPT password',
  magiclink: 'Your SSGPT sign-in link',
  invite: 'You have been invited to SSGPT',
  email_change: 'Confirm your new SSGPT email',
  email_change_current: 'Confirm your email change',
  email_change_new: 'Confirm your new SSGPT email',
  reauthentication: 'Your SSGPT verification code',
};

const HEADLINES: Record<string, string> = {
  signup: 'Verify your access',
  recovery: 'Reset your password',
  magiclink: 'Your sign-in link',
  invite: 'You have been invited',
  email_change: 'Confirm your new email',
  email_change_current: 'Confirm email change',
  email_change_new: 'Confirm your new email',
  reauthentication: 'Verification code',
};

const CTAS: Record<string, string> = {
  signup: 'Verify Email →',
  recovery: 'Reset Password →',
  magiclink: 'Sign In →',
  invite: 'Accept Invite →',
  email_change: 'Confirm Email →',
  email_change_current: 'Confirm Change →',
  email_change_new: 'Confirm Email →',
  reauthentication: 'Verify →',
};

function buildHtml(actionType: string, link: string, token: string) {
  const headline = HEADLINES[actionType] || 'Action required';
  const cta = CTAS[actionType] || 'Continue →';
  const isOtp = actionType === 'reauthentication';

  const actionBlock = isOtp
    ? `<div style="text-align:center;margin:32px 0;">
        <div style="display:inline-block;background:#f5f5f7;border:2px solid #8b5cf6;border-radius:14px;padding:20px 36px;font-family:'SF Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#1a0b2e;">${token}</div>
       </div>`
    : `<div style="text-align:center;margin:32px 0;">
        <a href="${link}" style="background:linear-gradient(135deg,#8b5cf6,#6d28d9);color:#ffffff;text-decoration:none;padding:14px 36px;border-radius:12px;font-weight:600;font-size:15px;display:inline-block;box-shadow:0 8px 24px rgba(139,92,246,0.4);">${cta}</a>
       </div>
       <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#8a8a95;text-align:center;word-break:break-all;">Or copy: <a href="${link}" style="color:#8b5cf6;">${link}</a></p>`;

  return `<!doctype html><html><body style="margin:0;padding:0;background:#0a0a0f;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0f;padding:40px 20px;">
  <tr><td align="center">
    <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 20px 60px rgba(139,92,246,0.25);">
      <tr><td style="background:linear-gradient(135deg,#0a0a0f 0%,#1a0b2e 50%,#8b5cf6 100%);padding:40px 32px;text-align:center;">
        <img src="${LOGO_URL}" alt="SSGPT" width="56" height="56" style="border-radius:14px;display:block;margin:0 auto 16px;" />
        <h1 style="color:#ffffff;margin:0;font-size:26px;font-weight:700;letter-spacing:-0.5px;">${headline}</h1>
        <p style="color:rgba(255,255,255,0.75);margin:8px 0 0;font-size:13px;">SSGPT Core · Aeterna Logic Engine</p>
      </td></tr>
      <tr><td style="padding:40px 36px;color:#1a1a1f;">
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3a3a45;">Hey Architect,</p>
        <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3a3a45;">${isOtp ? 'Use the code below to verify your identity. It expires in a few minutes.' : 'Tap the button below to continue. This link expires in 60 minutes.'}</p>
        ${actionBlock}
        <p style="margin:32px 0 0;font-size:13px;line-height:1.6;color:#6a6a75;">If you did not request this, you can safely ignore this email.</p>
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
    const payload = await req.text();
    const headers = Object.fromEntries(req.headers);
    const hookSecret = Deno.env.get('SEND_EMAIL_HOOK_SECRET');

    let data: any;
    if (hookSecret) {
      const wh = new Webhook(hookSecret.replace('v1,whsec_', '').replace('whsec_', ''));
      data = wh.verify(payload, headers);
    } else {
      data = JSON.parse(payload);
    }

    const user = data.user;
    const emailData = data.email_data;
    const actionType: string = emailData.email_action_type;
    const link = `${emailData.site_url}/auth/v1/verify?token=${emailData.token_hash}&type=${actionType}&redirect_to=${emailData.redirect_to}`;
    const token: string = emailData.token || '';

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
        to: [user.email],
        subject: SUBJECTS[actionType] || 'SSGPT notification',
        html: buildHtml(actionType, link, token),
      }),
    });

    const body = await res.json();
    if (!res.ok) {
      console.error('Resend error:', res.status, body);
      return new Response(JSON.stringify({ error: 'send failed', detail: body }), { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error('auth-email-hook error:', e);
    const msg = e instanceof Error ? e.message : 'unknown';
    return new Response(JSON.stringify({ error: msg }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
