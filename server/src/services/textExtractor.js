import { PDFParse } from 'pdf-parse';

// Turns an uploaded file buffer into plain text.
export async function extractText(buffer, mimeType) {
  if (mimeType === 'application/pdf') {
    // pdf.js expects a Uint8Array, not a Node Buffer
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const result = await parser.getText();
      return { text: result.text ?? '', pageCount: result.total ?? result.pages?.length ?? 0 };
    } finally {
      await parser.destroy();
    }
  }

  // text/plain and text/markdown
  return { text: buffer.toString('utf8'), pageCount: 0 };
}
