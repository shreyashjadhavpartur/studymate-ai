import { useEffect, useState } from 'react';

// Like useState, but the value is kept in sessionStorage so it survives
// switching pages in the sidebar and refreshing the browser tab.
// Pass key = null to disable persistence (e.g. while an id is still unknown).

export function readStored(key, fallback) {
  if (!key) return fallback;
  try {
    const raw = sessionStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeStored(key, value) {
  if (!key) return;
  try {
    if (value === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still works, it just won't remember.
  }
}

export function usePersistentState(key, initial) {
  const resolveInitial = () => (typeof initial === 'function' ? initial() : initial);
  const [state, setState] = useState(() => ({ key, value: readStored(key, resolveInitial()) }));

  // Key changed (e.g. you opened another chat): load that key's saved value.
  let current = state;
  if (state.key !== key) {
    current = { key, value: readStored(key, resolveInitial()) };
    setState(current);
  }

  useEffect(() => {
    writeStored(current.key, current.value);
  }, [current.key, current.value]);

  const setValue = (next) =>
    setState((s) => ({ key: s.key, value: typeof next === 'function' ? next(s.value) : next }));

  return [current.value, setValue];
}
