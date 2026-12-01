import axios from 'axios';

// All requests go to /api. In development Vite proxies them to Express;
// in production Express serves this app, so it's the same origin.
export const api = axios.create({
  baseURL: '/api',
  withCredentials: true, // send the httpOnly auth cookie
});

// Pulls a readable message out of any error the API (or network) returns.
export function errorMessage(err) {
  return err?.response?.data?.message || err?.message || 'Something went wrong';
}

/**
 * Sends a chat message and reads the answer as a stream of Server-Sent Events.
 * axios can't stream response bodies in the browser, so this uses fetch.
 */
export async function streamChatMessage(chatId, content, { onSources, onToken, onDone, signal }) {
  const res = await fetch(`/api/chats/${chatId}/messages`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
    signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    // Events are separated by a blank line; keep any incomplete tail.
    const events = buffer.split('\n\n');
    buffer = events.pop();

    for (const raw of events) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const event = JSON.parse(line.slice(5));

      if (event.type === 'sources') onSources?.(event.sources);
      else if (event.type === 'token') onToken?.(event.text);
      else if (event.type === 'done') onDone?.(event);
      else if (event.type === 'error') throw new Error(event.message);
    }
  }
}
