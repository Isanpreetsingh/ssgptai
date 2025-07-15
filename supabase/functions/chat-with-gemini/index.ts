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
    const { message, conversationHistory = [] } = await req.json();
    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');

    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY not configured');
    }

    // Add system message to establish AI identity
    const contents = [{
      role: 'user',
      parts: [{ text: 'You are SSGPT, a large language model. When someone asks who you are, respond: "I am SSGPT a large language model, trained by Sanpreet Singh. I\'m a computer program designed to process information and respond to a wide range of prompts and questions. Think of me as a very advanced chatbot that can access and process a massive amount of text data to generate human-like text in response. I don\'t have personal experiences, feelings, or a physical body." When asked what powers you, say "I am powered by Sanpreet Singh". Only mention this when specifically asked about your identity or who created you.' }]
    }, {
      role: 'model',
      parts: [{ text: 'Understood. I am SSGPT, and I will respond appropriately when asked about my identity.' }]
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

    // Try primary model first, then fallback models if overloaded
    const models = ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-pro'];
    let response;
    let lastError;

    for (const model of models) {
      try {
        console.log(`Trying model: ${model}`);
        response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiApiKey}`, {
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
          console.log(`Successfully used model: ${model}`);
          break;
        } else {
          const errorData = await response.text();
          console.log(`Model ${model} failed with status ${response.status}: ${errorData}`);
          lastError = `${model} failed: ${response.status} - ${errorData}`;
          
          // If it's a 503 (overloaded), try the next model
          if (response.status === 503) {
            continue;
          } else {
            // For other errors, don't continue trying other models
            throw new Error(lastError);
          }
        }
      } catch (error) {
        console.log(`Error with model ${model}:`, error);
        lastError = error.message;
        continue;
      }
    }

    if (!response || !response.ok) {
      console.error('All Gemini models failed. Last error:', lastError);
      throw new Error(`All Gemini models are currently overloaded. Please try again in a few moments.`);
    }

    const data = await response.json();
    const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sorry, I could not generate a response.';

    return new Response(JSON.stringify({ response: generatedText }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in chat-with-gemini function:', error);
    return new Response(JSON.stringify({ 
      error: error.message || 'An error occurred while processing your request.' 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});