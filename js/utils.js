/**
 * utils.js
 * Shared utility helpers for date formatting, safe HTML escaping,
 * streak calculations, daily motivational messages, and ID generation.
 */

const MOTIVATIONAL_MESSAGES = [
  'Small, consistent 25-minute blocks beat last-minute cramming every time.',
  'Focus on your hardest subject while your mental energy is highest.',
  'Progress compounds quietly—finish one planned session and build momentum.',
  'Clarity reduces stress: break every big exam down into one topic today.',
  'Protect your breaks as carefully as your study blocks so concepts stick.',
  'Reviewing weak topics early turns exam week into calm revision.',
  'One finished assignment today buys peace of mind for the rest of the week.'
];

export const SUBJECT_COLORS = [
  { name: 'Violet', hex: '#7655E8' },
  { name: 'Cobalt', hex: '#2F80ED' },
  { name: 'Teal', hex: '#0EA5A4' },
  { name: 'Emerald', hex: '#22A06B' },
  { name: 'Amber', hex: '#D9822B' },
  { name: 'Rose', hex: '#E45B67' },
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Slate', hex: '#475569' }
];

/**
 * Escapes HTML special characters to prevent unsafe HTML injection.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a simple unique ID with a readable prefix.
 * @param {string} prefix
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Validates a hex color string and falls back to primary purple if invalid.
 * @param {string} hex
 * @returns {string}
 */
export function validateHexColor(hex) {
  return typeof hex === 'string' && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#7655E8';
}

/**
 * Converts a Date object into a local YYYY-MM-DD string.
 * @param {Date} date
 * @returns {string}
 */
export function toLocalISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns today's local date in YYYY-MM-DD format.
 * @returns {string}
 */
export function getTodayISO() {
  return toLocalISODate(new Date());
}

/**
 * Parses a YYYY-MM-DD string safely into a local Date at noon (avoids DST shifts).
 * @param {string} iso
 * @returns {Date | null}
 */
export function parseISODate(iso) {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

/**
 * Adds a number of days to a YYYY-MM-DD date string.
 * @param {string} baseISO
 * @param {number} offsetDays
 * @returns {string}
 */
export function addDaysISO(baseISO, offsetDays) {
  const date = parseISODate(baseISO) || new Date();
  date.setDate(date.getDate() + offsetDays);
  return toLocalISODate(date);
}

/**
 * Returns integer days from fromISO to toISO (positive if toISO is in the future).
 * @param {string} fromISO
 * @param {string} toISO
 * @returns {number}
 */
export function daysBetween(fromISO, toISO) {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  if (!a || !b) return 0;
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

/**
 * Formats a full human-readable date for the top bar.
 * @param {Date} [date=new Date()]
 * @returns {string}
 */
export function formatFullDate(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });
}

/**
 * Formats a YYYY-MM-DD string into a friendly relative or short date.
 * @param {string} iso
 * @returns {string}
 */
export function formatRelativeDate(iso) {
  const date = parseISODate(iso);
  if (!date) return 'No date';
  const diff = daysBetween(getTodayISO(), iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Formats a YYYY-MM-DD string into short weekday + date (e.g. "Mon, Dec 7").
 * @param {string} iso
 * @returns {string}
 */
export function formatDayHeader(iso) {
  const date = parseISODate(iso);
  if (!date) return iso;
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Formats a YYYY-MM-DD string into a 3-letter weekday (e.g. "Mon").
 * @param {string} iso
 * @returns {string}
 */
export function formatWeekdayShort(iso) {
  const date = parseISODate(iso);
  if (!date) return '';
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

/**
 * Formats minutes into a compact duration like "1h 25m" or "45m".
 * @param {number} totalMins
 * @returns {string}
 */
export function formatMinutes(totalMins) {
  const mins = Math.max(0, Math.round(Number(totalMins) || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Formats minutes as decimal hours (e.g. 90 -> "1.5h").
 * @param {number} totalMins
 * @returns {string}
 */
export function formatDecimalHours(totalMins) {
  const mins = Math.max(0, Number(totalMins) || 0);
  const hours = mins / 60;
  return `${hours.toFixed(1).replace(/\.0$/, '')}h`;
}

/**
 * Formats seconds into MM:SS for the Pomodoro countdown display.
 * @param {number} totalSeconds
 * @returns {string}
 */
export function formatCountdown(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Converts minutes-from-midnight into a clean 12-hour clock label like "09:00 AM".
 * @param {number} minsFromMidnight
 * @returns {string}
 */
export function formatClockMinutes(minsFromMidnight) {
  const normalized = ((minsFromMidnight % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const m = normalized % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * Returns the daily motivational message deterministically based on today's date.
 * @param {string} [todayISO=getTodayISO()]
 * @returns {string}
 */
export function getDailyMotivation(todayISO = getTodayISO()) {
  const d = parseISODate(todayISO) || new Date();
  const dayIndex = Math.floor(d.getTime() / (24 * 60 * 60 * 1000));
  return MOTIVATIONAL_MESSAGES[Math.abs(dayIndex) % MOTIVATIONAL_MESSAGES.length];
}

/**
 * Returns an array of the last N days ending today (oldest first).
 * @param {number} [count=7]
 * @returns {Array<{ iso: string, weekday: string, shortDate: string }>}
 */
export function getLastNDays(count = 7) {
  const today = getTodayISO();
  const days = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const iso = addDaysISO(today, -i);
    const parsed = parseISODate(iso);
    days.push({
      iso,
      weekday: formatWeekdayShort(iso),
      shortDate: parsed
        ? parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        : iso
    });
  }
  return days;
}

/**
 * Computes the active consecutive-day study streak from actual stored studyLogs.
 * Counts backwards from today (or yesterday if the user hasn't studied yet today).
 * @param {Record<string, number>} studyLogs
 * @returns {number}
 */
export function calculateStudyStreak(studyLogs) {
  if (!studyLogs || typeof studyLogs !== 'object') return 0;
  const today = getTodayISO();
  let cursor = today;

  // If today has 0 logged minutes so far, check if yesterday keeps the streak alive
  if ((Number(studyLogs[today]) || 0) <= 0) {
    cursor = addDaysISO(today, -1);
    if ((Number(studyLogs[cursor]) || 0) <= 0) {
      return 0;
    }
  }

  let streak = 0;
  while ((Number(studyLogs[cursor]) || 0) > 0 && streak < 365) {
    streak += 1;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

/**
 * Extracts up to 2 uppercase initials from a student's display name.
 * @param {string} name
 * @returns {string}
 */
export function getInitials(name) {
  const cleaned = String(name || 'Student').trim();
  if (!cleaned) return 'ST';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
