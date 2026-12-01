import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { normalize } from '../utils/vector.js';
import { ApiError } from '../utils/ApiError.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('gemini');

// Single shared client for the whole app.
const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isBusy = (err) => err?.status === 429 || err?.status === 503;

// Pulls the readable message out of Google's nested JSON error text.
function describe(err) {
  const raw = err?.message || String(err);
  try {
    const outer = JSON.parse(raw);
    let msg = outer?.error?.message ?? raw;
    try { msg = JSON.parse(msg)?.error?.message ?? msg; } catch { /* not nested */ }
    return msg.split('\n')[0];
  } catch {
    return raw.split('\n')[0];
  }
}

// Retries rate-limit (429) and overload (503) errors with exponential
// backoff: 1s, 2s. Other errors fail straight away.
async function withRetry(label, fn, attempts = 3) {
  for (let i = 0; ; i++) {
    const started = Date.now();
    try {
      const result = await fn();
      log.debug(`${label} ok in ${Date.now() - started}ms`);
      return result;
    } catch (err) {
      const msg = describe(err);
      if (isBusy(err) && i < attempts - 1) {
        const wait = 1000 * 2 ** i;
        log.warn(`${label} failed (status ${err.status}): ${msg} -> retry ${i + 1}/${attempts - 1} in ${wait}ms`);
        await sleep(wait);
        continue;
      }
      log.error(`${label} failed after ${i + 1} attempt(s) (status ${err?.status ?? 'n/a'}): ${msg}`);
      throw err;
    }
  }
}

// Runs fn(model) on the main chat model, then on each fallback model
// if the previous one is overloaded or out of quota.
async function withModelFallback(label, fn) {
  const models = [env.chatModel, ...env.chatFallbackModels.filter((m) => m !== env.chatModel)];
  let lastErr;
  for (const [i, model] of models.entries()) {
    try {
      const result = await withRetry(`${label} [${model}]`, () => fn(model), i === models.length - 1 ? 3 : 2);
      if (i > 0) log.info(`${label} succeeded using fallback model ${model}`);
      return result;
    } catch (err) {
      lastErr = err;
      if (!isBusy(err)) break;
      if (models[i + 1]) log.warn(`${label}: model ${model} unavailable, switching to ${models[i + 1]}`);
    }
  }
  throw toApiError(lastErr);
}

function toApiError(err) {
  if (err instanceof ApiError) return err;
  const status = err?.status;
  const raw = describe(err);
  if (status === 429) {
    return new ApiError(429, `Gemini quota / rate limit reached. Wait a minute and try again. (${raw})`);
  }
  if (status === 503) {
    return new ApiError(503, 'Gemini is overloaded right now. Please try again in a moment.');
  }
  if (/api key/i.test(raw)) {
    return new ApiError(500, 'Gemini API key is missing or invalid. Check GEMINI_API_KEY in server/.env.');
  }
  return new ApiError(502, `AI request failed: ${raw}`);
}

// ---------- Embeddings ----------

const usesPromptPrefixes = () => env.embeddingModel.includes('embedding-2');

// gemini-embedding-2 uses text prefixes to tell "questions" apart from
// "documents"; older models use the taskType setting instead.
function prepareForEmbedding(text, kind, title) {
  if (!usesPromptPrefixes()) return text;
  return kind === 'query'
    ? `task: search result | query: ${text}`
    : `title: ${title || 'none'} | text: ${text}`;
}

/**
 * Converts texts into embedding vectors (arrays of numbers that capture meaning).
 * @param {string[]} texts
 * @param {{kind?: 'document'|'query', title?: string}} options
 * @returns {Promise<number[][]>}
 */
export async function embedTexts(texts, { kind = 'document', title } = {}) {
  const BATCH_SIZE = 50;
  const vectors = [];
  log.info(`Embedding ${texts.length} ${kind} text(s) with ${env.embeddingModel}`);

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);
    const config = { outputDimensionality: env.embeddingDimensions };
    if (!usesPromptPrefixes()) {
      config.taskType = kind === 'query' ? 'RETRIEVAL_QUERY' : 'RETRIEVAL_DOCUMENT';
    }

    let response;
    try {
      response = await withRetry(`embed batch ${i / BATCH_SIZE + 1}`, () =>
        ai.models.embedContent({
          model: env.embeddingModel,
          // One Content object per text -> one embedding per text
          contents: batch.map((t) => ({ parts: [{ text: prepareForEmbedding(t, kind, title) }] })),
          config,
        })
      );
    } catch (err) {
      throw toApiError(err);
    }

    if (!response.embeddings || response.embeddings.length !== batch.length) {
      log.error(`Embedding returned ${response.embeddings?.length ?? 0} vectors for ${batch.length} texts`);
      throw new ApiError(502, 'Embedding service returned an unexpected response');
    }
    vectors.push(...response.embeddings.map((e) => normalize(e.values)));
  }

  return vectors;
}

export async function embedQuery(text) {
  const [vector] = await embedTexts([text], { kind: 'query' });
  return vector;
}

// ---------- Text generation ----------

/** Streams a chat answer piece by piece (used for the typing effect). */
export async function* streamChat({ systemInstruction, history = [], message }) {
  const contents = [
    ...history.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: message }] },
  ];

  log.info(`Chat stream starting (history: ${history.length} msgs, prompt: ${message.length} chars)`);
  const started = Date.now();
  const stream = await withModelFallback('chat stream', (model) =>
    ai.models.generateContentStream({ model, contents, config: { systemInstruction } })
  );

  let chars = 0;
  try {
    for await (const chunk of stream) {
      if (chunk.text) {
        chars += chunk.text.length;
        yield chunk.text;
      }
    }
    log.info(`Chat stream finished: ${chars} chars in ${Date.now() - started}ms`);
  } catch (err) {
    log.error(`Chat stream broke after ${chars} chars: ${describe(err)}`);
    throw toApiError(err);
  }
}

/**
 * Asks Gemini for JSON that matches `schema` (structured output),
 * so we never have to parse free-form text.
 */
export async function generateJSON({ systemInstruction, prompt, schema, label = 'generateJSON' }) {
  log.info(`${label}: sending prompt (${prompt.length} chars)`);
  const started = Date.now();
  const response = await withModelFallback(label, (model) =>
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    })
  );

  try {
    const json = JSON.parse(response.text);
    log.info(`${label}: got valid JSON in ${Date.now() - started}ms (model ${response.modelVersion ?? '?'})`);
    return json;
  } catch {
    const reason = response.candidates?.[0]?.finishReason;
    log.error(`${label}: invalid JSON (finishReason=${reason}). First 300 chars: ${String(response.text).slice(0, 300)}`);
    throw new ApiError(502, 'The AI returned an invalid response. Please try again.');
  }
}
