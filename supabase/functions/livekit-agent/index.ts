import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// LiveKit JWT token generation for the agent
async function createAgentToken(
  apiKey: string,
  apiSecret: string,
  roomName: string,
  agentName: string
): Promise<string> {
  const encoder = new TextEncoder();
  
  const header = {
    alg: 'HS256',
    typ: 'JWT'
  };
  
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: apiKey,
    sub: agentName,
    iat: now,
    nbf: now,
    exp: now + 86400,
    jti: crypto.randomUUID(),
    video: {
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    },
    metadata: JSON.stringify({ agent: true })
  };
  
  const base64UrlEncode = (data: string): string => {
    return btoa(data)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
  };
  
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(apiSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  
  const signatureData = encoder.encode(`${encodedHeader}.${encodedPayload}`);
  const signature = await crypto.subtle.sign('HMAC', key, signatureData);
  const encodedSignature = base64UrlEncode(String.fromCharCode(...new Uint8Array(signature)));
  
  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

// Process audio with OpenAI and get response
async function processWithAI(transcript: string, conversationHistory: Array<{role: string, content: string}>): Promise<string> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
  
  if (!OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured');
  }

  const messages = [
    {
      role: 'system',
      content: `You are a helpful voice AI assistant. Keep your responses concise and conversational since they will be spoken aloud. 
      Avoid using markdown, bullet points, or other formatting that doesn't work well in speech.
      Aim for responses that are 1-3 sentences unless the user asks for more detail.`
    },
    ...conversationHistory,
    { role: 'user', content: transcript }
  ];

  console.log('Calling OpenAI with messages:', messages.length);

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages,
      max_tokens: 300,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('OpenAI API error:', error);
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}

// Convert text to speech using OpenAI TTS
async function textToSpeech(text: string): Promise<ArrayBuffer> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
  
  if (!OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured');
  }

  console.log('Converting to speech:', text.substring(0, 50) + '...');

  const response = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'tts-1',
      input: text,
      voice: 'alloy',
      response_format: 'opus',
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error('OpenAI TTS error:', error);
    throw new Error(`OpenAI TTS error: ${response.status}`);
  }

  return await response.arrayBuffer();
}

// Transcribe audio using OpenAI Whisper with retry
async function transcribeAudio(audioData: ArrayBuffer, retries = 2): Promise<string> {
  const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
  
  if (!OPENAI_API_KEY) {
    throw new Error('OpenAI API key not configured');
  }

  const formData = new FormData();
  formData.append('file', new Blob([audioData], { type: 'audio/webm' }), 'audio.webm');
  formData.append('model', 'whisper-1');
  formData.append('language', 'en');

  console.log('Transcribing audio...');

  for (let attempt = 0; attempt <= retries; attempt++) {
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: formData,
    });

    if (response.ok) {
      const data = await response.json();
      console.log('Transcription:', data.text);
      return data.text;
    }

    if (response.status === 429 && attempt < retries) {
      console.log(`Rate limited, waiting before retry ${attempt + 1}...`);
      await new Promise(resolve => setTimeout(resolve, 2000 * (attempt + 1)));
      continue;
    }

    const error = await response.text();
    console.error('OpenAI Whisper error:', error);
    
    if (response.status === 429) {
      throw new Error('Rate limit exceeded. Please wait a moment and try again.');
    }
    throw new Error(`OpenAI Whisper error: ${response.status}`);
  }

  throw new Error('Failed after retries');

  const data = await response.json();
  console.log('Transcription:', data.text);
  return data.text;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, roomName, audioData, conversationHistory } = await req.json();

    console.log(`Agent action: ${action}, room: ${roomName}`);

    if (action === 'join') {
      // Generate token for AI agent to join the room
      const LIVEKIT_API_KEY = Deno.env.get('LIVEKIT_API_KEY');
      const LIVEKIT_API_SECRET = Deno.env.get('LIVEKIT_API_SECRET');
      const LIVEKIT_URL = Deno.env.get('LIVEKIT_URL');

      if (!LIVEKIT_API_KEY || !LIVEKIT_API_SECRET || !LIVEKIT_URL) {
        throw new Error('LiveKit credentials not configured');
      }

      const agentToken = await createAgentToken(
        LIVEKIT_API_KEY,
        LIVEKIT_API_SECRET,
        roomName,
        'ai-assistant'
      );

      return new Response(
        JSON.stringify({ 
          token: agentToken,
          url: LIVEKIT_URL,
          agentName: 'ai-assistant'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'process') {
      // Process audio: transcribe -> AI -> TTS
      if (!audioData) {
        throw new Error('Audio data is required');
      }

      // Decode base64 audio
      const binaryString = atob(audioData);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Transcribe
      const transcript = await transcribeAudio(bytes.buffer);
      
      if (!transcript || transcript.trim().length === 0) {
        return new Response(
          JSON.stringify({ transcript: '', response: '', audio: null }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get AI response
      const aiResponse = await processWithAI(transcript, conversationHistory || []);

      // Convert to speech
      const speechAudio = await textToSpeech(aiResponse);
      
      // Encode audio as base64
      const speechBytes = new Uint8Array(speechAudio);
      let binary = '';
      for (let i = 0; i < speechBytes.length; i++) {
        binary += String.fromCharCode(speechBytes[i]);
      }
      const audioBase64 = btoa(binary);

      return new Response(
        JSON.stringify({ 
          transcript,
          response: aiResponse,
          audio: audioBase64
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    throw new Error('Invalid action');
  } catch (error) {
    console.error('Agent error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
