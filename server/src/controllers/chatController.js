import { z } from 'zod';
import { ChatSession } from '../models/ChatSession.js';
import { Document } from '../models/Document.js';
import { ApiError } from '../utils/ApiError.js';
import { findOwned } from '../utils/findOwned.js';
import { embedQuery, streamChat } from '../services/gemini.js';
import { findRelevantChunks } from '../services/retrieval.js';
import { CHAT_SYSTEM_PROMPT, buildRagMessage } from '../services/studyAI.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('chat');

export const createChatSchema = z.object({
  documentIds: z.array(z.string()).min(1, 'Pick at least one document').max(10),
});

export const messageSchema = z.object({
  content: z.string().trim().min(1, 'Message is empty').max(4000),
});

const HISTORY_LENGTH = 6; // previous messages sent to the model for follow-up questions
const TOP_K = 5; // chunks retrieved per question

export async function listChats(req, res) {
  const chats = await ChatSession.find({ user: req.user._id })
    .select('title documents createdAt updatedAt')
    .populate('documents', 'title')
    .sort({ updatedAt: -1 });
  res.json({ chats });
}

export async function createChat(req, res) {
  const documentIds = [...new Set(req.body.documentIds)];
  const readyCount = await Document.countDocuments({
    _id: { $in: documentIds },
    user: req.user._id,
    status: 'ready',
  });
  if (readyCount !== documentIds.length) {
    throw ApiError.badRequest('Some documents are missing or still processing');
  }

  const chat = await ChatSession.create({ user: req.user._id, documents: documentIds });
  await chat.populate('documents', 'title');
  res.status(201).json({ chat });
}

export async function getChat(req, res) {
  const chat = await findOwned(ChatSession, req.params.id, req.user._id, 'Chat');
  await chat.populate('documents', 'title');
  res.json({ chat });
}

export async function deleteChat(req, res) {
  const chat = await findOwned(ChatSession, req.params.id, req.user._id, 'Chat');
  await chat.deleteOne();
  res.json({ message: 'Chat deleted' });
}

/**
 * The RAG pipeline, answered as a stream (Server-Sent Events):
 *   1. embed the question
 *   2. retrieve the most similar chunks from the chat's documents
 *   3. send question + chunks + recent history to Gemini
 *   4. stream the answer token-by-token to the browser
 *   5. save both messages (with sources) to MongoDB
 */
export async function sendMessage(req, res) {
  const chat = await findOwned(ChatSession, req.params.id, req.user._id, 'Chat');
  if (chat.documents.length === 0) {
    throw ApiError.badRequest('The documents in this chat were deleted. Start a new chat.');
  }

  const question = req.body.content;
  log.info(`Chat ${chat._id}: new question (${question.length} chars) over ${chat.documents.length} document(s)`);

  // Steps 1-2 happen before the stream opens, so failures here
  // still return a normal JSON error response.
  const docs = await Document.find({ _id: { $in: chat.documents }, user: req.user._id }).select('title');
  const titleById = new Map(docs.map((d) => [d.id, d.title]));

  const queryEmbedding = await embedQuery(question);
  const chunks = (
    await findRelevantChunks({
      userId: req.user._id,
      documentIds: chat.documents,
      queryEmbedding,
      k: TOP_K,
    })
  ).map((c) => ({ ...c, documentTitle: titleById.get(String(c.document)) ?? 'Document' }));

  log.info(
    `Chat ${chat._id}: retrieved ${chunks.length} chunk(s)` +
      (chunks.length ? `, top score ${chunks[0].score.toFixed(3)}` : ' - no matching text found in the documents')
  );

  const sources = chunks.map((c) => ({
    document: c.document,
    documentTitle: c.documentTitle,
    chunkIndex: c.index,
    snippet: c.text.slice(0, 400),
    score: Math.round(c.score * 1000) / 1000,
  }));

  const history = chat.messages.slice(-HISTORY_LENGTH).map(({ role, content }) => ({ role, content }));

  // ---- Open the SSE stream ----
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // disable proxy buffering (nginx, Render)
  });
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  // Stop calling Gemini if the user closes the tab or presses "Stop".
  let clientGone = false;
  res.on('close', () => {
    if (!res.writableEnded) clientGone = true;
  });

  send({ type: 'sources', sources });

  let answer = '';
  try {
    for await (const text of streamChat({
      systemInstruction: CHAT_SYSTEM_PROMPT,
      history,
      message: buildRagMessage(question, chunks),
    })) {
      if (clientGone) break;
      answer += text;
      send({ type: 'token', text });
    }
  } catch (err) {
    log.error(`Chat ${chat._id}: stream failed:`, err.message);
    if (!clientGone) send({ type: 'error', message: err.message });
  }
  if (clientGone) log.warn(`Chat ${chat._id}: client disconnected before the answer finished`);
  if (!answer) log.warn(`Chat ${chat._id}: no answer was produced, nothing saved`);

  if (answer) {
    chat.messages.push(
      { role: 'user', content: question },
      { role: 'assistant', content: answer, sources }
    );
    if (chat.title === 'New chat') {
      chat.title = question.length > 60 ? `${question.slice(0, 57)}...` : question;
    }
    await chat.save();
  }

  if (!clientGone) {
    send({ type: 'done', title: chat.title });
    res.end();
  }
}
