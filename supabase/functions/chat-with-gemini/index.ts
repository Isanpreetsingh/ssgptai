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
    const lovableApiKey = Deno.env.get('LOVABLE_API_KEY');

    if (!lovableApiKey) {
      throw new Error('LOVABLE_API_KEY not configured');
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

    // Format messages for Lovable AI Gateway (OpenAI-compatible format)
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

    console.log('Calling Lovable AI Gateway with google/gemini-2.5-flash');

    try {
      const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lovableApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash',
          messages,
          temperature: 0.7,
          max_tokens: 2048,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Lovable AI Gateway error:', response.status, errorText);
        
        if (response.status === 429) {
          throw new Error('Rate limit exceeded. Please try again in a moment.');
        } else if (response.status === 402) {
          throw new Error('AI credits exhausted. Please add credits to continue.');
        }
        
        throw new Error(`AI Gateway error: ${response.status}`);
      }

      const data = await response.json();
      const generatedText = data.choices?.[0]?.message?.content || '';
      
      if (!generatedText) {
        console.error('Empty response from AI Gateway:', data);
        throw new Error('Empty response from AI service');
      }

      console.log('Successfully generated response');
      return new Response(JSON.stringify({ response: generatedText }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (error) {
      console.error('Error calling Lovable AI Gateway:', error);
      throw error;
    }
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