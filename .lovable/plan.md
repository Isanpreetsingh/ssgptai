

# Remove Video Generation and Add Paid Plans

## Overview
This plan removes the video generation feature entirely and introduces a freemium model: free users get 50 messages per month, paid users ($5.99/month) get 500 messages per month. Image generation is restricted to paid users only.

## What Gets Removed
- `supabase/functions/generate-video/index.ts` -- edge function deleted
- Video generation config from `supabase/config.toml`
- Video detection patterns and handling from `ChatContext.tsx`
- Video renderer from `ChatMessage.tsx`
- Video feature card from `ChatArea.tsx`
- `videoUrl` and `'video'` type from `types/chat.ts` and `validation.ts`

## What Gets Added

### 1. Database: `user_subscriptions` table
Tracks each user's plan status and message usage.

```text
user_subscriptions
  - id (uuid, PK)
  - user_id (uuid, references auth.users, unique)
  - plan (text: 'free' | 'pro', default 'free')
  - message_count (integer, default 0)
  - period_start (timestamptz) -- start of current billing period
  - period_end (timestamptz) -- end of current billing period
  - stripe_customer_id (text, nullable)
  - stripe_subscription_id (text, nullable)
  - created_at, updated_at (timestamptz)
```

RLS policies: users can read their own row. Inserts/updates handled via edge functions with service role.

A database trigger on `profiles` insert will auto-create a `user_subscriptions` row for new users with `plan = 'free'`, `message_count = 0`, and period dates set to the current calendar month.

### 2. Database function: `increment_message_count`
A security-definer function that:
- Checks if the user's period has expired; if so, resets `message_count` to 0 and sets a new period
- Increments `message_count` by 1
- Returns the new count and the user's plan limit (50 for free, 500 for pro)
- Raises an error if the limit is exceeded

### 3. Stripe Integration
Enable Stripe to handle $5.99/month subscriptions. This creates:
- A `stripe-webhook` edge function to handle `checkout.session.completed` and `customer.subscription.deleted` events, updating `user_subscriptions` accordingly
- A `create-checkout` edge function that creates a Stripe Checkout session for the $5.99/month plan

### 4. Edge function: `check-subscription`
Returns the user's current plan, message count, and limits so the frontend can display usage info and gate features.

### 5. Frontend Changes

**New: `src/hooks/useSubscription.ts`**
- Fetches user's subscription status via `check-subscription` edge function
- Exposes `plan`, `messageCount`, `messageLimit`, `canSendMessage`, `canGenerateImage`, `isProUser`

**New: `src/pages/Pricing.tsx`**
- Simple pricing page showing Free vs Pro plan comparison
- Pro plan card with "Upgrade for $5.99/month" button that redirects to Stripe Checkout
- Shows current usage stats

**New: `src/components/chat/UsageBanner.tsx`**
- Displays remaining messages (e.g., "42/50 messages used this month")
- Shows upgrade prompt when nearing or at the limit

**Updated: `src/contexts/ChatContext.tsx`**
- Remove all video generation code
- Before sending any message, check subscription limits
- Block image generation for free users with a friendly message
- After each successful message, increment the count via `increment_message_count`

**Updated: `src/components/chat/ChatArea.tsx`**
- Remove Video Generation feature card
- Revert grid to 4 columns
- Mark Image Generation card with a "Pro" badge
- Add usage indicator near the input area

**Updated: `src/components/chat/ChatMessage.tsx`**
- Remove video rendering code and Video import

**Updated: `src/types/chat.ts`**
- Remove `'video'` from type union and `videoUrl` property

**Updated: `src/App.tsx`**
- Add `/pricing` route

**Updated: `src/components/chat/ChatInput.tsx`**
- Show "Upgrade to Pro" button when message limit is reached, instead of the send button

## Technical Details

### Message Counting Flow

```text
User sends message
  --> ChatContext checks subscription via hook
  --> If limit reached: show upgrade prompt, block message
  --> If OK: send message, then call increment_message_count()
  --> Update local usage display
```

### Monthly Reset Logic
The `increment_message_count` DB function checks if `now() > period_end`. If so, it resets `message_count = 0` and sets `period_start = now()`, `period_end = now() + 1 month`. This means no cron job is needed -- the reset happens lazily on next use.

### Stripe Webhook Flow
```text
User clicks "Upgrade" --> create-checkout edge function --> Stripe Checkout
  --> User pays --> Stripe sends webhook
  --> stripe-webhook edge function updates user_subscriptions (plan='pro')
  --> User refreshes or re-checks subscription --> sees Pro features
```

### Image Generation Gating
In `ChatContext.tsx`, when an image request is detected, check `isProUser`. If false, return a friendly message: "Image generation is available on the Pro plan. Upgrade for $5.99/month to unlock this feature!"

