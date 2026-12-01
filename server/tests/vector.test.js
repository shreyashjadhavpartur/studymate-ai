import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, normalize } from '../src/utils/vector.js';

test('identical vectors have similarity 1', () => {
  assert.equal(cosineSimilarity([1, 2, 3], [1, 2, 3]).toFixed(6), '1.000000');
});

test('perpendicular vectors have similarity 0', () => {
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
});

test('opposite vectors have similarity -1', () => {
  assert.equal(cosineSimilarity([1, 1], [-1, -1]).toFixed(6), '-1.000000');
});

test('normalize produces a unit vector', () => {
  const v = normalize([3, 4]);
  assert.deepEqual(v, [0.6, 0.8]);
});

test('throws on vectors of different length', () => {
  assert.throws(() => cosineSimilarity([1, 2], [1, 2, 3]));
});
