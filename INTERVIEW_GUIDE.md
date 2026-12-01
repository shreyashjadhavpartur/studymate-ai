# StudyMate AI: interview guide

Read this together with the code. Every answer below points to the file where it happens, so you can open it and explain from real code.

## Resume entry

**StudyMate AI: AI study assistant with RAG** | React, Node.js, Express, MongoDB, Google Gemini, Tailwind CSS
- Built a full-stack MERN app where students upload lecture notes and chat with them; answers are grounded in the notes using Retrieval-Augmented Generation and cite the exact source passage.
- Designed an ingestion pipeline (PDF text extraction → overlapping chunking → Gemini embeddings → MongoDB) that runs asynchronously, with semantic search via cosine similarity and optional MongoDB Atlas Vector Search.
- Streamed LLM responses token-by-token with Server-Sent Events; generated quizzes and flashcards with Gemini structured JSON output, graded server-side so answers never reach the client early.
- Secured the API with JWT in httpOnly cookies, bcrypt, Zod validation, Helmet and per-user rate limiting; shipped with Docker and unit tests using `node:test`.

(Add a "Live demo" and "GitHub" link once deployed.)

## 60-second pitch

"During exam prep I kept scrolling through 100-page PDFs to find one definition, and general chatbots would answer confidently but not from what our professor actually taught. So I built StudyMate: you upload your notes, and it answers questions *only* from them, with citations you can click to see the exact passage. It also turns a chapter into a quiz or flashcards.

Technically it's MERN with Gemini. When you upload a PDF, I extract the text, split it into overlapping chunks, convert each chunk into an embedding vector and store it in MongoDB. When you ask something, I embed the question, find the five most similar chunks with cosine similarity, and send those to Gemini as context. The answer is streamed to React over Server-Sent Events so it types out live."

## Walk through the main flows

### Upload → indexed (`documentController.uploadDocument`, `services/documentProcessor.js`)
1. Multer keeps the file in memory (max 10 MB, PDF/TXT/MD only).
2. A `Document` is saved with `status: "processing"` and the API responds **202 Accepted** immediately.
3. In the background: `pdf-parse` extracts text → `chunkText` splits it into ~1000-character chunks with 150 characters of overlap → `embedTexts` calls Gemini in batches of 50 → chunks are saved with `insertMany`.
4. Status becomes `ready` (or `failed` with a readable error). The dashboard polls every 3 s while anything is processing.

### Asking a question (`chatController.sendMessage`)
1. Verify the chat belongs to the user.
2. Embed the question (`embedQuery`), retrieve top-5 chunks (`services/retrieval.js`).
3. Open an SSE stream, send `sources` first, then forward each `token` from `generateContentStream`, then `done`.
4. Save both messages and the sources to MongoDB.
5. On the client, `streamChatMessage` (in `api/client.js`) reads the stream with `fetch` + `ReadableStream`, splits events on blank lines, and appends tokens to the last message.

### Quiz (`quizController.js`, `services/studyAI.js`)
- Gemini is called with `responseMimeType: "application/json"` and a `responseSchema`, so the output is guaranteed-shape JSON, not free text.
- The result is validated again (exactly 4 options, index 0–3) because AI output should never be trusted blindly.
- `GET /quizzes/:id` strips `correctIndex` and `explanation`. Grading happens in `submitAttempt`, so nobody can read answers from the Network tab.

### Login (`authController.js`, `middleware/auth.js`)
- Passwords hashed with bcrypt (cost 12) in a Mongoose `pre('save')` hook; the hash has `select: false`.
- On login, a JWT (`sub` = user id, 7-day expiry) is set as an **httpOnly, SameSite=Lax** cookie (Secure in production).
- `protect` middleware verifies the token and loads `req.user`. Every query also filters by `user` (`utils/findOwned.js`), so guessing another document's id returns 404.

## Likely questions and answers

**What is RAG and why not just send the whole PDF to the model?**
Retrieval-Augmented Generation means retrieving relevant text first and giving only that to the model. Sending everything costs more tokens, is slower, hits context limits with many documents, and the model may answer from general knowledge instead of the notes. Retrieval also lets me show *which* passage the answer came from.

**What is an embedding?**
A list of numbers (768 here) that represents the meaning of a text. Texts with similar meaning have vectors pointing in similar directions, so "quantum too large" and "big time slice" end up close even with different words.

**How do you measure similarity?**
Cosine similarity: dot product divided by the product of magnitudes — the cosine of the angle between two vectors. 1 = same meaning, 0 = unrelated. See `utils/vector.js` and its tests.

**Why chunk with overlap?**
Small chunks give precise vectors (one topic each). Overlap ensures a sentence cut at a boundary still appears whole in the next chunk. I break at paragraph/sentence boundaries when possible (`services/chunker.js`).

**How would this scale to many users and millions of chunks?**
The in-memory search loads all chunks of the selected documents — fine for a student's notes (hundreds of chunks). For scale, flip `USE_ATLAS_VECTOR_SEARCH=true`: Atlas builds an approximate-nearest-neighbour (HNSW) index and runs `$vectorSearch` with a filter on `user` and `document`. Next steps would be a job queue (BullMQ + Redis) for ingestion instead of fire-and-forget, and caching repeated question embeddings.

**Why Server-Sent Events and not WebSockets?**
The data flows one way (server → client) for one request. SSE works over plain HTTP, passes through proxies, needs no extra library, and the request still carries the auth cookie. WebSockets fit two-way, long-lived communication like multiplayer chat.

**Why not `EventSource` on the frontend?**
`EventSource` only supports GET with no body. I need POST with the question in the body, so I use `fetch` and read `response.body` as a stream.

**What if the user closes the tab mid-answer?**
`res.on('close')` sets a flag; the loop stops pulling tokens from Gemini so we don't waste quota. The partial answer is saved. The Stop button uses `AbortController` on the client.

**Why httpOnly cookies instead of localStorage for the JWT?**
JavaScript cannot read httpOnly cookies, so an XSS bug cannot steal the token. SameSite=Lax blocks the cookie on cross-site POSTs, which mitigates CSRF. Trade-off: the frontend and API should be on the same site — solved with the Vite proxy in development and Express serving the React build in production.

**How do you handle errors?**
Express 5 forwards errors thrown in async handlers to the error middleware automatically. Controllers throw `ApiError(status, message)`; `errorHandler.js` maps Mongoose errors (CastError, duplicate key, validation), Multer errors and Gemini errors to clean JSON and hides internal messages in production.

**How do you handle Gemini rate limits?**
`withRetry` in `services/gemini.js` retries 429/503 with exponential backoff (1 s, 2 s, 4 s). An `express-rate-limit` limiter caps each user at 15 AI requests per minute.

**What does Zod do here?**
Validates and normalises request bodies (trim, lowercase email, coerce numbers, defaults) before the controller runs, so controllers can trust `req.body`.

**What's the MongoDB aggregation in `statsController`?**
`$match` my quizzes → `$unwind` the attempts array (one document per attempt) → `$group` to count attempts and average `score / total`.

**Why is the AI chat model `gemini-flash-latest`?**
It's an alias for the newest Flash model, so the project doesn't break when Google retires old versions. In production you'd pin a version for predictable behaviour; it's one environment variable.

**What would you improve next?**
OCR for scanned PDFs, a proper job queue for ingestion, hybrid keyword + vector search, spaced-repetition scheduling for flashcards, and end-to-end tests with Playwright.

**What was the hardest bug?**
Pick one you actually hit while running it. Good candidates: Node's `req.on('close')` firing as soon as the request body is read (that's why the code listens on `res`), SSE events arriving split across network chunks (the client keeps an incomplete tail in a buffer), or `pdf-parse` needing a `Uint8Array` instead of a Node `Buffer`.

## Things to practise before the interview
1. Run it locally, upload a real lecture PDF, and record a 1–2 minute demo video for your resume link.
2. Open DevTools → Network while asking a question and look at the `messages` request: you'll see the SSE events arriving.
3. Be able to draw the architecture diagram from the README on a whiteboard.
4. Change one thing yourself (e.g. `TOP_K` or chunk size) and observe the effect — interviewers can tell when you've really worked with the code.
