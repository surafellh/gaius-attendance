import { semesterOf, semesterStart } from './ethiopian';
// Attendance rules for Gaius Gerji
// • Every Sunday stores a snapshot of each person's group and (for new comers) active flag,
//   so old percentages never change when someone's status changes later.
// • Headline = TOTAL PRESENT (everyone who came).
// • Rate only where we have a fixed list: leaders + members ("core rate"). Informal members and new comers are counted, not rated.
// • Follow-up lists (calls) cover leaders, members, active informal members and active new comers.
// • New comers: active from their first visit; 4 absences in a row → inactive; 3 of their last 4 Sundays → active again.
// • Promising new comer: ≥50% of Sundays since joining AND at least one 4-in-a-row streak.

export const CATEGORIES = ['Leader', 'Senior Leader', 'Member', 'Active Informal Member', 'Inactive Informal Member', 'New Comer'];
export const CORE = ['Leader', 'Member'];
export const FOLLOWED = ['Leader', 'Member', 'Active Informal Member'];
export const FOLLOW_GROUPS = ['Leader', 'Member', 'Active Informal Member', 'Active New Comer'];
export const SHORT = {
  'Leader': 'Leaders', 'Senior Leader': 'Senior leaders', 'Member': 'Members',
  'Active Informal Member': 'Active informal', 'Inactive Informal Member': 'Inactive informal',
  'New Comer': 'New comers', 'Active New Comer': 'Active new comers', 'Inactive New Comer': 'Inactive new comers',
};
export const ONE = {
  'Leader': 'Leader', 'Senior Leader': 'Senior leader', 'Member': 'Member', 'Active Informal Member': 'Active informal',
  'Inactive Informal Member': 'Inactive informal', 'New Comer': 'New comer',
};
export const AM = {
  'Leader': 'መሪዎች', 'Senior Leader': 'ከፍተኛ መሪዎች', 'Member': 'አባላት', 'Active Informal Member': 'ንቁ መደበኛ ያልሆኑ',
  'Inactive Informal Member': 'ንቁ ያልሆኑ', 'New Comer': 'አዲስ መጪዎች', 'Active New Comer': 'ንቁ አዲስ መጪዎች',
};

/* followed = on the follow-up lists; inRate = part of the core rate */
export const counts = (r) => r && (FOLLOWED.includes(r.category) || (r.category === 'New Comer' && r.active));
export const inRate = (r) => r && CORE.includes(r.category);
export const groupOfRow = (r) => (r.category === 'New Comer' ? (r.active ? 'Active New Comer' : 'Inactive New Comer') : r.category);
export const pct = (v) => (v == null || Number.isNaN(v) ? '–' : `${Math.round(v * 100)}%`);

/* index attendance rows: bySunday[sunday] = rows[], byPerson[id] = { sunday: row } */
export function indexAttendance(rows) {
  const bySunday = {}, byPerson = {};
  for (const r of rows) {
    (bySunday[r.sunday] ||= []).push(r);
    (byPerson[r.person_id] ||= {})[r.sunday] = r;
  }
  const held = Object.keys(bySunday).filter((s) => bySunday[s].some((r) => r.status === 'Present')).sort();
  return { bySunday, byPerson, held, heldSet: new Set(held) };
}

/* new comer state machine: is the person active on Sunday `s` (decided from Sundays before it)? */
export function activeOn(personMarks = {}, held, s, set = null) {
  let state = null, ab = 0, last4 = [];
  // a coordinator switched the person by hand on `set.date`: start from that state and count from there
  if (set?.date && set.date <= s) state = !!set.active;
  for (const d of held) {
    if (d >= s) break;
    if (set?.date && set.date <= s && d < set.date) continue;
    const st = personMarks[d]?.status;
    if (!st) continue;
    if (state === null) { if (st === 'Present') state = true; continue; }
    if (state) { ab = st === 'Absent' ? ab + 1 : 0; if (ab >= 4) { state = false; last4 = []; } }
    else { last4.push(st === 'Present'); if (last4.length > 4) last4.shift(); if (last4.filter(Boolean).length >= 3) { state = true; ab = 0; } }
  }
  if (state === null) return !Object.keys(personMarks).some((d) => d < s); // brand-new = active; never came = not
  return state;
}

/* is person p (any group) counted as active on Sunday s – new comers by the rule above, or the hand switch */
export function ncActiveOn(p, idx, s) {
  if (p?.category !== 'New Comer') return true;
  return activeOn(idx.byPerson[p.id], idx.held, s, p.nc_set_on ? { date: p.nc_set_on, active: p.nc_active !== false } : null);
}

/* active now = the state the person goes into the next Sunday with */
export function ncActiveNow(p, idx, latest) {
  const d = new Date(`${latest}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 1);
  return ncActiveOn(p, idx, d.toISOString().slice(0, 10));
}

/* one Sunday summary: total present (everyone) and the core rate (leaders + members) */
export function weekSummary(rows = []) {
  const byCat = {};
  for (const c of [...CATEGORIES, 'Active New Comer']) byCat[c] = { total: 0, present: 0 };
  let present = 0, counted = 0, countedPresent = 0;
  for (const r of rows) {
    const p = r.status === 'Present';
    if (p) present++;
    if (byCat[r.category]) { byCat[r.category].total++; if (p) byCat[r.category].present++; }
    if (r.category === 'New Comer' && r.active) { byCat['Active New Comer'].total++; if (p) byCat['Active New Comer'].present++; }
    if (inRate(r)) { counted++; if (p) countedPresent++; }
  }
  const m = byCat['Member'], l = byCat['Leader'];
  return {
    present, counted, countedPresent, rate: counted ? countedPresent / counted : null,
    memberRate: m.total ? m.present / m.total : null, leaderRate: l.total ? l.present / l.total : null, byCat,
    newComers: byCat['New Comer'].present, informal: byCat['Active Informal Member'].present + byCat['Inactive Informal Member'].present,
  };
}

/* per-person follow-up facts as of Sunday `s` */
export function personFacts(p, marks = {}, held, s, semesterStart) {
  const upto = held.filter((d) => d <= s);
  const mine = upto.filter((d) => marks[d]?.status);
  // absent streak ending at s
  let streak = 0;
  for (let i = upto.length - 1; i >= 0; i--) { if (marks[upto[i]]?.status === 'Absent') streak++; else break; }
  // consistent: 4+ present in a row before s
  let run = 0, best = 0, bestBefore = 0;
  for (const d of upto) {
    run = marks[d]?.status === 'Present' ? run + 1 : 0;
    best = Math.max(best, run);
    if (d < s) bestBefore = Math.max(bestBefore, run);
  }
  const sem = upto.filter((d) => !semesterStart || d >= semesterStart);
  const semPresent = sem.filter((d) => marks[d]?.status === 'Present').length;
  const semHeld = sem.filter((d) => marks[d]?.status).length || sem.length;
  const join = p.week_joined || mine[0];
  const since = join ? upto.filter((d) => d >= join) : [];
  const sincePresent = since.filter((d) => marks[d]?.status === 'Present').length;
  const prev = upto[upto.length - 2];
  const firstPresent = upto.find((d) => marks[d]?.status === 'Present');
  // the last 3 months: is the person a regular? (2 Sundays in a row, or 3+ Sundays at any time in that window)
  const from = shift(s, -RECENT_DAYS);
  const win = upto.filter((d) => d > from);
  const came = win.map((d) => marks[d]?.status === 'Present');
  const recentVisits = came.filter(Boolean).length;
  const twoInRow = came.some((c, i) => c && came[i + 1]);
  const all = upto.map((d) => marks[d]?.status === 'Present');
  const everRegular = all.some((c, i) => c && all[i + 1]) || all.filter(Boolean).length >= 3;
  return {
    thisWeek: marks[s]?.status, lastWeek: prev ? marks[prev]?.status : undefined,
    streak, consistent: bestBefore >= 4, bestRun: best,
    semPresent, semRate: sem.length ? semPresent / (semHeld || 1) : null,
    sinceRate: since.length ? sincePresent / since.length : null, sinceCount: since.length, visits: upto.filter((d) => marks[d]?.status === 'Present').length,
    lastSeen: [...upto].reverse().find((d) => marks[d]?.status === 'Present'),
    on: s, firstPresent, recentVisits, regular: twoInRow || recentVisits >= 3, everRegular, recentFrom: from,
    // promising: by attendance alone, active or not – enough Sundays since the first visit, a good rate since then,
    // and not gone right now (missing 4+ in a row puts them on the call list instead)
    promising: promisingOf(p, marks, held, s).ok,
  };
}

/* The call lists – one definition for the Calls page, the dashboard, the menu badge, HQ and the meeting.
   x = { r: that Sunday's row, f: personFacts }. New comers count only when they are regulars in the last 3 months
   (came 2 Sundays in a row, or 3+ Sundays at any time) – one-time comers have their own list. */
export const RECENT_DAYS = 91;
const isNc = (r) => r?.category === 'New Comer';
const followed = (x) => (isNc(x.r) ? x.f.regular : counts(x.r));
const missed4 = (x) => x.f.streak >= 4 && (isNc(x.r) ? x.f.everRegular : x.r?.category === 'Active Informal Member' ? x.f.recentVisits >= 1 : counts(x.r));
// stopped coming before this semester began: last came before its first Sunday (or never came)
const before = (x) => !x.f.lastSeen || x.f.lastSeen < semesterStart(semesterOf(x.f.on));
export const CALL_LISTS = [
  { key: 'dropped', label: 'Came last Sunday, missed this one', accent: 'var(--warn)', test: (x) => x.f.lastWeek === 'Present' && x.f.thisWeek === 'Absent' && followed(x) },
  { key: 'consistent', label: '…of them were coming 4+ weeks in a row', accent: 'var(--absent)', test: (x) => x.f.lastWeek === 'Present' && x.f.thisWeek === 'Absent' && x.f.consistent && followed(x) },
  { key: 'two', label: 'Missed 2 Sundays in a row', accent: 'var(--warn)', test: (x) => x.f.streak === 2 && followed(x) },
  { key: 'three', label: 'Missed 3 Sundays in a row', accent: 'var(--absent)', test: (x) => x.f.streak === 3 && followed(x) },
  // 4+: new comers who were ever regular (2 Sundays in a row or 3+ at any time, no time limit);
  //     informal members only if they came at least once in the last 3 months
  { key: 'four', label: 'Missed 4+ in a row – this semester', accent: 'var(--absent)', test: (x) => missed4(x) && !before(x) },
  { key: 'fourOld', label: 'Missed 4+ in a row – from previous semesters', accent: 'var(--absent)', test: (x) => missed4(x) && before(x) },
  // everyone who ever came only once – a list to keep, the same whichever Sunday is chosen (x is as of the latest Sunday)
  { key: 'once', label: 'Came only once', accent: 'var(--lime-2)', center: true, all: true, test: (x) => isNc(x.r) && x.f.visits === 1 },
];
export const callList = (key) => CALL_LISTS.find((l) => l.key === key);

/* how many came last Sunday and missed Sunday s (the "need a call" number); keep = which rows may count */
export function dropCount(idx, personBy, s, keep = () => true) {
  const prevS = idx.held[idx.held.indexOf(s) - 1];
  const t = callList('dropped').test;
  return (idx.bySunday[s] || []).filter((r) => keep(r) && personBy[r.person_id] && r.status === 'Absent' && idx.byPerson[r.person_id]?.[prevS]?.status === 'Present'
    && t({ r, f: personFacts(personBy[r.person_id], idx.byPerson[r.person_id], idx.held, s) })).length;
}

const DAY = 86400000;
const shift = (d, days) => new Date(Date.parse(d + 'T00:00:00Z') + days * DAY).toISOString().slice(0, 10);
export const SIX_MONTHS = 182;

/* the new comer thresholds – App admin › Calendar, finance & lists › New comers (config.newcomers, in %) */
export const RULES = { promisingRate: 0.6, readyRate: 0.7, readyDays: SIX_MONTHS, readyMonths: 6, minSundays: 4 };
export function setRules(nc = {}) {
  const n = (v, d) => (Number(v) > 0 ? Number(v) : d);
  RULES.promisingRate = n(nc.promisingRate, 60) / 100;
  RULES.readyRate = n(nc.readyRate, 70) / 100;
  RULES.readyMonths = n(nc.readyMonths, 6);
  RULES.readyDays = Math.round(RULES.readyMonths * 30.4);
  RULES.minSundays = n(nc.minSundays, 4);
}

/* Membership readiness for a new comer, as of Sunday s – two views:
   • since joining: Sundays they came ÷ Sundays held since their first visit (weekly follow-up; last semester doesn't matter)
   • review: Sundays they came ÷ every Sunday held in the review period from its first Sunday (a later joiner counts the
     weeks before joining as missed), so people who came at the very end can't outrank those who came all semester.
   Ready = 6 months since the first visit AND at least READY_RATE since joining. Leaders still decide. */
export function readiness(p, marks = {}, held, s, periodStart) {
  const first = p.week_joined || held.find((d) => marks[d]?.status === 'Present');
  const sinceFirst = first ? held.filter((d) => d >= first && d <= s) : [];
  const sincePresent = sinceFirst.filter((d) => marks[d]?.status === 'Present').length;
  const period = periodStart ? held.filter((d) => d >= periodStart && d <= s) : [];
  const periodPresent = period.filter((d) => marks[d]?.status === 'Present').length;
  const sixEnd = first ? shift(first, RULES.readyDays) : null;
  const sixDone = !!first && sixEnd <= s;
  const sinceRate = sinceFirst.length ? sincePresent / sinceFirst.length : null;
  return {
    first, weeksIn: sinceFirst.length, sincePresent, sinceRate, sixEnd, sixDone,
    periodPresent, periodHeld: period.length, periodRate: period.length ? periodPresent / period.length : null,
    ready: sixDone && sinceRate != null && sinceRate >= RULES.readyRate,
    // same rule as the Calls page: enough Sundays, a good rate, not missing 4+ in a row now
    promising: promisingOf(p, marks, held, s).ok, promisingWhy: promisingOf(p, marks, held, s).why,
    // kept for older callers
    score: sinceRate, present: sincePresent, possible: sinceFirst.length,
  };
}

/* Promising new comer (active or not), and not missing 4+ in a row right now:
   · came X%+ of the Sundays since their first visit (after at least N Sundays), or
   · came X%+ of their last 12 Sundays – so someone who started slowly and is consistent now is not missed.
   Missing 4 in a row at some point in the past does not exclude anyone. */
export const RECENT_SUNDAYS = 12;
export function promisingOf(p, marks = {}, held = [], s) {
  if (p?.category !== 'New Comer') return { ok: false };
  const upto = held.filter((d) => d <= s);
  const first = upto.find((d) => marks[d]?.status === 'Present');
  if (!first) return { ok: false };
  const since = upto.filter((d) => d >= first);
  const came = (list) => list.filter((d) => marks[d]?.status === 'Present').length;
  const sinceRate = came(since) / since.length;
  const last = since.slice(-RECENT_SUNDAYS);
  const recentRate = since.length >= RECENT_SUNDAYS ? came(last) / last.length : null;
  if (awayNow(marks, held, s) >= 4) return { ok: false, sinceRate, recentRate, why: 'missing 4+ in a row now' };
  if (since.length >= RULES.minSundays && sinceRate >= RULES.promisingRate) return { ok: true, sinceRate, recentRate, why: `${Math.round(sinceRate * 100)}% since first visit` };
  if (recentRate != null && recentRate >= RULES.promisingRate) return { ok: true, sinceRate, recentRate, why: `${Math.round(recentRate * 100)}% of the last ${RECENT_SUNDAYS} Sundays` };
  return { ok: false, sinceRate, recentRate, why: 'below the cutoff' };
}

function awayNow(marks, held, s) {
  let n = 0;
  for (let i = held.length - 1; i >= 0; i--) { if (held[i] > s) continue; if (marks[held[i]]?.status === 'Absent') n++; else break; }
  return n;
}

/* Leadership path: Member → candidate (still a member) → potential leader (joins the leadership team, group = Leader) → leader.
   Leaders can also join directly when HQ or Pastor Fitsum assigns them. */
export const stageOf = (p) => p?.leader_stage || (p?.potential_leader ? 'potential' : null);
export const STAGE_LABEL = { candidate: 'Leadership candidate', potential: 'Potential leader' };
export const JOIN_WAYS = ['Grew through the leadership path', 'Assigned by HQ', 'Appointed by Pastor Fitsum'];

/* What to expect on a normal Sunday, from the last 3 months (RECENT_DAYS) of held Sundays.
   Leaders, members, active informal members: people in the group now × how often that group came.
   New comers: active new comers now × how often active new comers came,
             + the usual number of first-time visitors a Sunday,
             + the usual number of inactive new comers who still turn up. */
export function expectedSunday(people, idx, latest) {
  const from = shift(latest, -RECENT_DAYS);
  const win = idx.held.filter((s) => s > from && s <= latest);
  const live = people.filter((p) => !p.archived);
  const rate = (test) => {
    let on = 0, came = 0;
    for (const s of win) for (const r of idx.bySunday[s] || []) if (test(r)) { on++; if (r.status === 'Present') came++; }
    return on ? came / on : null;
  };
  const perSunday = (test) => (win.length ? win.reduce((n, s) => n + (idx.bySunday[s] || []).filter(test).length, 0) / win.length : 0);
  const firstOf = {};
  for (const r of Object.values(idx.byPerson).flatMap((m) => Object.values(m))) if (r.status === 'Present' && (!firstOf[r.person_id] || r.sunday < firstOf[r.person_id])) firstOf[r.person_id] = r.sunday;
  // the first Sunday ever recorded makes everyone look new, so it is left out of the first-timer average
  const ftWin = win.filter((s) => s !== idx.held[0]);
  const firstTimers = ftWin.length ? ftWin.reduce((n, s) => n + Object.values(firstOf).filter((d) => d === s).length, 0) / ftWin.length : 0;
  const lastRows = idx.bySunday[latest] || [];
  const lastCame = (test) => lastRows.filter((r) => test(r) && r.status === 'Present').length;
  const groups = ['Leader', 'Member', 'Active Informal Member'].map((cat) => {
    const now = live.filter((p) => p.category === cat).length;
    const rt = rate((r) => r.category === cat);
    return { key: cat, now, rate: rt, expected: rt == null ? null : now * rt, last: lastCame((r) => r.category === cat) };
  });
  const ncNow = live.filter((p) => p.category === 'New Comer' && ncActiveNow(p, idx, latest)).length;
  const ncRate = rate((r) => r.category === 'New Comer' && r.active && firstOf[r.person_id] !== r.sunday);
  const inactiveComing = perSunday((r) => r.category === 'New Comer' && !r.active && r.status === 'Present');
  const nc = {
    key: 'New Comer', now: ncNow, rate: ncRate, firstTimers, inactiveComing,
    expected: (ncRate == null ? 0 : ncNow * ncRate) + firstTimers + inactiveComing,
    last: lastCame((r) => r.category === 'New Comer'),
  };
  const totals = win.map((s) => (idx.bySunday[s] || []).filter((r) => r.status === 'Present').length);
  const expected = [...groups, nc].reduce((n, g) => n + (g.expected || 0), 0);
  return {
    weeks: win.length, from: win[0], groups, nc, expected,
    low: totals.length ? Math.min(...totals) : null, high: totals.length ? Math.max(...totals) : null,
    avg: totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : null,
    last: lastRows.filter((r) => r.status === 'Present').length,
  };
}
