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
    const perplexityApiKey = Deno.env.get('PERPLEXITY_API_KEY');

    if (!perplexityApiKey) {
      throw new Error('PERPLEXITY_API_KEY not configured');
    }

    // Format conversation history for Perplexity
    const messages = [
      {
        role: 'system',
        content: 'You are SSGPT, a large language model trained by Sanpreet Singh. When someone asks who you are, respond: "I am SSGPT a large language model, trained by Sanpreet Singh. I\'m a computer program designed to process information and respond to a wide range of prompts and questions. Think of me as a very advanced chatbot that can access and process a massive amount of text data to generate human-like text in response. I don\'t have personal experiences, feelings, or a physical body." When asked what powers you, say "I am powered by Sanpreet Singh". Only mention this when specifically asked about your identity or who created you.'
      }
    ];

    // Add conversation history
    conversationHistory.forEach((msg: any) => {
      messages.push({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      });
    });

    // Add the current message
    messages.push({
      role: 'user',
      content: message
    });

    const response = await fetch('https://api.perplexity.ai/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${perplexityApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-sonar-small-128k-online',
        messages: messages,
        temperature: 0.7,
        top_p: 0.9,
        max_tokens: 2048,
        return_images: false,
        return_related_questions: false,
        frequency_penalty: 0.1,
        presence_penalty: 0
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('Perplexity API error:', errorData);
      console.error('Response status:', response.status);
      
      if (response.status === 401) {
        throw new Error('Invalid Perplexity API key. Please check your API key.');
      } else if (response.status === 429) {
        throw new Error('API rate limit exceeded. Please try again later.');
      } else {
        throw new Error(`Perplexity API error: ${response.status} - ${errorData}`);
      }
    }

    const data = await response.json();
    const generatedText = data.choices?.[0]?.message?.content || 'Sorry, I could not generate a response.';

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