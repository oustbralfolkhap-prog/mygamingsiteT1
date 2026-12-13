// Resolves a report period into a [start, end) UTC instant range anchored to
// the business's fixed admin timezone (Asia/Karachi / Pakistan Standard
// Time -- see admin/src/utils/timezone.js's ADMIN_TIMEZONE, used for every
// admin-facing date/time display). Karachi has been a fixed UTC+5 offset
// with no DST for its entire modern history, so plain arithmetic is exact
// here -- no date/timezone library needed.
const KARACHI_OFFSET_MS = 5 * 60 * 60 * 1000;

// The UTC instant of local midnight, in Karachi, for whichever Karachi
// calendar day `date` falls on.
function karachiDayStart(date) {
  const shifted = new Date(date.getTime() + KARACHI_OFFSET_MS);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - KARACHI_OFFSET_MS);
}

function addDays(date, days) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

// Monday-start week containing `date` (Karachi-local calendar).
function karachiWeekStart(date) {
  const dayStart = karachiDayStart(date);
  // getUTCDay() on a Karachi-local-midnight UTC instant still reflects the
  // right weekday since we only shifted the clock, not the calendar date.
  const shiftedForWeekday = new Date(dayStart.getTime() + KARACHI_OFFSET_MS);
  const weekday = shiftedForWeekday.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = (weekday + 6) % 7;
  return addDays(dayStart, -daysSinceMonday);
}

function karachiMonthStart(date) {
  const dayStart = karachiDayStart(date);
  const shifted = new Date(dayStart.getTime() + KARACHI_OFFSET_MS);
  const monthStartShifted = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1));
  return new Date(monthStartShifted.getTime() - KARACHI_OFFSET_MS);
}

// Parses a plain 'YYYY-MM-DD' (as sent by a native <input type="date">) as
// that calendar day in Karachi local time -- NOT `new Date('YYYY-MM-DD')`,
// which parses as UTC midnight and would silently shift by 5 hours.
function parseKarachiDateOnly(str) {
  const match = typeof str === 'string' && str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const utcMidnight = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Date(utcMidnight.getTime() - KARACHI_OFFSET_MS);
}

const PERIODS = ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'last_month', 'custom'];

function resolvePeriod(period, fromStr, toStr) {
  const now = new Date();

  if (!PERIODS.includes(period)) {
    throw new Error(`Unknown period "${period}". Expected one of: ${PERIODS.join(', ')}`);
  }

  if (period === 'today') {
    const start = karachiDayStart(now);
    return { start, end: addDays(start, 1), label: 'Today' };
  }
  if (period === 'yesterday') {
    const start = addDays(karachiDayStart(now), -1);
    return { start, end: addDays(start, 1), label: 'Yesterday' };
  }
  if (period === 'this_week') {
    const start = karachiWeekStart(now);
    return { start, end: addDays(start, 7), label: 'This Week' };
  }
  if (period === 'last_week') {
    const start = addDays(karachiWeekStart(now), -7);
    return { start, end: addDays(start, 7), label: 'Last Week' };
  }
  if (period === 'this_month') {
    const start = karachiMonthStart(now);
    const shifted = new Date(start.getTime() + KARACHI_OFFSET_MS);
    const nextMonthShifted = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, 1));
    return { start, end: new Date(nextMonthShifted.getTime() - KARACHI_OFFSET_MS), label: 'This Month' };
  }
  if (period === 'last_month') {
    const thisMonthStart = karachiMonthStart(now);
    const shifted = new Date(thisMonthStart.getTime() + KARACHI_OFFSET_MS);
    const lastMonthStartShifted = new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth() - 1, 1));
    const start = new Date(lastMonthStartShifted.getTime() - KARACHI_OFFSET_MS);
    return { start, end: thisMonthStart, label: 'Last Month' };
  }

  // custom
  const start = parseKarachiDateOnly(fromStr);
  const toDay = parseKarachiDateOnly(toStr);
  if (!start || !toDay) {
    throw new Error('Custom period requires valid from/to dates (YYYY-MM-DD).');
  }
  const end = addDays(toDay, 1);
  if (end <= start) {
    throw new Error('Custom period "to" date must be on or after "from" date.');
  }
  return { start, end, label: `${fromStr} to ${toStr}` };
}

module.exports = { karachiDayStart, karachiWeekStart, karachiMonthStart, resolvePeriod };
