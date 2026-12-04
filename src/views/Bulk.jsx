import { useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { readSheet } from '../lib/exports';
import { sundaysOf, SEMESTERS, semesterOf, todayIso, semName } from '../lib/ethiopian';
import { bestMatch } from '../lib/names';
import { SHORT } from '../lib/stats';
import { Icon, Sheet } from './common';
import * as B from '../lib/bulk';

/* Bulk upload: many people at once from one Excel sheet. Each card downloads a template, takes the filled sheet back,
   shows what will happen row by row, and only then saves. */

const today = () => todayIso();
const XLSX = () => import('xlsx');

async function download(rows, name, sheetName, how) {
  const x = await XLSX();
  const wb = x.utils.book_new();
  x.utils.book_append_sheet(wb, x.utils.aoa_to_sheet(rows), sheetName);
  x.utils.book_append_sheet(wb, x.utils.aoa_to_sheet(how.map((h) => [h])), 'How to fill');
  x.writeFile(wb, name);
}

function Card({ title, sub, children }) {
  return (
    <section className="card">
      <div className="card-head"><div><div className="card-title">{title}</div><div className="card-sub">{sub}</div></div></div>
      {children}
    </section>
  );
}

function Preview({ rows, columns }) {
  const bad = rows.filter((r) => r.errors?.length).length;
  return (
    <div>
      <div className={`banner ${bad ? 'err' : 'ok'}`} style={{ marginBottom: 10 }}>
        {rows.length - bad} row{rows.length - bad === 1 ? '' : 's'} ready{bad ? `, ${bad} with a problem (those rows are skipped)` : ''}.
      </div>
      <div style={{ overflow: 'auto', maxHeight: 340 }}>
        <table className="tbl">
          <thead><tr><th>Line</th>{columns.map((c) => <th key={c.k}>{c.h}</th>)}<th>Problem</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.line} className={r.errors?.length ? 'warn-row' : ''}>
                <td>{r.line}</td>
                {columns.map((c) => <td key={c.k}>{c.f(r)}</td>)}
                <td className="small">{(r.errors || []).join('; ') || '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Bulk({ D, perm, createRoll, reload, setError, semester }) {
  const [sem, setSem] = useState(semester || semesterOf(today()));
  const sundays = useMemo(() => sundaysOf(sem), [sem]);
  const people = D.people.filter((p) => !p.archived);
  const matchName = (n) => bestMatch(n, D.people);

  // one state per card
  const [pp, setPp] = useState(null);   // people: { rows, mode, error }
  const [mode, setMode] = useState('skip');
  const [at, setAt] = useState(null);   // attendance
  const [pg, setPg] = useState(null);   // programs
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState('');

  async function read(file, fn) {
    try { return fn(await readSheet(file)); } catch (e) { setError(`Couldn’t read the file: ${e.message}`); return null; }
  }

  async function pickPeople(file) {
    const res = await read(file, (aoa) => B.readPeople(aoa, { existing: D.people, matchName }));
    if (res) { setPp(res); setDone(''); }
  }
  async function pickAttendance(file) {
    const res = await read(file, (aoa) => B.readAttendance(aoa, { matchName }));
    if (res) { setAt(res); setDone(''); }
  }
  async function pickPrograms(file) {
    const res = await read(file, (aoa) => B.readPrograms(aoa));
    if (res) { setPg(res); setDone(''); }
  }

  // ── saving ─────────────────────────────────────────────────────────────────────────────
  async function savePeople() {
    setBusy('people'); setDone('');
    let sn = Math.max(0, ...D.people.map((p) => p.sn || 0));
    const good = pp.rows.filter((r) => !r.errors.length);
    const fresh = good.filter((r) => !r.match);
    const filling = mode === 'fill' ? good.filter((r) => r.match) : [];
    let added = 0; let filled = 0;
    if (fresh.length) {
      const insert = fresh.map((r) => ({
        ...r.data, sn: ++sn, category: r.data.category || 'New Comer', week_joined: r.data.week_joined || null,
        nc_active: true, center_id: D.center?.id || 1,
      }));
      const { data, error } = await supabase.from('people').insert(insert).select();
      if (error) { setBusy(''); return setError(`Not saved: ${error.message}`); }
      added = data.length;
      await supabase.from('category_history').insert(data.map((p) => ({
        person_id: p.id, category: p.category, since: p.week_joined || today(), note: 'Uploaded',
      })));
    }
    for (const r of filling) {
      // only the details the app does not have yet
      const patch = Object.fromEntries(Object.entries(r.data).filter(([k, v]) => v && k !== 'category' && !r.match[k]));
      if (!Object.keys(patch).length) continue;
      const { error } = await supabase.from('people').update(patch).eq('id', r.match.id);
      if (error) { setBusy(''); return setError(`Not saved for ${r.data.name}: ${error.message}`); }
      filled++;
    }
    setBusy(''); setPp(null); reload();
    setDone(`Added ${added} people${mode === 'fill' ? `, filled the empty details of ${filled}` : ''}. ${good.length - fresh.length - filling.length} already in the app were skipped.`);
  }

  async function saveAttendance() {
    setBusy('att'); setDone('');
    const good = at.rows.filter((r) => !r.errors.length && r.name && Object.keys(r.marks).length);
    const firstMark = (r) => Object.keys(r.marks).sort()[0];
    // names not in the app become New Comers, from their first marked Sunday
    const unknown = good.filter((r) => !r.match);
    const byName = {};
    let sn = Math.max(0, ...D.people.map((p) => p.sn || 0));
    for (const r of unknown) {
      const key = r.name.toLowerCase();
      if (byName[key]) { r.personId = byName[key]; continue; }
      const { data, error } = await supabase.from('people').insert({
        sn: ++sn, name: r.name, category: 'New Comer', week_joined: firstMark(r), nc_active: true, center_id: D.center?.id || 1,
      }).select().single();
      if (error) { setBusy(''); return setError(`Not saved for ${r.name}: ${error.message}`); }
      await supabase.from('category_history').insert({ person_id: data.id, category: 'New Comer', since: firstMark(r), note: 'Uploaded' });
      byName[key] = data.id; r.personId = data.id;
    }
    // make sure each Sunday has its roll, then write the marks
    const used = [...new Set(good.flatMap((r) => Object.keys(r.marks)))];
    for (const s of used) if (!(await createRoll(s))) { setBusy(''); return; }
    const byId = Object.fromEntries(D.people.map((p) => [p.id, p]));
    const rows = good.flatMap((r) => {
      const pid = r.match?.id || r.personId;
      return Object.entries(r.marks).map(([sunday, status]) => ({
        person_id: pid, sunday, status, category: byId[pid]?.category || 'New Comer', active: true, updated_at: new Date().toISOString(),
      }));
    });
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await supabase.from('attendance').upsert(rows.slice(i, i + 500), { onConflict: 'person_id,sunday' });
      if (error) { setBusy(''); return setError(`Not saved: ${error.message}`); }
    }
    setBusy(''); setAt(null); reload();
    setDone(`Saved ${rows.length} marks for ${good.length} people across ${used.length} Sundays${unknown.length ? `; ${Object.keys(byName).length} new people added as New Comers` : ''}.`);
  }

  async function savePrograms() {
    setBusy('prog'); setDone('');
    const rows = pg.rows.filter((r) => !r.errors.length).map((r) => ({
      center_id: D.center?.id || 1, ...r.data, updated_at: new Date().toISOString(),
    }));
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await supabase.from('programs').upsert(rows.slice(i, i + 200), { onConflict: 'center_id,sunday' });
      if (error) { setBusy(''); return setError(`Not saved: ${error.message}`); }
    }
    setBusy(''); setPg(null); reload();
    setDone(`Saved ${rows.length} Sunday programs. Programs already set for those Sundays were replaced.`);
  }

  const semLabel = (s) => semName(s);
  const semPick = (
    <label>Semester
      <select value={sem} onChange={(e) => { setSem(e.target.value); setAt(null); setPg(null); }}>
        {SEMESTERS.slice(-12).reverse().map((s) => <option key={s} value={s}>{semLabel(s)}</option>)}
      </select>
    </label>
  );
  const dis = !perm.mark;
  const fileBtn = (label, onPick) => (
    <label className={`btn lime file-btn ${dis ? 'disabled' : ''}`} aria-disabled={dis}>
      <Icon.upload width="18" height="18" /> {label}
      <input type="file" accept=".xlsx,.xls,.csv" hidden disabled={dis} onChange={(e) => e.target.files[0] && onPick(e.target.files[0])} />
    </label>
  );

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Bulk upload</h1>
          <p className="page-sub">Many people, attendance or programs at once. Download a template, fill it in Excel, upload it here. You see every row before anything is saved.</p>
        </div>
      </div>
      {done && <div className="banner ok" style={{ marginBottom: 12 }}>{done}</div>}
      {dis && <div className="banner" style={{ marginBottom: 12 }}>You can see this page, but only leaders with the mark ability can upload.</div>}

      <Card title="1 · People and profiles" sub="Names and phone numbers, or full profiles. Use it for a new list, or for people who are not yet in the app. A name already in the app is skipped, or only its empty details are filled.">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button className="btn ghost" onClick={() => download(B.peopleTemplate(), 'Gaius_people_template.xlsx', 'People', B.PEOPLE_HOW)}>Download the people template</button>
          {fileBtn('Upload the filled people sheet', pickPeople)}
        </div>
        {pp && (
          <div style={{ marginTop: 12 }}>
            {pp.error ? <div className="banner err">{pp.error}</div> : <>
              <div className="chips" style={{ marginBottom: 8 }}>
                <label className="check"><input type="radio" name="pmode" checked={mode === 'skip'} onChange={() => setMode('skip')} /> Skip people already in the app</label>
                <label className="check"><input type="radio" name="pmode" checked={mode === 'fill'} onChange={() => setMode('fill')} /> Fill the empty details of people already in the app</label>
              </div>
              <Preview rows={pp.rows} columns={[
                { k: 'n', h: 'Name', f: (r) => r.data.name || '–' }, { k: 'c', h: 'Category', f: (r) => r.data.category || '–' },
                { k: 'p', h: 'Phone', f: (r) => r.data.phone || '–' }, { k: 'j', h: 'First Sunday', f: (r) => r.data.week_joined || '–' },
                { k: 'm', h: 'In the app', f: (r) => (r.match ? `Yes: ${r.match.name}` : 'New') },
              ]} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn lime" disabled={!perm.mark || busy === 'people' || !pp.rows.some((r) => !r.errors.length)} onClick={savePeople}>
                  {busy === 'people' ? 'Saving…' : 'Save the people'}</button>
                <button className="btn ghost" onClick={() => setPp(null)}>Cancel</button>
              </div>
            </>}
          </div>
        )}
      </Card>

      <Card title="2 · Attendance history" sub="One row per person and one column per Sunday. Mark P (present) or A (absent). Use it to load past Sundays, or a whole semester, at once.">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
          {semPick}
          <button className="btn ghost" onClick={() => download(B.attendanceTemplate(people, sundays), `Gaius_attendance_${sem.replace(/\s+/g, '_')}.xlsx`, 'Attendance', B.ATTENDANCE_HOW)}>
            Download the attendance template</button>
          {fileBtn('Upload the filled attendance sheet', pickAttendance)}
        </div>
        <p className="small muted">The template has every Sunday of {semLabel(sem)} and your current people. Sundays that are not in the sheet are left alone.</p>
        {at && (
          <div style={{ marginTop: 12 }}>
            {at.error ? <div className="banner err">{at.error}</div> : <>
              <Preview rows={at.rows} columns={[
                { k: 'n', h: 'Name', f: (r) => r.name || '–' }, { k: 'm', h: 'In the app', f: (r) => (r.match ? 'Yes' : 'New comer') },
                { k: 'c', h: 'Marked', f: (r) => Object.keys(r.marks).length + ' Sundays' },
              ]} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn lime" disabled={!perm.mark || busy === 'att' || !at.rows.some((r) => !r.errors.length)} onClick={saveAttendance}>
                  {busy === 'att' ? 'Saving…' : 'Save the attendance'}</button>
                <button className="btn ghost" onClick={() => setAt(null)}>Cancel</button>
              </div>
            </>}
          </div>
        )}
      </Card>

      <Card title="3 · Programs for the semester" sub="One row per Sunday with its program. Fill the six months at once. The semester plan (activities, budget, responsible) has its own template on the Plans page.">
        <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
          {semPick}
          <button className="btn ghost" onClick={() => download(B.programsTemplate(sundays), `Gaius_programs_${sem.replace(/\s+/g, '_')}.xlsx`, 'Programs', B.PROGRAM_HOW)}>
            Download the programs template</button>
          {fileBtn('Upload the filled programs sheet', pickPrograms)}
        </div>
        {pg && (
          <div style={{ marginTop: 12 }}>
            {pg.error ? <div className="banner err">{pg.error}</div> : <>
              <Preview rows={pg.rows} columns={[
                { k: 's', h: 'Sunday', f: (r) => r.data.sunday || '–' }, { k: 'k', h: 'Kind', f: (r) => r.data.kind || '–' },
                { k: 't', h: 'Topic', f: (r) => r.data.topic || '–' }, { k: 'm', h: 'Minister', f: (r) => r.data.minister || '–' },
                { k: 'b', h: 'Planned by', f: (r) => r.data.planned_by || '–' },
              ]} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn lime" disabled={!perm.mark || busy === 'prog' || !pg.rows.some((r) => !r.errors.length)} onClick={savePrograms}>
                  {busy === 'prog' ? 'Saving…' : 'Save the programs'}</button>
                <button className="btn ghost" onClick={() => setPg(null)}>Cancel</button>
              </div>
            </>}
          </div>
        )}
      </Card>
    </div>
  );
}

/* Contacts: names and phone numbers by group, ready to copy and share.
   Ordered by group, then by when each person registered (the latest last). Tick any people – not only
   neighbours – to copy just them. "Message" copies headings and numbered lines for WhatsApp or Telegram;
   "Spreadsheet" copies columns that paste into Excel. */
const regOf = (p) => p.week_joined || (p.created_at || '').slice(0, 10) || '';

export function ContactsSheet({ D, perm, onClose }) {
  const [picked, setPicked] = useState(['New Comer']);
  const [marked, setMarked] = useState(() => new Set());
  const [format, setFormat] = useState('message');
  const [msg, setMsg] = useState('');
  const showPhone = !!perm.profiles;

  // group order, then registration date (unknown first, latest last), then number
  const groups = B.CATS.filter((c) => picked.includes(c)).map((c) => ({
    cat: c,
    label: SHORT[c] || c,
    people: D.people.filter((p) => !p.archived && p.category === c)
      .sort((a, b) => regOf(a).localeCompare(regOf(b)) || (a.sn || 0) - (b.sn || 0)),
  })).filter((g) => g.people.length);
  const all = groups.flatMap((g) => g.people);
  const nMarked = all.filter((p) => marked.has(p.id)).length;

  const toggleCat = (c) => setPicked((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]));
  const toggle = (id) => setMarked((m) => { const n = new Set(m); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const markGroup = (g, on) => setMarked((m) => { const n = new Set(m); g.people.forEach((p) => (on ? n.add(p.id) : n.delete(p.id))); return n; });

  // the text for some groups, keeping only the people that pass `keep`
  function textOf(gs, keep = () => true) {
    const parts = gs.map((g) => ({ ...g, people: g.people.filter(keep) })).filter((g) => g.people.length);
    if (format === 'sheet') {
      const head = ['Name', ...(showPhone ? ['Phone'] : []), 'Group', 'Registered'];
      return [head, ...parts.flatMap((g) => g.people.map((p) => [p.name, ...(showPhone ? [p.phone || ''] : []), g.label, regOf(p)]))]
        .map((r) => r.join('\t')).join('\n');
    }
    return parts.map((g) => [`${g.label} (${g.people.length})`,
      ...g.people.map((p, i) => `${i + 1}. ${p.name}${showPhone && p.phone ? ` – ${p.phone}` : ''}`)].join('\n')).join('\n\n');
  }
  async function copy(text, count) {
    try { await navigator.clipboard.writeText(text); setMsg(`Copied ${count} ${count === 1 ? 'person' : 'people'}. Paste into ${format === 'sheet' ? 'Excel' : 'WhatsApp, Telegram or a message'}.`); }
    catch { setMsg('Could not copy here. Use the Excel download instead.'); }
  }
  async function excel() {
    const only = nMarked ? (p) => marked.has(p.id) : () => true;
    const x = await XLSX();
    const wb = x.utils.book_new();
    const head = ['Name', ...(showPhone ? ['Phone'] : []), 'Group', 'Registered'];
    const rows = groups.flatMap((g) => g.people.filter(only).map((p) => [p.name, ...(showPhone ? [p.phone || ''] : []), g.label, regOf(p)]));
    x.utils.book_append_sheet(wb, x.utils.aoa_to_sheet([head, ...rows]), 'Contacts');
    x.writeFile(wb, `Gaius_contacts_${groups.map((g) => g.label.replace(/\s+/g, '_')).join('-')}.xlsx`);
  }

  return (
    <Sheet title="Contacts" onClose={onClose}>
      <p className="small muted" style={{ marginTop: 0 }}>
        Pick the groups. People are listed by group, then by when they registered, the latest last. Tick people to copy only them.
      </p>
      <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 10 }}>
        {B.CATS.map((c) => (
          <label key={c} className="check"><input type="checkbox" checked={picked.includes(c)} onChange={() => toggleCat(c)} /> {SHORT[c] || c} ({D.people.filter((p) => !p.archived && p.category === c).length})</label>
        ))}
      </div>
      {!showPhone && <p className="small muted">Phone numbers are shown to leaders and HQ only.</p>}

      <div className="row" style={{ gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
        <span className="small muted">Copy as</span>
        <div className="seg">
          <button className={format === 'message' ? 'on' : ''} onClick={() => setFormat('message')}>Message</button>
          <button className={format === 'sheet' ? 'on' : ''} onClick={() => setFormat('sheet')}>Spreadsheet</button>
        </div>
        <span className="small" style={{ marginLeft: 'auto' }}><b>{all.length}</b> people · <b>{nMarked}</b> ticked</span>
      </div>

      <div className="contacts-list">
        {groups.length === 0 ? <div className="small muted" style={{ padding: 8 }}>Pick at least one group.</div> : groups.map((g) => {
          const allOn = g.people.every((p) => marked.has(p.id));
          return (
            <section key={g.cat} className="contacts-group">
              <div className="contacts-head">
                <b>{g.label} <span className="muted">({g.people.length})</span></b>
                <button className="link" onClick={() => markGroup(g, !allOn)}>{allOn ? 'Untick all' : 'Tick all'}</button>
                <button className="link" onClick={() => copy(textOf([g]), g.people.length)}>Copy this group</button>
              </div>
              {g.people.map((p, i) => (
                <label key={p.id} className={`contacts-row ${marked.has(p.id) ? 'on' : ''}`}>
                  <input type="checkbox" checked={marked.has(p.id)} onChange={() => toggle(p.id)} />
                  <span className="contacts-n">{i + 1}</span>
                  <span className="contacts-name">{p.name}</span>
                  {showPhone && <span className="contacts-phone">{p.phone || '–'}</span>}
                  <span className="contacts-reg">{regOf(p) || 'before records'}</span>
                </label>
              ))}
            </section>
          );
        })}
      </div>

      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
        <button className="btn lime" disabled={!nMarked} onClick={() => copy(textOf(groups, (p) => marked.has(p.id)), nMarked)}>Copy ticked ({nMarked})</button>
        <button className="btn ghost" disabled={!all.length} onClick={() => copy(textOf(groups), all.length)}>Copy all ({all.length})</button>
        <button className="btn ghost" disabled={!all.length} onClick={excel}>Download Excel{nMarked ? ' (ticked)' : ''}</button>
        {nMarked > 0 && <button className="link" onClick={() => setMarked(new Set())}>Clear ticks</button>}
      </div>
      {msg && <div className="banner ok" style={{ marginTop: 10 }}>{msg}</div>}
    </Sheet>
  );
}
