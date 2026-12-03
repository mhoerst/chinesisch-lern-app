// Spaced-repetition scheduler (SM-2 variant with learning steps, 4 grades like Anki).
// Pure functions, no DOM — unit-tested in tests/srs.test.js.
export const DAY = 86400000, MIN = 60000;
export const GRADE = { AGAIN: 0, HARD: 1, GOOD: 2, EASY: 3 };
export const LEARN_STEPS = [1 * MIN, 10 * MIN];   // new cards: 1 min, 10 min, then graduate
export const RELEARN_STEP = 10 * MIN;
export const MIN_EASE = 1.3, START_EASE = 2.5, MAX_INTERVAL = 365;

export function newCard(id, now = Date.now()) {
  return { id, state: 'new', step: 0, ease: START_EASE, interval: 0, reps: 0, lapses: 0, due: now };
}

export function review(card, grade, now = Date.now()) {
  const c = { ...card };
  c.reps += 1;
  if (c.state === 'new' || c.state === 'learn') {
    c.state = 'learn';
    if (grade === GRADE.AGAIN) { c.step = 0; c.due = now + LEARN_STEPS[0]; }
    else if (grade === GRADE.HARD) { c.due = now + Math.round(LEARN_STEPS[c.step] * 1.5); }
    else if (grade === GRADE.GOOD) {
      c.step += 1;
      if (c.step >= LEARN_STEPS.length) graduate(c, 1, now); else c.due = now + LEARN_STEPS[c.step];
    } else graduate(c, 4, now);                                 // EASY: skip steps
  } else if (c.state === 'relearn') {
    if (grade === GRADE.AGAIN) c.due = now + RELEARN_STEP;
    else if (grade === GRADE.HARD) c.due = now + Math.round(RELEARN_STEP * 1.5);
    else graduate(c, Math.max(1, c.interval), now);             // interval was already reduced on lapse
  } else {                                                      // review
    if (grade === GRADE.AGAIN) {
      c.lapses += 1; c.ease = Math.max(MIN_EASE, c.ease - 0.2);
      c.interval = Math.max(1, Math.round(c.interval * 0.5));
      c.state = 'relearn'; c.step = 0; c.due = now + RELEARN_STEP;
    } else {
      let iv;
      if (grade === GRADE.HARD) { c.ease = Math.max(MIN_EASE, c.ease - 0.15); iv = c.interval * 1.2; }
      else if (grade === GRADE.GOOD) { iv = c.interval * c.ease; }
      else { c.ease = c.ease + 0.15; iv = c.interval * c.ease * 1.3; }
      const min = grade === GRADE.HARD ? c.interval + 1 : c.interval + 1;  // always progress at least one day
      c.interval = Math.min(MAX_INTERVAL, Math.max(min, Math.round(iv)));
      c.due = now + c.interval * DAY;
    }
  }
  return c;
}

function graduate(c, interval, now) {
  c.state = 'review'; c.step = 0; c.interval = interval; c.due = now + interval * DAY;
}

export function endOfDay(now) { const d = new Date(now); d.setHours(23, 59, 59, 999); return d.getTime(); }

// Learning cards are due at their exact time; review cards are due any time on their due day.
export function isDue(card, now = Date.now()) {
  if (card.state === 'new') return false;
  if (card.state === 'review') return card.due <= endOfDay(now);
  return card.due <= now;
}

export function isLearned(card) { return !!card && card.state === 'review'; }

export function fmtInterval(ms) {
  const m = ms / MIN;
  if (m < 1) return '<1 Min';
  if (m < 60) return Math.round(m) + ' Min';
  if (m < 60 * 24) return Math.round(m / 60) + ' Std';
  const d = ms / DAY;
  if (d < 30) return Math.round(d) + ' T';
  if (d < 365) return Math.round(d / 30) + ' Mon';
  return '1 J';
}

export function dayKey(t = Date.now()) {
  const d = new Date(t); const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// Consecutive days with at least one review, counting back from today (or yesterday if today is still empty).
export function streak(log, now = Date.now()) {
  let n = 0, t = now;
  if (!(log[dayKey(t)] && log[dayKey(t)].n > 0)) t -= DAY;
  while (log[dayKey(t)] && log[dayKey(t)].n > 0) { n++; t -= DAY; }
  return n;
}
