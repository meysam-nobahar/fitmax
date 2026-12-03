import { runScheduler } from './services/birthdayEngine.js';

let timer = null;
let running = false;

export async function tick() {
  if (running) return null;
  running = true;
  try {
    const result = await runScheduler();
    if (result.delivered.sent || result.delivered.failed || result.generated.created) {
      console.log('[scheduler]', new Date().toISOString(),
        `recovered=${result.recovered} generated=${result.generated.created}`,
        `sent=${result.delivered.sent} failed=${result.delivered.failed}`);
    }
    return result;
  } catch (e) {
    console.error('[scheduler] tick error:', e);
    return null;
  } finally {
    running = false;
  }
}

export function startScheduler(intervalMs = 60_000) {
  if (timer) return;
  tick().catch(() => {});
  timer = setInterval(() => tick().catch(() => {}), intervalMs);
  timer.unref?.();
}

export function stopScheduler() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
