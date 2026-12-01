import { Type } from '@google/genai';
import { generateJSON } from './gemini.js';
import { createLogger } from '../utils/logger.js';

const log = createLogger('studyAI');

// All prompts live here so they are easy to find, read and tweak.

export const CHAT_SYSTEM_PROMPT = `You are StudyMate, a friendly study assistant for university students.
Answer using the numbered excerpts from the student's own notes that are given with each question.
Rules:
- Cite the excerpts you used inline like [1] or [2][3].
- If the excerpts don't contain the answer, say so plainly, then you may add a short general explanation clearly marked "From general knowledge:".
- Explain step by step when it helps. Use Markdown: short paragraphs, lists, tables and code blocks where useful.
- Never invent citations.`;

export function buildRagMessage(question, chunks) {
  const context = chunks
    .map((c, i) => `[${i + 1}] (from "${c.documentTitle}")\n${c.text}`)
    .join('\n\n---\n\n');
  return `Excerpts from my notes:\n\n${context}\n\n===\n\nMy question: ${question}`;
}

const STUDY_SYSTEM = 'You create accurate study material strictly from the provided notes. Do not add facts that are not supported by the notes.';

export function generateSummary(text) {
  return generateJSON({
    label: 'summary',
    systemInstruction: STUDY_SYSTEM,
    prompt: `Summarise these notes for exam revision. Write a summary of 150-250 words in Markdown (you may use bullet points) and list 4-8 key topics.\n\nNOTES:\n${text}`,
    schema: {
      type: Type.OBJECT,
      properties: {
        summary: { type: Type.STRING },
        keyTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['summary', 'keyTopics'],
    },
  });
}

export async function generateQuiz(text, { numQuestions, difficulty }) {
  const result = await generateJSON({
    label: 'quiz',
    systemInstruction: STUDY_SYSTEM,
    prompt: `Create a ${difficulty} multiple-choice quiz with exactly ${numQuestions} questions from these notes.
Each question has exactly 4 options and one correct answer. Make wrong options plausible.
Give a one or two sentence explanation for the correct answer. Cover different parts of the notes.

NOTES:
${text}`,
    schema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short quiz title based on the topic' },
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctIndex: { type: Type.INTEGER, description: '0-based index of the correct option' },
              explanation: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
      },
      required: ['title', 'questions'],
    },
  });

  // Never trust AI output blindly: drop malformed questions.
  const received = result.questions?.length ?? 0;
  result.questions = (result.questions || []).filter(
    (q) =>
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < 4
  );
  if (result.questions.length < received) {
    log.warn(`quiz: dropped ${received - result.questions.length} of ${received} malformed question(s)`);
  }
  return result;
}

export async function generateFlashcards(text, { count }) {
  const result = await generateJSON({
    label: 'flashcards',
    systemInstruction: STUDY_SYSTEM,
    prompt: `Create exactly ${count} flashcards from these notes. The front is a short question or term; the back is a concise answer (max 2 sentences). Focus on definitions, formulas, key facts and differences between concepts.

NOTES:
${text}`,
    schema: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        cards: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              front: { type: Type.STRING },
              back: { type: Type.STRING },
            },
            required: ['front', 'back'],
          },
        },
      },
      required: ['title', 'cards'],
    },
  });

  result.cards = (result.cards || []).filter((c) => c.front && c.back);
  return result;
}
