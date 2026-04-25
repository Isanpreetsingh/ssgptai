# Fix: Branded Auth Emails Without Supabase's Keyword Block

## The Problem
Supabase's default email service scans templates for "spammy" keywords (free, verify, click, act now, etc.) and rejects them. That's why your branded HTML won't save — it has nothing to do with the actual content quality.

## The Solution
Switch to **Lovable Cloud's built-in email system**. It sends auth emails from your own verified subdomain (e.g. `notify.ssgpt.app`), uses React-based branded templates, and has no keyword filter. Emails go to **everyone** who signs up (not just your own inbox like the Resend sandbox).

## What I'll Do

1. **Check if an email domain is already configured** for the project
2. **If no domain exists** — show you the email setup dialog so you can add one (e.g. `ssgpt.app` → sender becomes `notify.ssgpt.app`)
3. **Scaffold branded auth email templates** — creates 6 templates:
   - Signup confirmation ("Welcome, Architect")
   - Password reset
   - Magic link
   - Email change
   - Invite
   - Reauthentication
4. **Apply SSGPT branding to every template:**
   - Liquid-glass dark header with vortex logo (`public/ssgpt-email-logo.png`)
   - Gradient CTA buttons (purple `#8b5cf6` → `#6d28d9`)
   - General Sans font stack with fallbacks
   - White body background (email standard for deliverability)
   - "Powered by Sanpreet Singh" attribution footer
   - No "Powered by Supabase" anywhere
5. **Deploy the `auth-email-hook` edge function** — Lovable wires it into Supabase Auth automatically
6. **Confirm activation** — give you a button to monitor setup progress in Cloud → Emails

## After Deployment
- Auth emails activate automatically once DNS verification completes (usually a few minutes, can take up to 72h)
- Until DNS is verified, Supabase's default emails continue sending (so signups never break)
- You can preview each template directly in the Lovable dashboard

## Files Created
- `supabase/functions/auth-email-hook/index.ts`
- `supabase/functions/auth-email-hook/deno.json`
- `supabase/functions/_shared/email-templates/signup.tsx`
- `supabase/functions/_shared/email-templates/recovery.tsx`
- `supabase/functions/_shared/email-templates/magic-link.tsx`
- `supabase/functions/_shared/email-templates/email-change.tsx`
- `supabase/functions/_shared/email-templates/invite.tsx`
- `supabase/functions/_shared/email-templates/reauthentication.tsx`
- Updates to `supabase/config.toml`

## What You Should Do
- **Stop trying to paste HTML** into Supabase Auth → Email Templates (revert any changes you made there to defaults — Lovable's hook overrides them anyway)
- Approve this plan and I'll handle the rest
