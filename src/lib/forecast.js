/* Sunday forecast – the next 8 Sundays, not only the next one.

   Two different views of the future are blended, and the blend is weighted by how well each one did
   when it was tested on the center's own past Sundays:

   1. From the people up (the main one). Every person gets a chance of coming. It starts from what people
      in the same group did after the same run of absences (learned from the center's own last 6 months,
      e.g. "members who missed 2 in a row came back 31% of the time") and is moved up or down by the
      person's own last 12 Sundays. Looking several Sundays ahead, the chance is carried forward week by
      week: someone who is away comes back sometimes, someone who came keeps coming only as often as
      they usually do. So a few weak weeks do not simply repeat – numbers settle back towards what
      each person is like. First-time visitors arrive at the usual pace and some of them keep coming.
   2. From the weekly numbers. It follows the level of the Sunday totals; the recent direction is not carried
      forward, so a rise or fall that may not last is not assumed to continue.

   On top of the blend: how Sundays of the planned program kind (teaching, worship night…) drew compared
   with an average one, and how this time of the year went last year (needs about a year of records).
   A Sunday marked "No meeting" is skipped.

   The range is how far off the blend was, at each distance ahead, when forecasting past Sundays from
   the data before them (rolling tests). The tests are also shown against simple guesses (same as last
   Sunday, average of the last 4) so it is clear the method earns its place. */
import { addDays, toEthiopian, celebrationOn } from './ethiopian';

const DAY_MS = 86400000;
const TRAIN_DAYS = 182;     // learn from the last 6 months
const OWN = 12;             // a person's own last 12 Sundays
const HORIZON = 3;          // Sundays shown – the coming one is the one to act on
const TEST_H = 3;           // distances tested (1–3 Sundays ahead)
const MAX_ORIGINS = 20;     // how many past Sundays to forecast from, in the tests (more tests → a surer, narrower range)
const MIN_HISTORY = 8;      // Sundays needed before a test can start
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = (xs) => (xs.length ? xs.reduce((n, x) => n + x, 0) / xs.length : 0);
const logit = (p) => { const q = clamp(p, 0.02, 0.98); return Math.log(q / (1 - q)); };
const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const back = (d, days) => new Date(Date.parse(`${d}T00:00:00Z`) - days * DAY_MS).toISOString().slice(0, 10);

export const GROUP_OF = (cat) => (cat === 'New Comer' ? 'New Comer' : cat || 'Other');
export const GROUP_LABEL = { Leader: 'Leaders', 'Senior Leader': 'Senior leaders', Member: 'Members', 'Active Informal Member': 'Active informal members', 'Inactive Informal Member': 'Inactive informal members', 'New Comer': 'New comers' };
const ORDER = ['Leader', 'Senior Leader', 'Member', 'Active Informal Member', 'New Comer', 'Inactive Informal Member'];

const presentOn = (idx, s) => (idx.bySunday[s] || []).filter((r) => r.status === 'Present').length;

/* each person's Sundays before t, oldest first: [{ s, came, cat }] (only Sundays they were on the sheet) */
function historyBefore(idx, pid, t) {
  const marks = idx.byPerson[pid] || {};
  const out = [];
  for (const s of idx.held) { if (s >= t) break; const r = marks[s]; if (r && (r.status === 'Present' || r.status === 'Absent')) out.push({ s, came: r.status === 'Present', cat: r.category, called: !!r.called }); }
  return out;
}
const streakOf = (h) => { let a = 0; for (let i = h.length - 1; i >= 0 && !h[i].came; i--) a++; return a; };

/* The chance that a person comes on a Sunday, learned from this center's own last 6 months as a logistic model:
   the group, how many Sundays in a row they have been away (their gap), how often they came in their last 12
   and last 26 Sundays, and how long they have been around. Fitted by a few rounds of regularised Newton steps. */
const NF = 5;                       // shared features: log(1+gap), "came last Sunday", own rate 12, own rate 26, log(1+tenure); + 1: called after missing
const CAP = 30;                     // gaps longer than this are treated alike
const rateOf = (came, n) => (came + 1) / (n + 2);
const gapFeat = (a) => [Math.log(1 + a), a === 0 ? 1 : 0];

/* features of the Sunday after the first i Sundays of history h (cum = running count of visits) */
function featsAt(h, cum, i, a, firstIdx) {
  const n12 = Math.min(OWN, i), n26 = Math.min(26, i);
  return [logit(rateOf(cum[i] - cum[i - n12], n12)), logit(rateOf(cum[i] - cum[i - n26], n26)), Math.log(1 + (i - firstIdx))];
}
function solve(A, b) {                // Gaussian elimination, small dense systems
  const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let m = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[m][c])) m = r;
    [M[c], M[m]] = [M[m], M[c]];
    const d = M[c][c] || 1e-9;
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / d; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let v = M[r][n]; for (let k = r + 1; k < n; k++) v -= M[r][k] * x[k]; x[r] = v / (M[r][r] || 1e-9); }
  return x;
}
function learn(idx, t) {
  const from = back(t, TRAIN_DAYS);
  const groups = [...ORDER]; const gi = Object.fromEntries(groups.map((g, i) => [g, i]));
  const K = groups.length + NF + 1;   // group intercepts, then shared: gap (2), rate 12, rate 26, tenure
  const rows = [];
  for (const pid of Object.keys(idx.byPerson)) {
    const h = historyBefore(idx, pid, t);
    const cum = [0]; for (const x of h) cum.push(cum[cum.length - 1] + (x.came ? 1 : 0));
    let a = 0; let firstIdx = -1;
    for (let i = 0; i < h.length; i++) {
      if (firstIdx >= 0 && h[i].s >= from) {
        const g = gi[GROUP_OF(h[i].cat)] ?? gi.Member;
        const x = new Array(K).fill(0); x[g] = 1;
        const gf = gapFeat(a); x[groups.length] = gf[0]; x[groups.length + 1] = gf[1];
        const f = featsAt(h, cum, i, a, firstIdx); x[groups.length + 2] = f[0]; x[groups.length + 3] = f[1]; x[groups.length + 4] = f[2];
        // were they called after missing the Sunday before? (the call is ticked on the Sunday they missed)
        x[groups.length + 5] = i > 0 && !h[i - 1].came && h[i - 1].called ? 1 : 0;
        rows.push({ x, y: h[i].came ? 1 : 0 });
      }
      if (h[i].came) { a = 0; if (firstIdx < 0) firstIdx = i; } else if (firstIdx >= 0) a++;
    }
  }
  const beta = new Array(K).fill(0);
  const lam = (k) => (k < groups.length ? 0.05 : 2);
  if (rows.length >= 20) {
    for (let it = 0; it < 6; it++) {
      const g = beta.map((b, k) => -lam(k) * b); const H = Array.from({ length: K }, (_, k) => Array.from({ length: K }, (_, j) => (k === j ? lam(k) : 0)));
      for (const r of rows) {
        let z = 0; for (let k = 0; k < K; k++) z += beta[k] * r.x[k];
        const p = sigmoid(z); const w = p * (1 - p) + 1e-6;
        for (let k = 0; k < K; k++) { if (!r.x[k]) continue; g[k] += (r.y - p) * r.x[k]; for (let j = 0; j < K; j++) if (r.x[j]) H[k][j] += w * r.x[k] * r.x[j]; }
      }
      const d = solve(H, g);
      for (let k = 0; k < K; k++) beta[k] += clamp(d[k], -2, 2);
    }
  } else {
    const m = rows.length ? rows.reduce((n, r) => n + r.y, 0) / rows.length : 0.5;
    for (let k = 0; k < groups.length; k++) beta[k] = logit(m);
  }
  const base = {};
  for (const g of groups) { const rs = rows.filter((r) => r.x[gi[g]]); if (rs.length) base[g] = rs.reduce((n, r) => n + r.y, 0) / rs.length; }
  const nCalled = rows.filter((r) => r.x[groups.length + 5]).length;
  return { groups, gi, beta, base, n: rows.length, nCalled };
}

function firstTimersPerSunday(idx, t) {
  const first = {};
  for (const [pid, m] of Object.entries(idx.byPerson)) for (const r of Object.values(m)) if (r.status === 'Present' && (!first[pid] || r.sunday < first[pid])) first[pid] = r.sunday;
  // over the last 26 Sundays (6 months), not only the last few: a busy stretch of first-time visitors is not assumed to last
  const weeks = idx.held.filter((s) => s < t && s !== idx.held[0]).slice(-26);
  if (!weeks.length) return 0;
  const set = new Set(weeks);
  return Object.values(first).filter((d) => set.has(d)).length / weeks.length;
}

/* everything the people-up view needs, using only data up to and including `asOf` */
function buildModel(idx, people, asOf, live) {
  const t = addDays(asOf, 1);
  const M = learn(idx, t);
  const nG = M.groups.length;
  const pool = live ? people.filter((p) => !p.archived) : people;   // in the tests, include people archived since
  const persons = [];
  for (const p of pool) {
    const h = historyBefore(idx, p.id, t);
    const firstIdx = h.findIndex((x) => x.came);
    if (firstIdx < 0) continue;                                           // never came: nothing to go on
    if (live && p.away_until && p.away_until >= t) continue;              // known to be away (travel, exams…)
    const cat = (live && p.category) || h[h.length - 1].cat || p.category;
    const g = GROUP_OF(cat);
    const cum = [0]; for (const x of h) cum.push(cum[cum.length - 1] + (x.came ? 1 : 0));
    const a = streakOf(h);
    const f = featsAt(h, cum, h.length, a, firstIdx);
    const z0 = M.beta[M.gi[g] ?? M.gi.Member] + M.beta[nG + 2] * f[0] + M.beta[nG + 3] * f[1] + M.beta[nG + 4] * f[2];
    const own = h.slice(-OWN);
    // called this week (ticked on the Sunday they missed): counts for the coming Sunday only
    const called = a >= 1 && !!h[h.length - 1]?.called;
    persons.push({ p, g, a, z0, called, callBoost: called ? M.beta[nG + 5] : 0, cameOf: [own.filter((x) => x.came).length, own.length], lastCame: [...h].reverse().find((x) => x.came)?.s, visits: cum[cum.length - 1], came3: h.filter((x) => x.came && x.s >= back(t, 91)).length, dots: h.slice(-6).map((x) => (x.came ? 'Present' : 'Absent')) });
  }
  return { t, M, persons, ft: firstTimersPerSunday(idx, t) };
}

/* the chance of coming after a gap of s Sundays */
const pCome = (M, z0, s) => sigmoid(z0 + M.beta[M.groups.length] * Math.log(1 + s) + M.beta[M.groups.length + 1] * (s === 0 ? 1 : 0));

/* carry every person's chance forward `steps` Sundays (a small Markov chain on the gap since they last came),
   and add the first-time visitors of each week and the part of them that keeps coming */
function chain(M, z0, a, steps, boost = 0) {
  let v = new Array(CAP + 1).fill(0); v[Math.min(a, CAP)] = 1;
  const ch = new Array(steps + 1).fill(0);
  for (let s = 1; s <= steps; s++) {
    const nv = new Array(CAP + 1).fill(0); let pc = 0;
    for (let b = 0; b <= CAP; b++) {
      if (!v[b]) continue;
      const c = v[b] * pCome(M, z0 + (s === 1 ? boost : 0), b); pc += c; nv[0] += c; nv[Math.min(b + 1, CAP)] += v[b] - c;
    }
    v = nv; ch[s] = pc;
  }
  return ch;
}
function project(model, steps) {
  const { persons, M, ft } = model;
  const total = new Array(steps + 1).fill(0);
  const vr = new Array(steps + 1).fill(0);
  const byG = Array.from({ length: steps + 1 }, () => ({}));
  const rows = [];
  for (const q of persons) {
    const ch = chain(M, q.z0, q.a, steps, q.callBoost);
    for (let s = 1; s <= steps; s++) { total[s] += ch[s]; vr[s] += ch[s] * (1 - ch[s]); byG[s][q.g] = (byG[s][q.g] || 0) + ch[s]; }
    rows.push({ ...q, ch });
  }
  // a first-time visitor is back d Sundays later with this chance (a typical new comer's own rate)
  const nb = M.base['New Comer'] ?? 0.4; const nz = M.beta[M.gi['New Comer']] + M.beta[M.groups.length + 2] * logit(nb) + M.beta[M.groups.length + 3] * logit(nb);
  const back1 = chain(M, nz, 0, steps);
  const arrivals = new Array(steps + 1).fill(0);
  for (let s = 1; s <= steps; s++) {
    let x = 1; for (let d = 1; d < s; d++) x += back1[d];
    arrivals[s] = ft * x; total[s] += arrivals[s]; vr[s] += arrivals[s];
    byG[s]['New Comer'] = (byG[s]['New Comer'] || 0) + arrivals[s];
  }
  return { total, vr, byG, rows, arrivals };
}

/* the weekly totals view: damped trend (Holt), settings picked by how well each one followed the series */
function holtRun(y, a, b, ph) {
  let l = mean(y.slice(0, 3)); let t = 0; let sse = 0;
  for (let i = 0; i < y.length; i++) {
    const f = l + ph * t;
    if (i >= 3) sse += (y[i] - f) ** 2;
    const ln = a * y[i] + (1 - a) * f;
    t = b * (ln - l) + (1 - b) * ph * t; l = ln;
  }
  return { l, t, sse };
}
function holt(y, steps) {
  const out = new Array(steps + 1).fill(0);
  if (y.length < 5) { out.fill(mean(y.slice(-3))); return out; }
  let best = null;
  for (const a of [0.15, 0.3, 0.45, 0.6]) for (const b of [0, 0.1, 0.25]) for (const ph of [0.8, 0.92]) {
    const r = holtRun(y, a, b, ph);
    if (!best || r.sse < best.sse) best = { ...r, ph };
  }
  // only the current level is carried forward, not the direction: a rise (or fall) of the last weeks can come from
  // things that may not last, so the forecast does not assume it continues
  for (let h = 1; h <= steps; h++) out[h] = Math.max(0, best.l);
  return out;
}

/* this time of year: how Sundays of each Ethiopian month compared with the Sundays around them, in earlier years */
function seasonTable(idx, asOf) {
  const held = idx.held.filter((s) => s <= asOf);
  const y = held.map((s) => presentOn(idx, s));
  const byM = {};
  for (let i = 4; i + 4 < held.length; i++) {
    let sum = 0; let n = 0;
    for (let j = i - 4; j <= i + 4; j++) if (j !== i) { sum += y[j]; n++; }
    if (sum <= 0) continue;
    const e = toEthiopian(held[i]);
    (byM[e.month] ||= []).push({ r: y[i] / (sum / n), year: e.year });
  }
  return byM;
}
function seasonFactor(byM, target, recent) {
  const index = (d) => {
    const e = toEthiopian(d);
    const xs = (byM[e.month] || []).filter((x) => x.year < e.year);      // earlier years only
    if (xs.length < 2) return null;
    return 1 + (mean(xs.map((x) => x.r)) - 1) * xs.length / (xs.length + 3);
  };
  const st = index(target);
  if (st == null) return 1;
  return clamp(st / mean(recent.map((d) => index(d) ?? 1)), 0.85, 1.15);
}

/* the celebration Sundays (New Year, Genna, Fasika – the Sunday before each): how the past ones drew compared with
   the 4 Sundays before them, pulled towards "no change" while there are few of them */
function holidayEffect(idx, asOf, target, mode) {
  const c = celebrationOn(target, mode);
  if (!c) return null;
  const past = idx.held.filter((s) => s <= asOf && celebrationOn(s, mode));
  const ratios = past.map((s) => {
    const before = idx.held.filter((d) => d < s).slice(-4);
    const avg = mean(before.map((d) => presentOn(idx, d)));
    return before.length >= 2 && avg > 0 ? presentOn(idx, s) / avg : null;
  }).filter((r) => r != null);
  const n = ratios.length;
  const factor = n ? clamp(1 + (mean(ratios) - 1) * n / (n + 2), 0.8, 1.5) : 1;
  return { name: c.name, holiday: c.holiday, factor, n };
}

/* how Sundays of this program kind drew compared with an average one (needs 3+ of that kind in 6 months) */
function kindEffect(idx, progBy, asOf, kind) {
  if (!kind) return null;
  const recent = idx.held.filter((s) => s <= asOf && s > back(addDays(asOf, 1), TRAIN_DAYS));
  const same = recent.filter((s) => progBy[s]?.kind === kind);
  if (same.length < 3 || recent.length < 6) return null;
  const avg = mean(recent.map((s) => presentOn(idx, s)));
  if (!avg) return null;
  const f = clamp(mean(same.map((s) => presentOn(idx, s))) / avg, 0.8, 1.25);
  return Math.abs(f - 1) >= 0.03 ? { kind, factor: f, n: same.length } : null;
}

/* everything for forecasting from one Sunday: both views, for 1…steps Sundays ahead */
function viewsFrom(idx, people, asOf, steps, live) {
  const model = buildModel(idx, people, asOf, live);
  const proj = project(model, steps);
  const y = idx.held.filter((s) => s <= asOf).map((s) => presentOn(idx, s));
  const td = holt(y, steps);
  const season = seasonTable(idx, asOf);
  const recent = idx.held.filter((s) => s <= asOf).slice(-4);
  return { model, proj, td, season, recent };
}

const wFor = (recs, h, knownBy) => {
  // weight of the people-up view at distance h, from tests whose outcome was already known by `knownBy`
  const r = recs.filter((x) => x.h === h && x.ti <= knownBy);
  if (r.length < 3) return 0.6;
  const eb = mean(r.map((x) => (x.actual - x.bu) ** 2)) + 1e-9; const et = mean(r.map((x) => (x.actual - x.td) ** 2)) + 1e-9;
  const w = (1 / eb) / (1 / eb + 1 / et);
  return clamp((r.length * w + 3 * 0.5) / (r.length + 3), 0.1, 0.9);
};

/* the rolling tests: forecast each of the last Sundays from the data before it, 1…4 Sundays ahead */
function rollingTests(idx, people, progBy, celebrate) {
  const N = idx.held.length;
  const y = idx.held.map((s) => presentOn(idx, s));
  const recs = [];
  for (let o = Math.max(MIN_HISTORY - 1, N - 1 - MAX_ORIGINS); o <= N - 2; o++) {
    const asOf = idx.held[o];
    const H = Math.min(TEST_H, N - 1 - o);
    const v = viewsFrom(idx, people, asOf, H, false);
    for (let h = 1; h <= H; h++) {
      const target = idx.held[o + h];
      const kind = kindEffect(idx, progBy, asOf, progBy[target]?.kind);
      const adj = (kind?.factor || 1) * seasonFactor(v.season, target, v.recent) * (holidayEffect(idx, asOf, target, celebrate)?.factor || 1);
      recs.push({
        o, h, target, ti: o + h, actual: y[o + h], adj,
        bu: v.proj.total[h], td: v.td[h], last: y[o], avg4: mean(y.slice(Math.max(0, o - 3), o + 1)),
      });
    }
  }
  // blend with the weight that was known at the time (no peeking), then judge
  for (const r of recs) {
    r.w = wFor(recs, r.h, r.o);                       // outcomes known by the origin Sunday
    r.fc = (r.w * r.bu + (1 - r.w) * r.td) * r.adj;
    r.err = r.actual - r.fc;
  }
  return recs;
}

/* the forecast: the next HORIZON Sundays from the last recorded one; tests; and who could be brought back */
export function forecastNext(idx, people, latest, today, { progBy = {}, celebrate = 'before' } = {}) {
  // the Sundays to forecast: from `today` on; a planned "No meeting" is shown but does not count as a step
  const targets = []; let step = 0; let shown = 0;
  for (let k = 1; shown < HORIZON && k < 80; k++) {
    const d = addDays(latest, 7 * k);
    if (progBy[d]?.kind === 'No meeting') { if (d >= today) targets.push({ t: d, none: true }); continue; }
    step++;
    if (d >= today) { targets.push({ t: d, step }); shown++; }
  }
  const real = targets.filter((x) => !x.none);
  if (!real.length) return null;
  const maxStep = real[real.length - 1].step;

  const recs = rollingTests(idx, people, progBy, celebrate);
  const W = [0, 1, 2, 3, 4].map((h) => (h ? wFor(recs, h, Infinity) : 0));
  const wAt = (h) => W[Math.min(h, TEST_H)];

  // how far off, at each distance: first the steady lean (it ran high or low on the tests – corrected),
  // then the spread around that lean, leaning on a small prior when there are few tests
  const sigma = [0]; const lean = [0];
  for (let h = 1; h <= maxStep; h++) {
    const r = recs.filter((x) => x.h === Math.min(h, TEST_H) && x.fc > 0);
    const rel = r.map((x) => x.err / x.fc);
    lean[h] = r.length >= 4 ? rel.reduce((n, e) => n + e, 0) / (r.length + 3) : 0;
    const prior = 0.07 + 0.01 * h;
    const s2 = (rel.reduce((n, e) => n + (e - lean[h]) ** 2, 0) + prior * prior) / (rel.length + 1);
    sigma[h] = Math.max(Math.sqrt(s2), sigma[h - 1] || 0);
  }

  const v = viewsFrom(idx, people, latest, maxStep, true);
  const first = real[0];
  const weeks = targets.map((x) => {
    if (x.none) return { t: x.t, none: true, program: progBy[x.t]?.kind };
    const kind = kindEffect(idx, progBy, latest, progBy[x.t]?.kind);
    const season = seasonFactor(v.season, x.t, v.recent);
    const hol = holidayEffect(idx, latest, x.t, celebrate);
    const adj = (kind?.factor || 1) * season * (hol?.factor || 1);
    const w = wAt(x.step);
    const bu = v.proj.total[x.step]; const td = v.td[x.step];
    const point = Math.max(0, (w * bu + (1 - w) * td) * adj * (1 + lean[x.step]));
    const relBinom = bu > 0 ? Math.sqrt(v.proj.vr[x.step]) / bu : 0;
    const sd = Math.max(sigma[x.step], relBinom) * point;
    // likely = 2 Sundays in 3 land here (±1 spread); the wide range holds 9 in 10
    const half = sd; const wide = 1.645 * sd;
    return {
      t: x.t, step: x.step, point, low: Math.max(0, Math.round(point - half)), high: Math.round(point + half),
      wideLow: Math.max(0, Math.round(point - wide)), wideHigh: Math.round(point + wide),
      program: progBy[x.t]?.kind || null, kind, season, hol, bu, td, w,
    };
  });
  const head = weeks.find((x) => !x.none);

  // group split for the first Sunday: the people-up view, scaled to the forecast
  const scale = v.proj.total[first.step] > 0 ? head.point / v.proj.total[first.step] : 1;
  const byGroup = ORDER.map((g) => ({
    g, label: GROUP_LABEL[g], people: v.proj.rows.filter((r) => r.g === g).length,
    expected: (v.proj.byG[first.step][g] || 0) * scale,
  })).filter((x) => x.people || x.expected >= 0.05);

  // the tests, seen from one Sunday ahead, and how the method did against simple guesses
  const tests = recs.filter((x) => x.h === 1).map((x) => ({ t: x.target, forecast: x.fc, actual: x.actual, err: x.err }));
  const mae = (rs, f) => (rs.length ? mean(rs.map((x) => Math.abs(x.actual - f(x)))) : null);
  const compare = [1, 4].map((h) => {
    const rs = recs.filter((x) => x.h === h);
    return { h, n: rs.length, method: mae(rs, (x) => x.fc), people: mae(rs, (x) => x.bu * x.adj), trend: mae(rs, (x) => x.td * x.adj), last: mae(rs, (x) => x.last), avg4: mae(rs, (x) => x.avg4) };
  }).filter((c) => c.n >= 3);
  const bias = tests.length ? mean(tests.map((x) => x.err)) : 0;
  const maeNext = tests.length ? mean(tests.map((x) => Math.abs(x.err))) : null;
  const half1 = (head.high - head.low) / 2;
  const within = tests.filter((x) => Math.abs(x.err - lean[1] * x.forecast) <= half1).length;

  // people who missed last Sunday – the ones most likely to come back first
  const away = v.proj.rows.filter((r) => r.a >= 1 && r.ch[first.step] >= 0.05).map((r) => ({ p: r.p, g: r.g, a: r.a, chance: r.ch[first.step], lastCame: r.lastCame, cameOf: r.cameOf, called: r.called }))
    .sort((a, b) => b.chance - a.chance || a.a - b.a);

  // who came last Sunday: each has their own chance of coming again
  const came = v.proj.rows.filter((r) => r.a === 0).map((r) => ({ p: r.p, g: r.g, a: 0, chance: r.ch[first.step], lastCame: r.lastCame, cameOf: r.cameOf }));
  // new comers seen in the last 3 months – came last Sunday or not – each with their own chance, to reach before Sunday
  const since = back(head.t, 91);
  const newcomers = v.proj.rows.filter((r) => r.g === 'New Comer' && r.lastCame && r.lastCame >= since)
    .map((r) => ({ p: r.p, a: r.a, chance: r.ch[first.step], lastCame: r.lastCame, visits: r.visits, dots: r.dots, cameOf: r.cameOf }))
    .sort((a, b) => a.chance - b.chance);
  // one list to work from: everyone who missed last Sunday, and every new comer seen in the last 3 months
  const reach = v.proj.rows.filter((r) => r.a >= 1 || (r.g === 'New Comer' && r.lastCame && r.lastCame >= since))
    .map((r) => ({ p: r.p, g: r.g, a: r.a, chance: r.ch[first.step], lastCame: r.lastCame, visits: r.visits, came3: r.came3, dots: r.dots, cameOf: r.cameOf }))
    .sort((a, b) => b.chance - a.chance);
  const sixAgo = back(head.t, 182);

  // what calls did here before: learned from people called after missing a Sunday (needs enough calls ticked)
  const M = v.model.M; const cb = M.beta[M.groups.length + 5];
  const callsKnown = M.nCalled >= 15;
  const notCalled = away.filter((r) => !r.called);
  const call = {
    known: callsKnown, n: M.nCalled, odds: Math.exp(cb),
    calledNow: away.filter((r) => r.called).length,
    gain: callsKnown && cb > 0 ? notCalled.reduce((n, r) => n + (sigmoid(logit(r.chance) + cb) - r.chance), 0) : null,
    notCalled: notCalled.length,
  };

  const knownAway = people.filter((p) => !p.archived && p.away_until && p.away_until >= head.t).map((p) => ({ p, until: p.away_until, note: p.away_note || '' }));

  return {
    call, knownAway,
    sixAgo, came, cameExpected: came.reduce((n, r) => n + r.chance, 0), newcomers, reach,
    next: head.t, point: head.point, low: head.low, high: head.high, wideLow: head.wideLow, wideHigh: head.wideHigh,
    weeks, last: presentOn(idx, latest), history: idx.held.filter((s) => s <= latest).slice(-8).map((t) => ({ t, n: presentOn(idx, t) })),
    f: { effect: head.kind, season: head.season, byGroup, firstTimers: v.proj.arrivals[first.step] * scale },
    tests, mae: maeNext, bias, within, compare, weight: W[1],
    away, awayExpected: away.reduce((n, r) => n + r.chance, 0),
  };
}
