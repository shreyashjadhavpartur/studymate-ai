// Tiny console logger with timestamps, levels and colours so problems are
// easy to spot in the server terminal. Set LOG_LEVEL=debug for extra detail.
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const COLORS = { debug: '\x1b[90m', info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m' };
const RESET = '\x1b[0m';
const minLevel = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function format(value) {
  if (value instanceof Error) {
    const extra = value.status ? ` (status ${value.status})` : '';
    return `${value.name}: ${value.message}${extra}\n${value.stack?.split('\n').slice(1, 6).join('\n') ?? ''}`;
  }
  if (typeof value === 'object' && value !== null) {
    try { return JSON.stringify(value); } catch { return String(value); }
  }
  return String(value);
}

function write(level, scope, args) {
  if (LEVELS[level] < minLevel) return;
  const time = new Date().toISOString().slice(11, 23);
  const line = `${COLORS[level]}${time} ${level.toUpperCase().padEnd(5)}${RESET} [${scope}] ${args.map(format).join(' ')}`;
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
}

/** createLogger('gemini').info('message', { any: 'data' }) */
export function createLogger(scope) {
  return {
    debug: (...a) => write('debug', scope, a),
    info: (...a) => write('info', scope, a),
    warn: (...a) => write('warn', scope, a),
    error: (...a) => write('error', scope, a),
  };
}
