import fs from 'node:fs';
import path from 'node:path';

// Errors go to the console and to data/errors.log as JSON lines.
// The status page shows the latest lines.
const dir = path.dirname(path.resolve(process.env.DATA_FILE || 'data/vynqo.db'));
const file = path.join(dir, 'errors.log');

export function logError(scope, err) {
  const message = err instanceof Error ? err.message : String(err);
  const line = JSON.stringify({ at: new Date().toISOString(), scope, message });
  console.error(`[${scope}] ${message}`);
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(file, `${line}\n`);
  } catch {
    // Logging must never stop the app.
  }
}

export function recentErrors(limit = 5) {
  try {
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).slice(-limit);
    return lines
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return { at: '', scope: 'log', message: line };
        }
      })
      .reverse();
  } catch {
    return [];
  }
}
