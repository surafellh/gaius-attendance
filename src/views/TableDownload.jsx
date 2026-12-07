import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toExcel, toPdf, tableText, downloadLang } from '../lib/exports';
import { trReport } from '../lib/i18n';
import { Sheet, Icon } from './common';

/* Download any table on screen: a button at the top right of the table's card.
   One tap: Excel, PDF or Copy – the table as it is on screen, as a clean table.
   "Columns & filters" picks the columns and keeps only some rows (one center, one group, a status…).
   The table is read from the page, so every table gets it without its own report code.
   A cell may say what to download with data-dl="…"; a row or column with data-dl-skip is left out;
   a row with data-dl-group="…" starts a section (e.g. a group or a center). */

const SKIP_TABLES = '.settings-grid, .access, .lang-table, .upload-table, .no-dl';
const clean = (s) => String(s ?? '').replace(/ /g, ' ').replace(/\s*\n+\s*/g, ' · ').replace(/\s+/g, ' ').replace(/^ · | · $/g, '').trim();

function cellValue(td) {
  if (td.hasAttribute('data-dl')) return td.getAttribute('data-dl');
  const fields = td.querySelectorAll('input, select, textarea');
  if (fields.length) {
    return clean([...fields].map((f) => {
      if (f.type === 'checkbox' || f.type === 'radio') return f.checked ? '✓' : '';
      if (f.tagName === 'SELECT') { const o = f.options[f.selectedIndex]; return o && o.value !== '' ? o.text : ''; }
      return f.value;
    }).filter(Boolean).join(' · '));
  }
  return clean(td.innerText);
}

const groupName = (t) => clean(t).replace(/\s*[·(]\s*\d+[^·]*$/, '').replace(/\s*[▸▾]\s*$/, '').trim();

/* the table → { name, head, rows: [{ cells } | { group }] } */
export function readTable(table, name = 'Table') {
  const headRows = [...(table.tHead?.rows || [])];
  const hr = headRows[headRows.length - 1];
  const head = [];
  const skipCol = [];
  if (hr) for (const th of hr.cells) for (let k = 0; k < (th.colSpan || 1); k++) { head.push(k ? '' : (th.getAttribute('data-dl') ?? clean(th.innerText))); skipCol.push(th.hasAttribute('data-dl-skip')); }
  const rows = [];
  for (const body of table.tBodies) for (const tr of body.rows) {
    if (tr.hasAttribute('data-dl-skip') || tr.offsetParent === null && tr.style.display === 'none') continue;
    if (tr.hasAttribute('data-dl-group')) { rows.push({ group: tr.getAttribute('data-dl-group') }); continue; }
    const cells = [...tr.cells];
    if (cells.length === 1 && (cells[0].colSpan || 1) > 1) {
      if (/muted|empty/.test(cells[0].className) || !clean(cells[0].innerText)) continue;
      rows.push({ group: groupName(cells[0].innerText) }); continue;
    }
    const vals = [];
    for (const td of cells) for (let k = 0; k < (td.colSpan || 1); k++) vals.push(k ? '' : cellValue(td));
    rows.push({ cells: vals });
  }
  const width = Math.max(head.length, ...rows.filter((r) => r.cells).map((r) => r.cells.length), 0);
  // columns worth keeping: not marked skip, and with a heading or some content (drops button-only columns)
  const keep = [];
  for (let i = 0; i < width; i++) {
    if (skipCol[i]) continue;
    if ((head[i] || '').trim() || rows.some((r) => r.cells && (r.cells[i] || '').trim())) keep.push(i);
  }
  return {
    name,
    head: keep.map((i, n) => head[i] || (n === 0 && /^\d+$/.test(rows.find((r) => r.cells)?.cells[i] || '') ? 'No' : `Column ${n + 1}`)),
    rows: rows.map((r) => (r.cells ? { cells: keep.map((i) => r.cells[i] ?? '') } : r)),
  };
}

function titleOf(scope) {
  return clean(scope.getAttribute?.('data-dl-title') || scope.querySelector('.card-title, h2, h3')?.innerText || document.querySelector('main .page-title')?.innerText || 'Table');
}
function tablesIn(scope) {
  return [...scope.querySelectorAll('table')].filter((t) => !t.closest(SKIP_TABLES) && !t.matches(SKIP_TABLES) && t.tBodies.length);
}

// columns that make sense to filter on: a few repeated values (center, group, type, status…)
function filterable(t) {
  const data = t.rows.filter((r) => r.cells);
  return t.head.map((h, i) => {
    const vals = [...new Set(data.map((r) => r.cells[i]).filter(Boolean))];
    return { i, h, vals: vals.sort((a, b) => a.localeCompare(b)) };
  }).filter((c) => c.vals.length >= 2 && c.vals.length <= 25 && c.vals.length < data.length
    && c.vals.reduce((n, v) => n + v.length, 0) / c.vals.length <= 28);   // not free text such as notes
}

function build(t, title, { cols, filters, groups, search }) {
  const q = search.trim().toLowerCase();
  const body = [];
  let group = null; let groupOn = true; let pendingGroup = null;
  for (const r of t.rows) {
    if (r.group) { group = r.group; groupOn = !groups || groups.includes(group); pendingGroup = r; continue; }
    if (!groupOn) continue;
    if (Object.entries(filters).some(([i, v]) => v && r.cells[i] !== v)) continue;
    if (q && !r.cells.join(' ').toLowerCase().includes(q)) continue;
    if (pendingGroup) { body.push({ group: pendingGroup.group }); pendingGroup = null; }
    // whole numbers go to Excel as numbers; phone numbers and codes with a leading 0 stay text
    body.push(cols.map((i) => { const v = r.cells[i]; return /^-?(0|[1-9]\d{0,8})(\.\d+)?$/.test(v) ? Number(v) : v; }));
  }
  const shown = body.filter(Array.isArray).length;
  const chosen = [
    ...Object.entries(filters).filter(([, v]) => v).map(([i, v]) => `${t.head[i]}: ${v}`),
    ...(groups ? [groups.join(', ')] : []), ...(q ? [`containing “${search.trim()}”`] : []),
  ];
  const today = new Date().toISOString().slice(0, 10);
  return {
    title: `Gaius – ${title}`,
    file: `Gaius_${title.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '').slice(0, 60)}_${today}`,
    sub: `${shown} row${shown === 1 ? '' : 's'}${chosen.length ? ` · ${chosen.join(' · ')}` : ''}`,
    sheets: [{ name: t.name.slice(0, 31) || 'Table', head: cols.map((i) => t.head[i]), body }],
  };
}

/* the button + its menu; scope = the element holding the table(s) (a card) */
export function DlButton({ scope, title: title0, className = '' }) {
  const [menu, setMenu] = useState(false);
  const [opts, setOpts] = useState(false);
  const [msg, setMsg] = useState('');
  const me = useRef(null);
  const el = () => (scope?.current || scope || me.current?.closest('[data-dl-scope], section.card, .card'));
  const read = () => {
    const s = el(); if (!s) return null;
    const title = title0 || titleOf(s);
    const ts = tablesIn(s).map((t, n, all) => readTable(t, all.length > 1 ? `${title} ${n + 1}` : title));
    return ts.length ? { title, tables: ts } : null;
  };
  useEffect(() => {
    if (!menu) return undefined;
    const off = (e) => { if (!me.current?.contains(e.target)) setMenu(false); };
    document.addEventListener('pointerdown', off);
    return () => document.removeEventListener('pointerdown', off);
  }, [menu]);
  const quick = async (kind) => {
    setMenu(false);
    const r = read(); if (!r) return;
    const t = r.tables[0];
    const rep = build(t, r.title, { cols: t.head.map((_, i) => i), filters: {}, groups: null, search: '' });
    await output(kind, rep, setMsg);
  };
  return (
    <span className={`tdl ${className}`} ref={me} data-dl-skip="">
      <button type="button" className="btn ghost small tdl-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} title="Download this table">
        <Icon.download width="16" height="16" /> <span className="tdl-label">Download</span>
      </button>
      {menu && (
        <div className="tdl-menu" role="menu">
          <button role="menuitem" onClick={() => quick('xlsx')}><Icon.grid width="16" height="16" /> Excel</button>
          <button role="menuitem" onClick={() => quick('pdf')}><Icon.book width="16" height="16" /> PDF</button>
          <button role="menuitem" onClick={() => quick('copy')}><Icon.copy width="16" height="16" /> Copy table</button>
          <hr />
          <button role="menuitem" onClick={() => { setMenu(false); setOpts(true); }}><Icon.settings width="16" height="16" /> Columns &amp; filters…</button>
        </div>
      )}
      {msg && <span className="tdl-msg" role="status">{msg}</span>}
      {opts && <Options data={read()} onClose={() => setOpts(false)} />}
    </span>
  );
}

async function output(kind, rep, setMsg) {
  const lang = downloadLang();
  if (kind === 'xlsx') return toExcel(rep, lang);
  if (kind === 'pdf') return toPdf(rep, lang);
  const sh = trReport(rep, lang).sheets[0];
  try { await navigator.clipboard.writeText(tableText({ ...sh, body: sh.body })); setMsg('Copied'); }
  catch { setMsg('Copy blocked – use PDF'); }
  setTimeout(() => setMsg(''), 2500);
}

function Options({ data, onClose }) {
  const [ti, setTi] = useState(0);
  const t = data?.tables[ti];
  const [cols, setCols] = useState(() => t?.head.map((_, i) => i) || []);
  const [filters, setFilters] = useState({});
  const [groups, setGroups] = useState(null);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');
  const fcols = useMemo(() => (t ? filterable(t) : []), [t]);
  const allGroups = useMemo(() => (t ? [...new Set(t.rows.filter((r) => r.group).map((r) => r.group))] : []), [t]);
  if (!t) return <Sheet title="Download" onClose={onClose}><p className="muted">There is no table here to download.</p></Sheet>;
  const rep = build(t, data.title, { cols, filters, groups, search });
  const n = rep.sheets[0].body.filter(Array.isArray).length;
  const toggleCol = (i) => setCols((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i].sort((a, b) => a - b)));
  const toggleGroup = (g) => setGroups((gs) => { const cur = gs || allGroups; const next = cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]; return next.length === allGroups.length ? null : next; });
  return (
    <Sheet title={`Download · ${data.title}`} onClose={onClose}>
      <div className="form tdl-opts">
        {data.tables.length > 1 && <label>Table<select value={ti} onChange={(e) => { const k = Number(e.target.value); setTi(k); setCols(data.tables[k].head.map((_, i) => i)); setFilters({}); setGroups(null); }}>
          {data.tables.map((x, k) => <option key={k} value={k}>{x.name}</option>)}</select></label>}
        <div className="form-section">Columns</div>
        <div className="tdl-cols">
          {t.head.map((h, i) => <label key={i} className="check"><input type="checkbox" checked={cols.includes(i)} onChange={() => toggleCol(i)} /> {h}</label>)}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="link small" onClick={() => setCols(t.head.map((_, i) => i))}>All columns</button>
          <button type="button" className="link small" onClick={() => setCols([])}>None</button>
        </div>
        <div className="form-section">Which rows</div>
        {allGroups.length > 1 && (
          <div className="chips" style={{ flexWrap: 'wrap' }} role="group" aria-label="Sections">
            <span className="small muted" style={{ alignSelf: 'center' }}>Sections – tap to leave one out:</span>
            {allGroups.map((g) => { const on = !groups || groups.includes(g); return <button key={g} type="button" className={`chipbtn ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => toggleGroup(g)}>{g}</button>; })}
          </div>
        )}
        {fcols.length > 0 && <div className="row2 tdl-filters">
          {fcols.map((c) => (
            <label key={c.i}>{c.h}<select value={filters[c.i] || ''} onChange={(e) => setFilters({ ...filters, [c.i]: e.target.value })}>
              <option value="">All</option>{c.vals.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          ))}
        </div>}
        <label>Rows containing<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. a name, a center, a phone" /></label>
        <p className="small muted" style={{ margin: 0 }}>{n} row{n === 1 ? '' : 's'} · {cols.length} column{cols.length === 1 ? '' : 's'}</p>
        <div className="row2">
          <button type="button" className="btn lime" disabled={!cols.length || !n} onClick={() => output('xlsx', rep, setMsg)}><Icon.grid width="18" height="18" /> Excel</button>
          <button type="button" className="btn ghost" disabled={!cols.length || !n} onClick={() => output('pdf', rep, setMsg)}><Icon.book width="18" height="18" /> PDF</button>
        </div>
        <button type="button" className="btn ghost" disabled={!cols.length || !n} onClick={() => output('copy', rep, setMsg)}><Icon.copy width="18" height="18" /> Copy table</button>
        {msg && <p className="banner ok" style={{ margin: 0 }}>{msg}</p>}
      </div>
    </Sheet>
  );
}

/* Puts a Download button in the head of every card on the page that holds a table.
   Cards that place their own button (data-dl-own) or opt out (no-dl) are left alone. */
export function AutoTableDownloads({ root }) {
  const [hosts, setHosts] = useState([]);
  useEffect(() => {
    const el = root.current; if (!el) return undefined;
    let timer = null;
    const scan = () => {
      const found = [];
      for (const card of el.querySelectorAll('section.card, div.card')) {
        if (card.matches('.no-dl') || card.querySelector('[data-dl-own]') || card.parentElement?.closest('section.card, div.card')) continue;
        if (!tablesIn(card).length) continue;
        const head = [...card.children].find((c) => c.classList.contains('card-head'));
        if (!head) continue;
        let host = [...head.children].find((c) => c.classList.contains('tdl-host'));
        if (!host) { host = document.createElement('span'); host.className = 'tdl-host'; head.appendChild(host); }
        found.push({ host, card });
      }
      setHosts((old) => (old.length === found.length && old.every((h, i) => h.host === found[i].host) ? old : found));
    };
    const obs = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(scan, 120); });
    obs.observe(el, { childList: true, subtree: true });
    scan();
    return () => { obs.disconnect(); clearTimeout(timer); };
  }, [root]);
  return hosts.map(({ host, card }, i) => createPortal(<DlButton scope={card} />, host, `dl-${i}`));
}
