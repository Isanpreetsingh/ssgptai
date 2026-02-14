

# Add Video Generation to SSGPT

## Overview
Add a video generation feature using Runway ML's API, following the same pattern as the existing image generation feature. Users will be able to generate short videos from text prompts using natural language commands.

## Prerequisites
- A **Runway ML API key** is required. You can get one by signing up at [runwayml.com](https://runwayml.com) and navigating to your API settings.
- The key will be securely stored as a Supabase secret (`RUNWAY_API_KEY`).

## How It Works
1. User types a message like "generate a video of ocean waves" or "/video a cat playing piano"
2. SSGPT detects the video request pattern
3. Calls a new `generate-video` edge function
4. The edge function calls Runway ML's API to start video generation
5. Since video generation is async (takes 30-90 seconds), the function polls for completion
6. Returns the video URL to the chat
7. Video is displayed inline with a `<video>` player and download button

## Changes

### 1. New Edge Function: `supabase/functions/generate-video/index.ts`
- Accepts a `prompt` string from the client
- Validates input (auth, prompt length)
- Calls Runway ML's Gen-3 Alpha API to create a video generation task
- Polls the task status until complete (with timeout)
- Returns the video URL
- Handles rate limits (429) and payment errors (402)

### 2. Update `supabase/config.toml`
- Add `[functions.generate-video]` with `verify_jwt = true`

### 3. Update `src/types/chat.ts`
- Add `'video'` to the `type` union on the `Message` interface
- Add optional `videoUrl` property

### 4. Update `src/contexts/ChatContext.tsx`
- Add video detection patterns (e.g., "generate a video of...", "create a video...", "/video ...")
- Handle the video request flow similar to image generation
- Call `generate-video` edge function
- Create assistant message with `type: 'video'` and `videoUrl`

### 5. Update `src/components/chat/ChatMessage.tsx`
- Add a video message renderer (similar to image renderer)
- Display a `<video>` element with controls, autoplay (muted), and loop
- Add download button overlay on hover
- Add loading skeleton while video loads

### 6. Update `src/components/chat/ChatArea.tsx`
- Add a "Video Generation" feature card on the welcome screen with a Video icon
- Update the loading indicator to show "Generating video..." for video requests

---

## Technical Details

### Runway ML API Flow

```text
POST https://api.dev.runware.ai/v1/tasks
  --> Creates generation task, returns task ID

GET https://api.dev.runware.ai/v1/tasks/{id}
  --> Poll until status = "SUCCEEDED"
  --> Returns output video URL
```

Note: Runway's actual API endpoint is `https://api.runwayml.com/v2/`, using their Gen-3 Alpha Turbo model for fastest generation.

### Video Detection Patterns
- "generate a video of ..."
- "create a video of ..."
- "make a video of ..."
- "/video ..."

### Message Type Extension
```typescript
type?: 'text' | 'code' | 'error' | 'image' | 'document' | 'video';
videoUrl?: string;
```

### Video Player in Chat
- Inline `<video>` element with native controls
- Autoplay muted with loop for preview
- Download button on hover
- Loading skeleton placeholder

