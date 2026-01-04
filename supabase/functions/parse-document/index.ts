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
      // For PDF, we'll use Gemini's vision capability to extract text
      const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
      if (!geminiApiKey) {
        throw new Error('PDF processing requires GEMINI_API_KEY');
      }

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: "Extract and return ALL the text content from this PDF document. Preserve the structure, headings, paragraphs, and any lists. Return only the extracted text without any additional commentary." },
              {
                inline_data: {
                  mime_type: "application/pdf",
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

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini PDF extraction error:', errorText);
        throw new Error('Failed to extract text from PDF');
      }

      const data = await response.json();
      extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      
      if (!extractedText) {
        throw new Error('Could not extract text from PDF');
      }
    } else if (
      fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      // For DOCX, use Gemini's document understanding
      const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
      if (!geminiApiKey) {
        throw new Error('DOCX processing requires GEMINI_API_KEY');
      }

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: "Extract and return ALL the text content from this Word document. Preserve the structure, headings, paragraphs, and any lists. Return only the extracted text without any additional commentary." },
              {
                inline_data: {
                  mime_type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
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

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini DOCX extraction error:', errorText);
        throw new Error('Failed to extract text from Word document');
      }

      const data = await response.json();
      extractedText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      
      if (!extractedText) {
        throw new Error('Could not extract text from Word document');
      }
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
