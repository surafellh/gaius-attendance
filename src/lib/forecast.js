/* Next Sunday forecast.

   Every person gets a chance of coming next Sunday, and the forecast is the sum of those chances
   plus the usual number of first-time visitors.

   A person's chance starts from what people in the same group did after the same run of absences
   (learned from the center's own last 6 months: e.g. "members who missed 2 in a row came back 31% of
   the time"), and is moved up or down by the person's own habit (their last 12 Sundays, pulled towards
   the group's rate when they have few Sundays). If the coming Sunday has a planned program of a kind
   that usually draws more or fewer people, the total is adjusted by that.

   The range comes from how far off the same forecast was on the last 8 Sundays (tested on data before
   each of them), so it widens when the center's numbers jump around. */
import { addDays } from './ethiopian';

const DAY_MS = 86400000;
const TRAIN_DAYS = 182;     // learn from the last 6 months
const OWN = 12;             // a person's own last 12 Sundays
const PULL = 4;             // with few Sundays, lean on the group's rate (as if 4 extra Sundays at the group rate)
const BACKTEST = 8;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const logit = (p) => { const q = clamp(p, 0.02, 0.98); return Math.log(q / (1 - q)); };
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const back = (d, days) => new Date(Date.parse(`${d}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

export const GROUP_OF = (cat) => (cat === 'New Comer' ? 'New Comer' : cat || 'Other');
export const GROUP_LABEL = { Leader: 'Leaders', Member: 'Members', 'Active Informal Member': 'Active informal members', 'Inactive Informal Member': 'Inactive informal members', 'New Comer': 'New comers' };
const ORDER = ['Leader', 'Member', 'Active Informal Member', 'New Comer', 'Inactive Informal Member'];
const bucket = (a) => Math.min(a, 4);   // absences in a row before the Sunday: 0, 1, 2, 3, 4+

/* each person's Sundays before t, oldest first: [{ s, came, cat }] (only Sundays they were on the sheet) */
function historyBefore(idx, pid, t) {
  const marks = idx.byPerson[pid] || {};
  const out = [];
  for (const s of idx.held) { if (s >= t) break; const r = marks[s]; if (r && (r.status === 'Present' || r.status === 'Absent')) out.push({ s, came: r.status === 'Present', cat: r.category }); }
  return out;
}
const streakOf = (h) => { let a = 0; for (let i = h.length - 1; i >= 0 && !h[i].came; i--) a++; return a; };

/* what each group did after 0,1,2,3,4+ absences in a row, on the Sundays in [from, t) */
function learn(idx, t) {
  const from = back(t, TRAIN_DAYS);
  const cnt = {};
  for (const pid of Object.keys(idx.byPerson)) {
    const h = historyBefore(idx, pid, t);
    let a = null;
    for (let i = 0; i < h.length; i++) {
      if (a != null && h[i].s >= from && h.slice(0, i).some((x) => x.came)) {
        const g = GROUP_OF(h[i].cat); const k = bucket(a);
        const c = ((cnt[g] ||= { all: [0, 0] })[k] ||= [0, 0]);
        c[0] += h[i].came ? 1 : 0; c[1]++; cnt[g].all[0] += h[i].came ? 1 : 0; cnt[g].all[1]++;
      }
      a = h[i].came ? 0 : (a ?? 0) + 1;
    }
  }
  const table = {};
  for (const [g, c] of Object.entries(cnt)) {
    const base = c.all[1] ? c.all[0] / c.all[1] : 0.5;
    table[g] = { base, by: [0, 1, 2, 3, 4].map((k) => { const x = c[k] || [0, 0]; return (x[0] + 2 * base) / (x[1] + 2); }) };
  }
  return table;
}

function firstTimersPerSunday(idx, t) {
  const first = {};
  for (const [pid, m] of Object.entries(idx.byPerson)) for (const r of Object.values(m)) if (r.status === 'Present' && (!first[pid] || r.sunday < first[pid])) first[pid] = r.sunday;
  const weeks = idx.held.filter((s) => s < t && s !== idx.held[0]).slice(-OWN);
  if (!weeks.length) return 0;
  const n = Object.values(first).filter((d) => weeks.includes(d)).length;
  return n / weeks.length;
}

/* the forecast for Sunday t from the data before it */
export function forecastFor(idx, people, t, { progBy = {}, kind = null } = {}) {
  const table = learn(idx, t);
  const live = people.filter((p) => !p.archived);
  const rows = [];
  for (const p of live) {
    const h = historyBefore(idx, p.id, t);
    if (!h.some((x) => x.came)) continue;                     // never came: nothing to go on
    const cat = p.category || h[h.length - 1].cat;
    const g = GROUP_OF(cat); const T = table[g] || table.Member || { base: 0.5, by: [0.5, 0.5, 0.5, 0.5, 0.5] };
    const a = streakOf(h);
    const own = h.slice(-OWN);
    const rate = (own.filter((x) => x.came).length + PULL * T.base) / (own.length + PULL);
    const chance = sigmoid(logit(T.by[bucket(a)]) + logit(rate) - logit(T.base));
    rows.push({ p, g, a, chance, lastCame: [...h].reverse().find((x) => x.came)?.s });
  }
  const ft = firstTimersPerSunday(idx, t);
  let total = rows.reduce((n, r) => n + r.chance, 0) + ft;
  const sd = Math.sqrt(rows.reduce((n, r) => n + r.chance * (1 - r.chance), 0) + ft);
  // the kind of program planned: how it drew compared with an average Sunday (needs 3+ of that kind in 6 months)
  let effect = null;
  if (kind) {
    const recent = idx.held.filter((s) => s < t && s >= back(t, TRAIN_DAYS));
    const tot = (s) => (idx.bySunday[s] || []).filter((r) => r.status === 'Present').length;
    const same = recent.filter((s) => progBy[s]?.kind === kind);
    if (same.length >= 3 && recent.length >= 6) {
      const avg = recent.reduce((n, s) => n + tot(s), 0) / recent.length;
      const f = clamp(same.reduce((n, s) => n + tot(s), 0) / same.length / avg, 0.8, 1.25);
      if (Math.abs(f - 1) >= 0.03) { effect = { kind, factor: f, n: same.length }; total *= f; }
    }
  }
  const byGroup = ORDER.map((g) => {
    const rs = rows.filter((r) => r.g === g);
    return { g, label: GROUP_LABEL[g], people: rs.length, expected: rs.reduce((n, r) => n + r.chance, 0) * (effect?.factor || 1) };
  }).filter((x) => x.people);
  return { t, total, sd, firstTimers: ft * (effect?.factor || 1), effect, rows, byGroup, table };
}

/* forecast the next Sunday, test the method on the last 8 Sundays, and list who could be brought back */
export function forecastNext(idx, people, latest, today, { progBy = {} } = {}) {
  let next = addDays(latest, 7);
  while (next < today) next = addDays(next, 7);
  const f = forecastFor(idx, people, next, { progBy, kind: progBy[next]?.kind });
  // how good was it? forecast each of the last 8 Sundays from the data before it
  const tests = [];
  for (const t of idx.held.slice(-BACKTEST)) {
    if (idx.held.indexOf(t) < 8) continue;
    const ft = forecastFor(idx, people, t, { progBy, kind: progBy[t]?.kind });
    const actual = (idx.bySunday[t] || []).filter((r) => r.status === 'Present').length;
    tests.push({ t, forecast: ft.total, actual, err: actual - ft.total });
  }
  const mae = tests.length ? tests.reduce((n, x) => n + Math.abs(x.err), 0) / tests.length : null;
  const bias = tests.length ? tests.reduce((n, x) => n + x.err, 0) / tests.length : 0;
  const spread = tests.length >= 3 ? Math.sqrt(tests.reduce((n, x) => n + (x.err - bias) ** 2, 0) / (tests.length - 1)) : null;
  // correct a steady over/under-forecast seen in the test, and size the range from the test (80% range)
  const point = Math.max(0, f.total + (tests.length >= 4 ? bias : 0));
  const half = 1.28 * Math.max(f.sd, spread || 0);
  const within = tests.filter((x) => Math.abs(x.err - bias) <= half).length;
  // people who missed last Sunday – each one brought back is one more than the forecast
  const away = f.rows.filter((r) => r.a >= 1).sort((a, b) => b.chance - a.chance);
  return {
    next, point, low: Math.max(0, Math.floor(point - half)), high: Math.ceil(point + half),
    f, tests, mae, bias, within,
    away, awayExpected: away.reduce((n, r) => n + r.chance, 0),
  };
}
