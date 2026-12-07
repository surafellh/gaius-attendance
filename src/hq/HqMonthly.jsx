import { useMemo, useState } from 'react';
import { Toolbar } from '../views/Shell';
import { etLabel, fmtGreg, monthOf, monthRange, addMonths, monthLabel, ET_MONTHS_AM } from '../lib/ethiopian';
import { toExcel, toPdf, tableText } from '../lib/exports';
import { trReport } from '../lib/i18n';
import { Icon } from '../views/common';
import { monthActivities, monthSummary, MONTH_TYPES, colorOf } from './hqData';
import { CenterTag } from './HqOverview';

const TYPE_LABEL = { sunday: 'Sunday program', plan: 'Department plan', event: 'Event', hq: 'HQ activity' };

/* the month's report for HQ as a download: the summary and every activity, grouped by center */
export function monthReport(rows, sum, month, byCenter) {
  const head = ['Date', 'Gregorian', 'Center', 'Type', 'Activity', 'Department', 'By / kind', 'Status', 'Notes'];
  const line = (r) => [etLabel(r.date) + (r.when ? ` (${r.when})` : ''), fmtGreg(r.date), r.c?.name || 'All centers', TYPE_LABEL[r.type], r.what, r.dept || '', r.by || '', r.status || '', r.note || ''];
  const body = [];
  if (byCenter) {
    for (const [name, list] of groupsOf(rows)) { body.push({ group: `${name} (${list.length})` }); list.forEach((r) => body.push(line(r))); }
  } else rows.forEach((r) => body.push(line(r)));
  return {
    title: `Gaius – activities in ${monthLabel(month)}`,
    file: `Gaius_activities_${monthLabel(month).replace(' ', '_')}`,
    sub: `${fmtGreg(monthRange(month)[0])} – ${fmtGreg(monthRange(month)[1])} · ${sum.length} center${sum.length === 1 ? '' : 's'} · Sunday programs, department plans, events and HQ activities`,
    sheets: [
      { name: 'Summary', head: ['Center', 'Sundays held', 'Average present', 'Programs written', 'Plans due', 'Done', 'Not done', 'Events'],
        body: sum.map((s) => [s.c.name, s.sundays, s.avg ?? '', s.programs, s.plans, s.done, s.notDone, s.events]) },
      { name: 'Activities', head, body },
    ],
  };
}

// rows by center, centers in order, then "All centers" (HQ events and activities for everyone)
function groupsOf(rows) {
  const m = new Map();
  for (const r of rows) { const k = r.c?.name || 'All centers'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return [...m.entries()].sort((a, b) => (a[0] === 'All centers') - (b[0] === 'All centers'));
}

export default function HqMonthly({ R, C, today }) {
  const [month, setMonth] = useState(() => monthOf(today));
  const [types, setTypes] = useState(() => Object.fromEntries(MONTH_TYPES.map(([k]) => [k, true])));
  const [byCenter, setByCenter] = useState(true);
  const [copied, setCopied] = useState('');
  const [from, to] = monthRange(month);
  const all = useMemo(() => monthActivities(R, C, month, today), [R, C, month, today]);
  const rows = all.filter((r) => types[r.type]);
  const sum = useMemo(() => monthSummary(C, all, month), [C, all, month]);
  const rep = () => monthReport(rows, sum, month, byCenter);
  const copy = async () => {
    const r = trReport(rep(), 'en');
    try { await navigator.clipboard.writeText(tableText(r.sheets[1])); setCopied('Copied – paste it into Excel, Sheets or Telegram.'); }
    catch { setCopied('The browser blocked copying – use PDF and its Copy table button.'); }
    setTimeout(() => setCopied(''), 3000);
  };

  const line = (r) => (
    <tr key={r.key}>
      <td className="mm-date"><b>{etLabel(r.date)}</b><span className="tiny muted">{fmtGreg(r.date)}{r.when ? ` · ${r.when}` : ''}</span></td>
      {!byCenter && <td>{r.c ? <CenterTag R={R} c={r.c} /> : <span className="small muted">All centers</span>}</td>}
      <td><span className={`mm-type ${r.type}`}>{TYPE_LABEL[r.type]}</span></td>
      <td className="mm-what">{r.what}{r.by && <span className="tiny muted">{r.by}</span>}</td>
      <td className="small">{r.dept}</td>
      <td><span className={`mm-status ${r.tone || ''}`}>{r.status}</span></td>
      <td className="small muted mm-note">{r.note}</td>
    </tr>
  );
  const cols = byCenter ? 6 : 7;

  return (
    <>
      <div className="month-bar">
        <button className="arrow" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><Icon.left /></button>
        <div className="current"><span className="w-main">{monthLabel(month)} <span className="am muted" style={{ fontWeight: 600 }}>{ET_MONTHS_AM[month.month]}</span></span><span className="w-sub">{fmtGreg(from)} – {fmtGreg(to)} · {rows.length} item{rows.length === 1 ? '' : 's'}</span></div>
        <button className="arrow" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><Icon.right /></button>
      </div>
      <Toolbar
        left={<>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {MONTH_TYPES.map(([k, l]) => <button key={k} className={`chipbtn ${types[k] ? 'on' : ''}`} aria-pressed={types[k]} onClick={() => setTypes({ ...types, [k]: !types[k] })}><span className={`mm-dot ${k}`} />{l}</button>)}
          </div>
          <div className="seg"><button className={byCenter ? 'on' : ''} onClick={() => setByCenter(true)}>By center</button><button className={!byCenter ? 'on' : ''} onClick={() => setByCenter(false)}>By date</button></div>
        </>}
        actions={[
          <button key="pdf" className="btn ghost" onClick={() => toPdf(rep())}><Icon.book width="18" height="18" /> PDF</button>,
          <button key="cp" className="btn ghost" onClick={copy}><Icon.copy width="18" height="18" /> Copy table</button>,
        ]}
        primary={<button className="btn lime" onClick={() => toExcel(rep())}><Icon.download width="18" height="18" /> Excel</button>} />
      {copied && <p className="banner ok" style={{ margin: '0 0 10px' }}>{copied}</p>}

      <section className="card flush">
        <div className="card-head pad"><div><div className="card-title">The month at a glance</div><div className="card-sub">Each center’s Sundays and how its department plans went this month.</div></div></div>
        <div style={{ overflowX: 'auto' }}>
          <table className="gtable hq-table">
            <thead><tr><th>Center</th><th className="num">Sundays held</th><th className="num">Average present</th><th className="num">Programs written</th><th className="num">Plans due</th><th className="num">Done</th><th className="num">Not done</th><th className="num">Events</th></tr></thead>
            <tbody>
              {sum.map((s) => (
                <tr key={s.c.id}>
                  <td><span className="dot" style={{ background: colorOf(R, s.c.id) }} /> <b>{s.c.name}</b></td>
                  <td className="num">{s.sundays}</td><td className="num">{s.avg ?? '–'}</td><td className="num">{s.programs}</td>
                  <td className="num">{s.plans}</td><td className="num" style={{ color: s.done ? 'var(--present)' : undefined }}>{s.done}</td>
                  <td className="num" style={{ color: s.notDone ? 'var(--absent)' : undefined }}>{s.notDone}</td><td className="num">{s.events}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card flush">
        <div className="card-head pad"><div><div className="card-title">Everything in {monthLabel(month)}</div><div className="card-sub">Sunday programs with how many came, department plans with done / not done and the reason, events and HQ activities.</div></div></div>
        {rows.length === 0 ? <p className="muted pad">Nothing recorded or planned for this month{all.length ? ' with these types' : ''}. Try another month.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table className="gtable left hq-table mm-table">
              <thead><tr><th>Date</th>{!byCenter && <th>Center</th>}<th>Type</th><th>Activity</th><th>Department</th><th>Status</th><th>Notes</th></tr></thead>
              <tbody>
                {byCenter ? groupsOf(rows).map(([name, list]) => [
                  <tr key={`g-${name}`} className="mm-group"><td colSpan={cols}>{name} <span className="muted small">· {list.length}</span></td></tr>,
                  ...list.map(line),
                ]) : rows.map(line)}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
