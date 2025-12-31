import { Conversation, Message } from '@/types/chat';

type ExportFormat = 'txt' | 'md' | 'pdf';

const formatTimestamp = (timestamp: string): string => {
  return new Date(timestamp).toLocaleString();
};

const generateTextContent = (conversation: Conversation): string => {
  let content = `Conversation: ${conversation.title}\n`;
  content += `Date: ${formatTimestamp(conversation.timestamp)}\n`;
  content += `${'='.repeat(50)}\n\n`;

  conversation.messages.forEach((message) => {
    const role = message.role === 'user' ? 'You' : 'SSGPT';
    content += `[${formatTimestamp(message.timestamp)}] ${role}:\n`;
    content += `${message.content}\n\n`;
  });

  return content;
};

const generateMarkdownContent = (conversation: Conversation): string => {
  let content = `# ${conversation.title}\n\n`;
  content += `**Date:** ${formatTimestamp(conversation.timestamp)}\n\n`;
  content += `---\n\n`;

  conversation.messages.forEach((message) => {
    const role = message.role === 'user' ? '**You**' : '**SSGPT**';
    content += `### ${role}\n`;
    content += `*${formatTimestamp(message.timestamp)}*\n\n`;
    content += `${message.content}\n\n`;
    content += `---\n\n`;
  });

  return content;
};

const generatePdfContent = async (conversation: Conversation): Promise<Blob> => {
  // Create a simple HTML structure that can be converted to PDF
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${conversation.title}</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 40px 20px;
          line-height: 1.6;
          color: #1a1a1a;
        }
        h1 {
          color: #3b3bff;
          border-bottom: 2px solid #3b3bff;
          padding-bottom: 10px;
        }
        .meta {
          color: #666;
          margin-bottom: 30px;
        }
        .message {
          margin-bottom: 24px;
          padding: 16px;
          border-radius: 8px;
        }
        .user {
          background: #f0f0ff;
          border-left: 4px solid #3b3bff;
        }
        .assistant {
          background: #f5f5f5;
          border-left: 4px solid #888;
        }
        .role {
          font-weight: bold;
          margin-bottom: 8px;
        }
        .user .role { color: #3b3bff; }
        .assistant .role { color: #444; }
        .timestamp {
          font-size: 12px;
          color: #888;
          margin-bottom: 8px;
        }
        .content {
          white-space: pre-wrap;
          word-wrap: break-word;
        }
        pre {
          background: #282c34;
          color: #abb2bf;
          padding: 12px;
          border-radius: 6px;
          overflow-x: auto;
        }
        code {
          font-family: 'Monaco', 'Menlo', monospace;
          font-size: 14px;
        }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(conversation.title)}</h1>
      <p class="meta">Exported on ${formatTimestamp(new Date().toISOString())}</p>
      ${conversation.messages.map(message => `
        <div class="message ${message.role}">
          <div class="role">${message.role === 'user' ? 'You' : 'SSGPT'}</div>
          <div class="timestamp">${formatTimestamp(message.timestamp)}</div>
          <div class="content">${escapeHtml(message.content)}</div>
        </div>
      `).join('')}
    </body>
    </html>
  `;

  // Create a blob from HTML for PDF-like download
  // Note: For true PDF generation, we'd need a library like jspdf or html2pdf
  // This creates a printable HTML that can be saved as PDF via browser print
  return new Blob([html], { type: 'text/html' });
};

const escapeHtml = (text: string): string => {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

const downloadFile = (content: Blob | string, filename: string, mimeType: string) => {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const sanitizeFilename = (title: string): string => {
  return title
    .replace(/[^a-z0-9]/gi, '_')
    .replace(/_+/g, '_')
    .substring(0, 50);
};

export const exportConversation = async (
  conversation: Conversation,
  format: ExportFormat
): Promise<void> => {
  const filename = sanitizeFilename(conversation.title);
  const timestamp = new Date().toISOString().split('T')[0];

  switch (format) {
    case 'txt': {
      const content = generateTextContent(conversation);
      downloadFile(content, `${filename}_${timestamp}.txt`, 'text/plain');
      break;
    }
    case 'md': {
      const content = generateMarkdownContent(conversation);
      downloadFile(content, `${filename}_${timestamp}.md`, 'text/markdown');
      break;
    }
    case 'pdf': {
      const content = await generatePdfContent(conversation);
      // Open in new window for printing to PDF
      const url = URL.createObjectURL(content);
      const printWindow = window.open(url, '_blank');
      if (printWindow) {
        printWindow.onload = () => {
          printWindow.print();
        };
      }
      break;
    }
  }
};

export const exportAllConversations = async (
  conversations: Conversation[],
  format: 'txt' | 'md'
): Promise<void> => {
  const timestamp = new Date().toISOString().split('T')[0];
  
  let content = format === 'md' 
    ? `# SSGPT Conversation Export\n\n**Exported:** ${formatTimestamp(new Date().toISOString())}\n\n**Total Conversations:** ${conversations.length}\n\n---\n\n`
    : `SSGPT Conversation Export\nExported: ${formatTimestamp(new Date().toISOString())}\nTotal Conversations: ${conversations.length}\n${'='.repeat(50)}\n\n`;

  conversations.forEach((conv, index) => {
    if (format === 'md') {
      content += `## ${index + 1}. ${conv.title}\n\n`;
      content += generateMarkdownContent(conv);
      content += '\n\n';
    } else {
      content += `\n${'#'.repeat(50)}\n`;
      content += `Conversation ${index + 1}\n`;
      content += `${'#'.repeat(50)}\n\n`;
      content += generateTextContent(conv);
    }
  });

  const extension = format === 'md' ? 'md' : 'txt';
  const mimeType = format === 'md' ? 'text/markdown' : 'text/plain';
  downloadFile(content, `ssgpt_all_conversations_${timestamp}.${extension}`, mimeType);
};
