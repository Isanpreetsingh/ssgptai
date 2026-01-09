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

// Process text with Google Gemini API directly
async function processWithAI(
  userMessage: string, 
  conversationHistory: Array<{role: string, content: string}>
): Promise<string> {
  const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY');
  
  if (!GEMINI_API_KEY) {
    throw new Error('Gemini API key not configured');
  }

  // Convert conversation history to Gemini format
  const contents = [
    ...conversationHistory.map(msg => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    })),
    { role: 'user', parts: [{ text: userMessage }] }
  ];

  const systemInstruction = `You are a helpful voice AI assistant. Keep your responses concise and conversational since they will be spoken aloud. 
Avoid using markdown, bullet points, or other formatting that doesn't work well in speech.
Aim for responses that are 1-3 sentences unless the user asks for more detail.`;

  console.log('Calling Gemini API with messages:', contents.length);

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents,
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 256,
        }
      }),
    }
  );

  if (!response.ok) {
    const error = await response.text();
    console.error('Gemini API error:', response.status, error);
    if (response.status === 429) {
      throw new Error('Rate limit exceeded. Please wait a moment and try again.');
    }
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  
  if (!text) {
    throw new Error('No response from Gemini');
  }
  
  return text;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, roomName, userMessage, conversationHistory } = await req.json();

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

    if (action === 'chat') {
      // Process text message with AI
      if (!userMessage || userMessage.trim().length === 0) {
        return new Response(
          JSON.stringify({ response: '' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log('User message:', userMessage);

      // Get AI response
      const aiResponse = await processWithAI(userMessage, conversationHistory || []);

      console.log('AI Response:', aiResponse);

      return new Response(
        JSON.stringify({ response: aiResponse }),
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
