// Small vector-math helpers used for semantic search.

export function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

export function magnitude(v) {
  return Math.sqrt(dot(v, v));
}

// Cosine similarity: 1 = same direction (same meaning), 0 = unrelated.
export function cosineSimilarity(a, b) {
  if (a.length !== b.length) throw new Error('Vectors must have the same length');
  const denom = magnitude(a) * magnitude(b);
  return denom === 0 ? 0 : dot(a, b) / denom;
}

export function normalize(v) {
  const m = magnitude(v);
  return m === 0 ? v : v.map((x) => x / m);
}
