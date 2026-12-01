// Splits long text into overlapping chunks of roughly `chunkSize` characters.
//
// Why chunk at all? Embedding a whole 50-page PDF as one vector would blur
// every topic together. Small chunks give precise vectors, so search can
// find the exact paragraph that answers a question.
//
// Why overlap? A sentence cut at a chunk boundary still appears whole in
// the neighbouring chunk, so no idea is lost between pieces.
export function chunkText(text, { chunkSize = 1000, overlap = 150 } = {}) {
  const clean = text
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return [];

  const chunks = [];
  let start = 0;

  while (start < clean.length) {
    let end = Math.min(start + chunkSize, clean.length);

    if (end < clean.length) {
      // Prefer a natural break (paragraph > sentence > line > word)
      // somewhere in the last 30% of the window.
      const window = clean.slice(start, end);
      const minBreak = Math.floor(chunkSize * 0.7);
      const breakAt = [
        window.lastIndexOf('\n\n'),
        window.lastIndexOf('. '),
        window.lastIndexOf('\n'),
        window.lastIndexOf(' '),
      ].find((i) => i >= minBreak);
      if (breakAt !== undefined) end = start + breakAt + 1;
    }

    const piece = clean.slice(start, end).trim();
    if (piece) chunks.push(piece);
    if (end >= clean.length) break;

    // Step back by `overlap` characters, then forward to the next word start.
    let next = end - overlap;
    const space = clean.indexOf(' ', next);
    if (space !== -1 && space < end) next = space + 1;
    start = Math.max(next, start + 1);
  }

  return chunks;
}
