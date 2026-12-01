# StudyMate AI

An AI study assistant built on the MERN stack. Upload your lecture notes (PDF, TXT or Markdown) and:

- **Ask questions in a chat**: answers come from *your* notes, stream in word by word, and cite the exact passage they used (Retrieval-Augmented Generation).
- **Generate quizzes**: multiple-choice questions at a chosen difficulty, graded on the server with explanations.
- **Revise with flashcards**: cards you get wrong come back until you know them.
- **Get summaries**: a short revision summary plus the key topics of each document.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router 7, Tailwind CSS 4, react-markdown |
| Backend | Node.js, Express 5, Mongoose 8 |
| Database | MongoDB (local or Atlas), optional Atlas Vector Search |
| AI | Google Gemini via `@google/genai`: Flash model for chat and generation, `gemini-embedding-2` for embeddings |
| Auth & security | JWT in httpOnly cookie, bcrypt, Helmet, rate limiting, Zod validation |
| Other | Server-Sent Events (streaming), Multer (uploads), pdf-parse, Docker, `node:test` |

## Architecture

```mermaid
flowchart LR
  U[React app] -- REST + cookie --> E[Express API]
  U -- SSE stream --> E
  E --> M[(MongoDB)]
  E --> G[Google Gemini]

  subgraph Upload pipeline
    F[PDF] --> T[Extract text] --> C[Split into chunks] --> V[Embed chunks] --> M
  end

  subgraph Answering a question
    Q[Question] --> QE[Embed question] --> S[Find top 5 similar chunks] --> P[Prompt = chunks + question] --> G --> A[Streamed answer with citations]
  end
```

**How a question gets answered (RAG):**

1. The question is converted to an embedding (a 768-number vector that represents its meaning).
2. MongoDB returns the 5 chunks of your notes whose vectors are most similar (cosine similarity).
3. Those chunks are numbered and sent to Gemini with the question and the last few messages.
4. Gemini's answer streams back to the browser over Server-Sent Events, citing chunks as `[1]`, `[2]`.
5. The question, answer and sources are saved to the chat in MongoDB.

## Folder structure

```
studymate-ai/
├── server/
│   ├── src/
│   │   ├── config/        env loading, MongoDB connection
│   │   ├── models/        User, Document, Chunk, ChatSession, Quiz, FlashcardDeck
│   │   ├── middleware/    auth (JWT), validation (Zod), upload (Multer), rate limits, errors
│   │   ├── controllers/   request handlers for each feature
│   │   ├── routes/        URL -> middleware -> controller
│   │   ├── services/      gemini, chunker, text extraction, retrieval, prompts
│   │   ├── utils/         vector math, ApiError, ownership check
│   │   ├── app.js         Express app setup
│   │   └── server.js      entry point
│   └── tests/             unit tests (node:test)
├── client/
│   └── src/
│       ├── api/           axios instance + SSE stream reader
│       ├── context/       AuthContext (logged-in user)
│       ├── components/    layout, markdown, modal, upload, ...
│       ├── hooks/
│       └── pages/         Landing, Auth, Dashboard, Chat, Quizzes, QuizPlay, Flashcards, FlashcardDeck
├── Dockerfile, docker-compose.yml
└── INTERVIEW_GUIDE.md     how to explain this project in interviews
```

## Run it locally

### 1. Prerequisites

- **Node.js 20.12 or newer** (22 LTS recommended): https://nodejs.org
- **MongoDB**, either:
  - MongoDB Atlas free cluster (recommended, nothing to install): https://www.mongodb.com/cloud/atlas/register, or
  - MongoDB Community Server installed locally
- **Gemini API key** (free): https://aistudio.google.com/apikey

### 2. Install

```bash
cd studymate-ai
npm run install:all
```

### 3. Configure

Copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI`, `JWT_SECRET` and `GEMINI_API_KEY`.

On Windows PowerShell: `Copy-Item server/.env.example server/.env`

| Variable | Meaning |
|---|---|
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `GEMINI_API_KEY` | Your Gemini key |
| `GEMINI_CHAT_MODEL` | Default `gemini-flash-latest` (always the newest Flash). Pin e.g. `gemini-3.6-flash` for stable behaviour |
| `GEMINI_EMBEDDING_MODEL` | Default `gemini-embedding-2` |
| `EMBEDDING_DIMENSIONS` | Default `768` |
| `USE_ATLAS_VECTOR_SEARCH` | `true` to use Atlas Vector Search (see below), otherwise `false` |
| `CLIENT_URL` | Frontend URL for CORS, default `http://localhost:5173` |

### 4. Start

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:5000/api/health

Create an account, upload a PDF, wait a few seconds for it to be indexed, then click **Ask**, **Quiz** or **Flashcards**.

### 5. Tests

```bash
npm test
```

## API reference

All routes except register/login need the auth cookie.

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account, sets cookie |
| POST | `/api/auth/login` | Log in, sets cookie |
| POST | `/api/auth/logout` | Clear cookie |
| GET | `/api/auth/me` | Current user |
| GET | `/api/documents` | List my documents |
| POST | `/api/documents` | Upload a file (`multipart/form-data`, field `file`); processed in the background |
| GET | `/api/documents/:id` | One document (used to check status) |
| DELETE | `/api/documents/:id` | Delete document and everything generated from it |
| POST | `/api/documents/:id/summary` | Generate summary + key topics |
| GET | `/api/chats` | List chats |
| POST | `/api/chats` | New chat `{ documentIds: [] }` |
| GET | `/api/chats/:id` | Chat with messages |
| DELETE | `/api/chats/:id` | Delete chat |
| POST | `/api/chats/:id/messages` | Ask `{ content }`; response is an SSE stream of `sources`, `token`, `done` / `error` events |
| GET | `/api/quizzes` | List quizzes with best scores |
| POST | `/api/quizzes` | Generate `{ documentId, numQuestions, difficulty }` |
| GET | `/api/quizzes/:id` | Quiz without answers |
| POST | `/api/quizzes/:id/attempts` | Submit `{ answers: [0-3 or -1] }`, returns graded results |
| DELETE | `/api/quizzes/:id` | Delete quiz |
| GET | `/api/flashcards` | List decks |
| POST | `/api/flashcards` | Generate `{ documentId, count }` |
| GET | `/api/flashcards/:id` | Deck with cards |
| DELETE | `/api/flashcards/:id` | Delete deck |
| GET | `/api/stats` | Dashboard numbers |

## Optional: MongoDB Atlas Vector Search

By default similarity is computed in Node, which is simple and works with any MongoDB. To let the database do it (scales to millions of chunks):

1. In Atlas, open your cluster → **Atlas Search** → **Create Search Index** → **Atlas Vector Search (JSON editor)**.
2. Database `studymate`, collection `chunks`, index name `vector_index`, definition:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
    { "type": "filter", "path": "user" },
    { "type": "filter", "path": "document" }
  ]
}
```

3. Set `USE_ATLAS_VECTOR_SEARCH=true` in `server/.env` and restart.

## Deploy (free) on Render

One web service serves both the API and the React build.

1. Push the project to GitHub.
2. On https://render.com create a **Web Service** from the repo.
3. Build command: `npm run build` — Start command: `npm start`
4. Environment variables: `NODE_ENV=production`, `MONGODB_URI` (Atlas), `JWT_SECRET`, `GEMINI_API_KEY`, `CLIENT_URL=https://<your-app>.onrender.com`

Or with Docker: `GEMINI_API_KEY=your-key docker compose up --build`, then open http://localhost:5000.

## Ideas for extending it

- OCR for scanned PDFs (Gemini can read PDF pages as images)
- Spaced-repetition scheduling (SM-2) for flashcards
- Hybrid search: combine vector search with MongoDB full-text search
- Share a deck or quiz with classmates through a public link
