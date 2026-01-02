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
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { message, conversationHistory = [], customization = null } = await req.json();
    
    // Validate inputs
    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Invalid request' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (message.trim().length > 4000) {
      return new Response(
        JSON.stringify({ error: 'Message too long' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!Array.isArray(conversationHistory) || conversationHistory.length > 50) {
      return new Response(
        JSON.stringify({ error: 'Invalid conversation history' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');

    if (!geminiApiKey && !openaiApiKey) {
      console.error('Configuration error: No AI API keys available');
      return new Response(
        JSON.stringify({ error: 'AI service unavailable' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Build system message with customization
    let systemMessage = 'You are SSGPT, a large language model. When someone asks who you are, respond: "I am SSGPT a large language model, trained by Sanpreet Singh. I\'m a computer program designed to process information and respond to a wide range of prompts and questions. Think of me as a very advanced chatbot that can access and process a massive amount of text data to generate human-like text in response. I don\'t have personal experiences, feelings, or a physical body." When asked what powers you, say "I am powered by Sanpreet Singh". Only mention this when specifically asked about your identity or who created you.';
    
    if (customization && customization.enableForNewChats) {
      if (customization.nickname) {
        systemMessage += ` The user prefers to be called "${customization.nickname}".`;
      }
      if (customization.profession) {
        systemMessage += ` The user works as a ${customization.profession}.`;
      }
      if (customization.traits && customization.traits.length > 0) {
        systemMessage += ` Please embody these traits in your responses: ${customization.traits.join(', ')}.`;
      }
    }

    // Try OpenAI streaming first (better streaming support)
    if (openaiApiKey) {
      const messages = [
        { role: 'system', content: systemMessage },
        ...conversationHistory
          .filter((msg: any) => msg?.role && msg?.content)
          .slice(-10)
          .map((msg: any) => ({
            role: msg.role === 'assistant' ? 'assistant' : 'user',
            content: String(msg.content).substring(0, 10000)
          })),
        { role: 'user', content: message }
      ];

      try {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${openaiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages,
            temperature: 0.7,
            max_tokens: 2048,
            stream: true,
          }),
        });

        if (response.ok && response.body) {
          return new Response(response.body, {
            headers: { 
              ...corsHeaders, 
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive'
            },
          });
        }
        
        if (response.status === 429) {
          return new Response(
            JSON.stringify({ error: 'Rate limit exceeded' }),
            { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        console.error('OpenAI streaming error:', response.status);
      } catch (error) {
        console.error('OpenAI streaming error:', error);
      }
    }

    // Fallback to Gemini streaming
    if (geminiApiKey) {
      const contents = [
        { role: 'user', parts: [{ text: systemMessage }] },
        { role: 'model', parts: [{ text: 'Understood. I am SSGPT.' }] },
        ...conversationHistory
          .filter((msg: any) => msg?.role && msg?.content)
          .slice(-10)
          .map((msg: any) => ({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(msg.content).substring(0, 10000) }]
          })),
        { role: 'user', parts: [{ text: message }] }
      ];

      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?key=${geminiApiKey}&alt=sse`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents,
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 2048,
              },
            }),
          }
        );

        if (response.ok && response.body) {
          // Transform Gemini SSE to OpenAI-compatible format
          const reader = response.body.getReader();
          const encoder = new TextEncoder();
          const decoder = new TextDecoder();

          const stream = new ReadableStream({
            async start(controller) {
              try {
                while (true) {
                  const { done, value } = await reader.read();
                  if (done) {
                    controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                    controller.close();
                    break;
                  }

                  const chunk = decoder.decode(value, { stream: true });
                  const lines = chunk.split('\n');
                  
                  for (const line of lines) {
                    if (line.startsWith('data: ')) {
                      try {
                        const data = JSON.parse(line.slice(6));
                        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
                        if (text) {
                          const openAIFormat = {
                            choices: [{ delta: { content: text } }]
                          };
                          controller.enqueue(encoder.encode(`data: ${JSON.stringify(openAIFormat)}\n\n`));
                        }
                      } catch {
                        // Skip invalid JSON
                      }
                    }
                  }
                }
              } catch (error) {
                console.error('Stream error:', error);
                controller.error(error);
              }
            }
          });

          return new Response(stream, {
            headers: { 
              ...corsHeaders, 
              'Content-Type': 'text/event-stream',
              'Cache-Control': 'no-cache',
              'Connection': 'keep-alive'
            },
          });
        }
      } catch (error) {
        console.error('Gemini streaming error:', error);
      }
    }

    return new Response(
      JSON.stringify({ error: 'AI service unavailable' }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in chat-stream function:', error);
    return new Response(
      JSON.stringify({ error: 'An error occurred' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
