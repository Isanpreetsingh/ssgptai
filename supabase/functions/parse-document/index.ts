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
    const { fileContent, fileName, fileType } = await req.json();

    if (!fileContent || !fileName) {
      return new Response(
        JSON.stringify({ error: 'File content and name are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing document: ${fileName}, type: ${fileType}`);

    let extractedText = '';

    // Helper function to call Gemini with retry logic
    const callGeminiWithRetry = async (mimeType: string, maxRetries = 3): Promise<string> => {
      const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
      if (!geminiApiKey) {
        throw new Error('Document processing requires GEMINI_API_KEY');
      }

      let lastError: Error | null = null;
      
      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          if (attempt > 0) {
            // Wait before retry with exponential backoff
            const waitTime = Math.min(1000 * Math.pow(2, attempt), 30000);
            console.log(`Retry attempt ${attempt + 1}, waiting ${waitTime}ms...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }

          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: "Extract and return ALL the text content from this document. Preserve the structure, headings, paragraphs, and any lists. Return only the extracted text without any additional commentary." },
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: fileContent
                    }
                  }
                ]
              }],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 8192,
              }
            }),
          });

          if (response.status === 429) {
            const errorData = await response.json();
            const retryMatch = errorData?.error?.message?.match(/retry in (\d+(?:\.\d+)?)/i);
            const retryDelay = retryMatch ? Math.ceil(parseFloat(retryMatch[1]) * 1000) : 5000;
            console.log(`Rate limited, waiting ${retryDelay}ms before retry...`);
            await new Promise(resolve => setTimeout(resolve, retryDelay));
            continue;
          }

          if (!response.ok) {
            const errorText = await response.text();
            console.error('Gemini extraction error:', errorText);
            throw new Error('Failed to extract text from document');
          }

          const data = await response.json();
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
          
          if (!text) {
            throw new Error('Could not extract text from document');
          }
          
          return text;
        } catch (error) {
          lastError = error as Error;
          console.error(`Attempt ${attempt + 1} failed:`, error);
        }
      }
      
      throw lastError || new Error('Failed to process document after retries');
    };

    // Handle different file types
    if (fileType === 'text/plain' || fileName.endsWith('.txt')) {
      // Plain text - decode base64
      extractedText = atob(fileContent);
    } else if (fileType === 'application/json' || fileName.endsWith('.json')) {
      // JSON file
      const jsonContent = atob(fileContent);
      extractedText = `JSON Document Content:\n${jsonContent}`;
    } else if (fileName.endsWith('.md') || fileType === 'text/markdown') {
      // Markdown
      extractedText = atob(fileContent);
    } else if (fileName.endsWith('.csv') || fileType === 'text/csv') {
      // CSV file
      extractedText = `CSV Data:\n${atob(fileContent)}`;
    } else if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
      extractedText = await callGeminiWithRetry('application/pdf');
    } else if (
      fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      extractedText = await callGeminiWithRetry('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    } else {
      // Try to decode as text for unknown types
      try {
        extractedText = atob(fileContent);
      } catch {
        return new Response(
          JSON.stringify({ error: `Unsupported file type: ${fileType || fileName}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Limit text length to prevent token overflow
    const maxLength = 50000;
    if (extractedText.length > maxLength) {
      extractedText = extractedText.substring(0, maxLength) + '\n\n[Document truncated due to length...]';
    }

    console.log(`Successfully extracted ${extractedText.length} characters from ${fileName}`);

    return new Response(
      JSON.stringify({ 
        text: extractedText,
        fileName,
        charCount: extractedText.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error processing document:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to process document' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
