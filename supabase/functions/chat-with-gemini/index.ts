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
    const { message, conversationHistory = [], customization = null } = await req.json();
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    const openaiApiKey = Deno.env.get('OPENAI_API_KEY');

    console.log('API Keys status:', {
      hasGeminiKey: !!geminiApiKey,
      hasOpenAIKey: !!openaiApiKey,
      geminiKeyLength: geminiApiKey?.length || 0,
      openaiKeyLength: openaiApiKey?.length || 0
    });

    if (!geminiApiKey && !openaiApiKey) {
      throw new Error('Neither GEMINI_API_KEY nor OPENAI_API_KEY configured');
    }

    // Build system message with customization
    let systemMessage = 'You are SSGPT, a large language model. When someone asks who you are, respond: "I am SSGPT a large language model, trained by Sanpreet Singh. I\'m a computer program designed to process information and respond to a wide range of prompts and questions. Think of me as a very advanced chatbot that can access and process a massive amount of text data to generate human-like text in response. I don\'t have personal experiences, feelings, or a physical body." When asked what powers you, say "I am powered by Sanpreet Singh". Only mention this when specifically asked about your identity or who created you.';
    
    // Add customization if available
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

    const contents = [{
      role: 'user',
      parts: [{ text: systemMessage }]
    }, {
      role: 'model',
      parts: [{ text: 'Understood. I am SSGPT, and I will respond appropriately when asked about my identity. I will also consider any customization preferences provided.' }]
    }];

    // Format conversation history for Gemini
    const historyContents = conversationHistory.map((msg: any) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // Add conversation history
    contents.push(...historyContents);

    // Add the current message
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    let generatedText = '';

    // Try Gemini first if available
    if (geminiApiKey) {
      const models = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-pro'];
      let geminiSuccess = false;

      for (const model of models) {
        try {
          console.log(`Trying Gemini model: ${model}`);
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              contents,
              generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 2048,
              },
              safetySettings: [
                {
                  category: "HARM_CATEGORY_HARASSMENT",
                  threshold: "BLOCK_MEDIUM_AND_ABOVE"
                },
                {
                  category: "HARM_CATEGORY_HATE_SPEECH",
                  threshold: "BLOCK_MEDIUM_AND_ABOVE"
                },
                {
                  category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
                  threshold: "BLOCK_MEDIUM_AND_ABOVE"
                },
                {
                  category: "HARM_CATEGORY_DANGEROUS_CONTENT",
                  threshold: "BLOCK_MEDIUM_AND_ABOVE"
                }
              ]
            }),
          });

          if (response.ok) {
            const data = await response.json();
            generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (generatedText) {
              console.log(`Successfully used Gemini model: ${model}`);
              geminiSuccess = true;
              break;
            }
          } else if (response.status !== 503) {
            // For non-503 errors, don't try other models
            const err = await response.text();
            console.log('Gemini error', response.status, err);
            break;
          }
        } catch (error) {
          console.log(`Error with Gemini model ${model}:`, error);
          continue;
        }
      }

      if (geminiSuccess) {
        return new Response(JSON.stringify({ response: generatedText }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Fallback to OpenAI if Gemini failed or not available
    if (openaiApiKey) {
      console.log('Falling back to OpenAI');
      
      // Format conversation history for OpenAI
      const messages = [
        { role: 'system', content: systemMessage }
      ];

      // Add conversation history
      conversationHistory.forEach((msg: any) => {
        messages.push({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: msg.content
        });
      });

      // Add current message
      messages.push({ role: 'user', content: message });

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
          }),
        });

        if (response.ok) {
          const data = await response.json();
          generatedText = data.choices?.[0]?.message?.content || '';
          
          if (generatedText) {
            console.log('Successfully used OpenAI');
            return new Response(JSON.stringify({ response: generatedText }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          } else {
            console.log('OpenAI returned empty response:', data);
          }
        } else {
          const errorText = await response.text();
          console.log('OpenAI API error:', response.status, errorText);
        }
      } catch (error) {
        console.log('OpenAI error:', error);
      }
    }

    // If all services failed
    const fallbackMessage = "I'm currently unable to reach my AI services. Please try again shortly.";
    return new Response(JSON.stringify({ response: fallbackMessage }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (error) {
    console.error('Error in chat-with-gemini function:', error);
    
    // Return specific error messages based on error type
    let errorMessage = 'I ran into an issue processing your request. Please try again shortly.';
    
    if (error instanceof Error) {
      if (error.message.includes('Rate limit')) {
        errorMessage = 'I\'m receiving too many requests right now. Please wait a moment and try again.';
      } else if (error.message.includes('credits')) {
        errorMessage = 'AI credits are exhausted. Please contact support or try again later.';
      } else if (error.message.includes('LOVABLE_API_KEY')) {
        errorMessage = 'AI service configuration error. Please contact support.';
      } else {
        errorMessage = `Error: ${error.message}`;
      }
    }
    
    return new Response(JSON.stringify({ response: errorMessage }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});