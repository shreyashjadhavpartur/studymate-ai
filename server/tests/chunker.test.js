import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkText } from '../src/services/chunker.js';

test('returns no chunks for empty text', () => {
  assert.deepEqual(chunkText('   \n\n  '), []);
});

test('keeps short text as a single chunk', () => {
  assert.deepEqual(chunkText('Hello world.'), ['Hello world.']);
});

test('splits long text into chunks no longer than chunkSize', () => {
  const text = 'Operating systems manage hardware resources. '.repeat(200);
  const chunks = chunkText(text, { chunkSize: 500, overlap: 50 });
  assert.ok(chunks.length > 1);
  for (const c of chunks) assert.ok(c.length <= 500, `chunk too long: ${c.length}`);
});

test('consecutive chunks overlap so no sentence is lost', () => {
  const text = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} is here.`).join(' ');
  const chunks = chunkText(text, { chunkSize: 300, overlap: 80 });
  for (let i = 1; i < chunks.length; i++) {
    const tail = chunks[i - 1].slice(-30);
    const head = chunks[i].slice(0, 120);
    const sharesWords = tail.split(' ').some((w) => w.length > 3 && head.includes(w));
    assert.ok(sharesWords, `chunks ${i - 1} and ${i} do not overlap`);
  }
});

test('covers the whole input', () => {
  const words = Array.from({ length: 800 }, (_, i) => `w${i}`);
  const chunks = chunkText(words.join(' '), { chunkSize: 400, overlap: 60 });
  const joined = chunks.join(' ');
  for (const w of words) assert.ok(joined.includes(w), `missing ${w}`);
});
