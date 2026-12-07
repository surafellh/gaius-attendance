/* Bulk upload: the templates and the readers for people, attendance history and programs.
   Pure functions (no app imports) so they can be tested on their own. The page writes the results. */

export const CATS = ['Leader', 'Senior Leader', 'Member', 'Active Informal Member', 'Inactive Informal Member', 'New Comer'];

const clean = (v) => (v == null ? '' : String(v).trim());
const norm = (s) => clean(s).toLowerCase().replace(/\s+/g, ' ');

/* a date from an Excel date, a number serial, 2026-11-30, 30/11/2026 or 30-11-2026; null when it isn't one */
export function isoOf(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
  }
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return d.toISOString().slice(0, 10);
  }
  const s = clean(v);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return valid(+m[3], +m[2], +m[1]);
  return null;
}
function valid(y, mo, d) {
  const t = new Date(Date.UTC(y, mo - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return t.toISOString().slice(0, 10);
}

/* category text → one of the app's categories (any case, short forms too); unknown → null */
export function catOf(v) {
  const s = norm(v);
  if (!s) return null;
  const hit = CATS.find((c) => norm(c) === s);
  if (hit) return hit;
  const alias = { leader: 'Leader', 'senior leader': 'Senior Leader', member: 'Member', 'new comer': 'New Comer', 'new comers': 'New Comer', newcomer: 'New Comer',
    'active informal': 'Active Informal Member', 'inactive informal': 'Inactive Informal Member', 'informal': 'Active Informal Member' };
  return alias[s] || null;
}

/* finds the header row: the first row that has `key` in one of its cells */
function table(aoa, key) {
  const hi = aoa.findIndex((r) => (r || []).some((c) => norm(c) === key));
  if (hi < 0) return null;
  const head = aoa[hi].map((c) => norm(c));
  const rows = aoa.slice(hi + 1).map((cells, i) => ({ line: hi + i + 2, cells: cells || [] }))
    .filter((r) => r.cells.some((c) => clean(c) !== ''));
  return { head, rows };
}
const at = (head, names) => head.findIndex((h) => names.includes(h));

/* ── templates (arrays of rows; the page turns them into a workbook) ──────────────────────── */
export const PEOPLE_HEAD = ['Name', 'Full name', 'Phone', 'Category', 'First Sunday', 'Sex', 'Invited by', 'Church', 'Education', 'Work', 'Passion / talent', 'Area', 'Birth year', 'Level', 'Notes'];
export function peopleTemplate() {
  return [PEOPLE_HEAD, ...Array.from({ length: 30 }, () => [])];
}
export const PEOPLE_HOW = [
  'One row per person. Name is required; everything else is optional.',
  'Phone: +2519… or 09… (leave empty if not known).',
  'Category: ' + CATS.join(', ') + '. Empty means New Comer.',
  'First Sunday: a date such as 2026-11-30 or 30/11/2026.',
  'Sex: Male or Female.',
  'If a name already exists in the app, the page asks you to skip it or fill only its empty details.',
];

export function attendanceTemplate(people, sundays) {
  const head = ['Name', 'Phone', 'Category', ...sundays];
  const rows = people.map((p) => [p.name, p.phone || '', p.category || '', ...sundays.map(() => '')]);
  while (rows.length < 20) rows.push(['', '', '', ...sundays.map(() => '')]);
  return [head, ...rows];
}
export const ATTENDANCE_HOW = [
  'One row per person, one column per Sunday. Keep the Sunday columns as they are.',
  'Mark each Sunday: P = Present, A = Absent. Leave the box empty when the person is not counted for that Sunday.',
  'A name that is not in the app is added as a New Comer, with the first Sunday they are marked.',
  'Names are matched to the app by name, so spell them as they appear in the app.',
];

export const PROGRAM_HEAD = ['Sunday', 'Kind', 'Topic', 'Minister', 'Planned by', 'Notes'];
export function programsTemplate(sundays) {
  return [PROGRAM_HEAD, ...sundays.map((s) => [s, '', '', '', '', ''])];
}
export const PROGRAM_HOW = [
  'One row per Sunday. Sunday is a date such as 2026-11-30.',
  'Kind: Teaching, Devotion, Discussion, Worship night, Special program, Prayer, Fellowship or No meeting.',
  'Planned by: HQ, Center or Department. Each row replaces the program already set for that Sunday.',
  'For the whole six months, fill every Sunday of the semester. Semester plan items (activities, budget, responsible) are uploaded on the Plans page with its own template.',
];

/* ── readers ─────────────────────────────────────────────────────────────────────────────── */
/* existing: [{ id, name }] · matchName(name) → person or null (the page passes the app's matcher) */
export function readPeople(aoa, { existing = [], matchName = () => null, same = () => true } = {}) {
  const t = table(aoa, 'name');
  if (!t) return { error: 'The sheet needs a “Name” column – use the template.', rows: [] };
  const c = (n) => at(t.head, n);
  const idx = { name: c(['name']), full: c(['full name']), phone: c(['phone']), cat: c(['category']), joined: c(['first sunday']), sex: c(['sex', 'gender']),
    inv: c(['invited by']), church: c(['church']), edu: c(['education']), work: c(['work']), passion: c(['passion / talent', 'passion']), area: c(['area']),
    birth: c(['birth year']), level: c(['level']), notes: c(['notes']) };
  const seen = new Set();
  const rows = t.rows.map(({ line, cells }) => {
    const g = (k) => (idx[k] >= 0 ? clean(cells[idx[k]]) : '');
    const name = g('name');
    const phone = g('phone').replace(/\s|-/g, '');
    const phoneOk = !phone || /^(\+251|0)\d{8,9}$/.test(phone);
    const joined = idx.joined >= 0 ? isoOf(cells[idx.joined]) : null;
    const cat = g('cat') ? catOf(g('cat')) : null;   // blank: a new person becomes a New Comer, an existing one keeps theirs
    const errors = [];
    if (!name) errors.push('no name');
    if (!phoneOk) errors.push('phone looks wrong');
    if (g('cat') && !cat) errors.push('unknown category');
    if (idx.joined >= 0 && clean(cells[idx.joined]) && !joined) errors.push('first Sunday is not a date');
    // the same name is the same person unless the phone or who invited them says otherwise
    const fromSheet = { name, phone: phone || null, invited_by: g('inv') || null };
    const cand = name ? (existing.find((p) => norm(p.name) === norm(name) && same(fromSheet, p)) || matchName(name)) : null;
    const hit = cand && same(fromSheet, cand) ? cand : null;
    const dup = name && seen.has(norm(name)); if (name) seen.add(norm(name));
    if (dup) errors.push('appears twice in the sheet');
    const data = { name, full_name: g('full') || null, phone: phone || null, category: cat, week_joined: joined,
      gender: /^f/i.test(g('sex')) ? 'Female' : /^m/i.test(g('sex')) ? 'Male' : null, invited_by: g('inv') || null, church: g('church') || null,
      education: g('edu') || null, work: g('work') || null, passion: g('passion') || null, area: g('area') || null,
      birth_year: g('birth') ? Number(g('birth')) || null : null, level: g('level') || null, notes: g('notes') || null };
    return { line, data, match: hit || null, errors };
  }).filter((r) => r.data.name || r.errors.length);
  return { rows };
}

/* the Sunday columns are the headers that are dates */
export function readAttendance(aoa, { matchName = () => null } = {}) {
  const t = table(aoa, 'name');
  if (!t) return { error: 'The sheet needs a “Name” column – use the template.', sundays: [], rows: [] };
  const nameI = at(t.head, ['name']);
  const dayCols = [];
  // dates may be real dates in the header row, so read the raw header cells
  const headRaw = aoa[aoa.findIndex((r) => (r || []).some((c) => norm(c) === 'name'))] || [];
  headRaw.forEach((h, i) => { const d = isoOf(h); if (d && i !== nameI) dayCols.push({ i, d }); });
  const sundays = dayCols.map((x) => x.d);
  const rows = t.rows.map(({ line, cells }) => {
    const name = clean(cells[nameI]);
    const marks = {}; const errors = [];
    for (const { i, d } of dayCols) {
      const v = norm(cells[i]);
      if (!v) continue;
      if (['p', 'present', '1', 'yes', 'y', '✓', 'x'].includes(v)) marks[d] = 'Present';
      else if (['a', 'absent', '0', 'no', 'n', '✗'].includes(v)) marks[d] = 'Absent';
      else errors.push(`“${clean(cells[i])}” on ${d} is not P or A`);
    }
    if (!name) errors.push('no name');
    const match = name ? matchName(name) : null;
    return { line, name, marks, match: match || null, errors };
  }).filter((r) => r.name || r.errors.length);
  if (!sundays.length) return { error: 'No Sunday columns found. The header row needs dates such as 2026-11-30.', sundays, rows };
  return { sundays, rows };
}

export function readPrograms(aoa) {
  const t = table(aoa, 'sunday');
  if (!t) return { error: 'The sheet needs a “Sunday” column – use the template.', rows: [] };
  const c = (n) => at(t.head, n);
  const idx = { day: c(['sunday']), kind: c(['kind']), topic: c(['topic']), minister: c(['minister']), by: c(['planned by']), notes: c(['notes']) };
  const KINDS = ['Teaching', 'Devotion', 'Discussion', 'Worship night', 'Special program', 'Prayer', 'Fellowship', 'No meeting'];
  const BY = ['HQ', 'Center', 'Department'];
  const rows = t.rows.map(({ line, cells }) => {
    const g = (k) => (idx[k] >= 0 ? clean(cells[idx[k]]) : '');
    const sunday = isoOf(cells[idx.day]);
    const kindRaw = g('kind'); const kind = kindRaw ? KINDS.find((k) => norm(k) === norm(kindRaw)) || null : null;
    const byRaw = g('by'); const by = byRaw ? BY.find((k) => norm(k) === norm(byRaw)) || null : null;
    const errors = [];
    if (!sunday) errors.push('Sunday is not a date');
    if (kindRaw && !kind) errors.push('unknown kind');
    if (byRaw && !by) errors.push('“Planned by” is HQ, Center or Department');
    const data = { sunday, kind, topic: g('topic') || null, minister: g('minister') || null, planned_by: by, notes: g('notes') || null };
    // a row with only a date is an unfilled template row: not a program
    const empty = !kindRaw && !g('topic') && !g('minister') && !g('notes') && !byRaw;
    return { line, data, errors, empty };
  }).filter((r) => !r.empty || r.errors.length);
  return { rows };
}
