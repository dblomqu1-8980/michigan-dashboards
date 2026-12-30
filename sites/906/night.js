// From tools/aurora-alerts/worker.js via tools/sync-sites.cjs
const NIGHT_WINDOW         = {startHour: 18, endHour: 6};  // 6 PM - 6 AM ET
const DARK_WINDOW          = {startHour: 22, endHour: 2};  // 10 PM - 2 AM ET

// ── which night is "tonight" ──
// This has to be computed from Eastern wall-clock, never from the UTC date.
// The 9 PM Eastern cron fires at 01:00 UTC, by which point the UTC calendar
// day has already rolled over — so anything anchored to the UTC date lands on
// tomorrow evening and the alert goes out a day early. Intl handles the
// EDT/EST switch, so the crons never need to move for daylight saving.
const ZONE = 'America/Detroit';

function easternParts(date) {
  const p = {};
  for (const {type, value} of new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date)) p[type] = value;
  // hourCycle h24 renders midnight as "24"; h23 renders it as "00".
  return {year: +p.year, month: +p.month, day: +p.day,
          hour: +p.hour % 24, minute: +p.minute, second: +p.second};
}

// The UTC instant at which Eastern wall-clock reads y-m-d h:00. Month and day
// may overflow (day + 1 past the end of a month is fine) — Date.UTC normalises.
function easternToUTC(y, m, d, h) {
  const target = Date.UTC(y, m - 1, d, h);
  // The offset depends on the instant we are solving for, so apply it twice:
  // the first pass lands within an hour, the second lands exactly, including
  // on the two nights a year when the offset changes mid-window.
  let t = target;
  for (let i = 0; i < 2; i++) {
    const p = easternParts(new Date(t));
    const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    t = target - (wall - t);
  }
  return new Date(t);
}

// The night currently in progress. Before 6 AM Eastern we are still inside the
// night that began yesterday evening — the same guard aurora.html applies, so
// the email and the page can never name different nights.
function tonightET(now = new Date()) {
  const p = easternParts(now);
  let {year, month, day} = p;
  if (p.hour < NIGHT_WINDOW.endHour) {
    const prev = new Date(Date.UTC(year, month - 1, day - 1));
    year = prev.getUTCFullYear(); month = prev.getUTCMonth() + 1; day = prev.getUTCDate();
  }
  const span = w => ({
    start: easternToUTC(year, month, day, w.startHour),
    end:   easternToUTC(year, month, day + 1, w.endHour),
  });
  return {evening: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
          kp: span(NIGHT_WINDOW), dark: span(DARK_WINDOW)};
}

if(typeof module!=='undefined') module.exports={tonightET,easternParts};
