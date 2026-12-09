import { useEffect, useMemo, useState } from 'react';
import { forecastNext } from '../lib/forecast';
import { etLabel, fmtGreg, toEthiopian } from '../lib/ethiopian';
import { SHORT } from '../lib/stats';
import { Icon, Initials, MiniDots, telLink } from './common';
import { DlButton } from './TableDownload';

const r0 = (x) => Math.round(x);
const pc = (x) => `${Math.round(x * 100)}%`;
const sgn = (f) => `${f >= 1 ? '+' : '−'}${Math.abs(Math.round((f - 1) * 100))}%`;

/* the forecast is worked out after the page has appeared, so the Sunday sheet is never kept waiting */
export function useForecast({ idx, D, latest, today, progBy }) {
  const [fc, setFc] = useState(null);
  useEffect(() => {
    if (idx.held.length < 4) { setFc(null); return undefined; }
    const id = setTimeout(() => {
      try { setFc(forecastNext(idx, D.people, latest, today, { progBy })); } catch (e) { console.error('forecast', e); setFc(null); }
    }, 40);
    return () => clearTimeout(id);
  }, [idx, D.people, latest, today, progBy]);
  return fc;
}

/* the short version, for the Calls page: the number, and what calls could add */
export function ForecastStrip({ fc, go }) {
  if (!fc) return null;
  return (
    <section className="card fc-strip">
      <div className="fc-strip-num"><b>{r0(fc.point)}</b><span>expected on {etLabel(fc.next)}<br /><span className="muted">likely {fc.low}–{fc.high}</span></span></div>
      <p className="small" style={{ margin: 0 }}>
        Came last Sunday: <b>{fc.came.length}</b>, about <b>{r0(fc.cameExpected)}</b> of them again ·
        away: <b>{fc.away.length}</b>, about <b>{r0(fc.awayExpected)}</b> back ·
        first-timers: about <b>{fc.f.firstTimers.toFixed(1)}</b>. Every one you call back is one more than the forecast.
        {go && <> <button className="link small" onClick={go}>The coming Sundays and who to call</button></>}
      </p>
    </section>
  );
}

/* every new comer seen in the last 3 months with their own chance for next Sunday – to reach them before it */
const BANDS = [
  { key: 'mid', label: 'Could go either way', note: 'a call or visit this week can make the difference', test: (c) => c >= 0.3 && c < 0.7 },
  { key: 'low', label: 'Not likely to come', note: 'they are drifting – a call from the person who invited them helps most', test: (c) => c < 0.3 },
  { key: 'high', label: 'Likely to come', note: 'a short welcome message keeps them coming', test: (c) => c >= 0.7 },
];
export function NewcomerOutlook({ fc, openPerson, act = {} }) {
  const [band, setBand] = useState('mid');
  if (!fc || !fc.newcomers.length) return null;
  const by = Object.fromEntries(BANDS.map((b) => [b.key, fc.newcomers.filter((r) => b.test(r.chance))]));
  const cur = BANDS.find((b) => b.key === band);
  const list = band === 'high' ? [...by.high].sort((a, b) => a.chance - b.chance) : band === 'low' ? [...by.low].sort((a, b) => b.chance - a.chance) : by.mid;
  return (
    <section className="card">
      <div className="card-head"><div>
        <div className="card-title">New comers before {etLabel(fc.next)}</div>
        <div className="card-sub">Each new comer seen in the last 3 months, with their own chance of coming next Sunday – whether they came last Sunday or not. Reach them before Sunday, not after they miss.</div>
      </div></div>
      <div className="chips" style={{ flexWrap: 'wrap', marginBottom: 6 }}>
        {BANDS.map((b) => <button key={b.key} className={`chipbtn ${band === b.key ? 'on' : ''}`} aria-pressed={band === b.key} onClick={() => setBand(b.key)}>{b.label} <span className="muted">{by[b.key].length}</span></button>)}
      </div>
      <p className="small muted" style={{ margin: '0 0 6px' }}>{cur.label}: {cur.note}.</p>
      {list.length === 0 ? <p className="muted small">Nobody here this week.</p> : list.map((r) => {
        return (
          <div className="list-row" key={r.p.id}>
            <Initials name={r.p.name} category="New Comer" />
            <button className="pinfo" onClick={() => openPerson?.(r.p.id)}>
              <span className="pname">{r.p.name}</span>
              <span className="pmeta">
                <span className={`tag ${r.chance >= 0.7 ? 'ok' : r.chance < 0.3 ? 'bad' : ''}`}>{pc(r.chance)} chance</span>
                <span>{r.a === 0 ? 'came last Sunday' : `missed ${r.a} in a row`}</span>
                <span>came {r.visits} time{r.visits === 1 ? '' : 's'}</span>
                <MiniDots statuses={r.dots} />
              </span>
              <span className="pmeta inviter">{r.p.invited_by ? <>Invited by <b>{r.p.invited_by}</b></> : 'Inviter not recorded'}{r.p.phone ? ` · ${r.p.phone}` : ''}</span>
            </button>
            <CallButton p={r.p} sunday={act.latest} row={act.idx?.byPerson[r.p.id]?.[act.latest]} saveMark={act.saveMark} canMark={act.canMark} />
          </div>
        );
      })}
    </section>
  );
}

/* Call from the app: the phone opens, and when they come back the app asks how it went.
   Answered → ticks "called"; no answer → noted, so the next person tries again. Nothing is ticked by the click alone. */
export function CallButton({ p, sunday, row, saveMark, canMark = true }) {
  const [ask, setAsk] = useState(false);
  const tel = telLink(p.phone);
  if (!tel) return <span className="icon-btn" style={{ opacity: .3 }} title="No phone number"><Icon.phone /></span>;
  const done = (result) => {
    setAsk(false);
    if (!result || !saveMark || !canMark) return;
    saveMark(p.id, sunday, { call_result: result, call_at: new Date().toISOString(), ...(result === 'answered' ? { called: true } : {}) });
  };
  const state = row?.call_result === 'no_answer' ? 'no answer' : row?.called ? 'called' : '';
  return (
    <span className="callbtn">
      {state && <span className={`tag ${state === 'called' ? 'ok' : 'bad'}`}>{state}</span>}
      <a className="icon-btn call" href={tel} aria-label={`Call ${p.name}`} onClick={() => setTimeout(() => setAsk(true), 600)}><Icon.phone /></a>
      {ask && (
        <span className="call-ask" role="dialog" aria-label={`How did the call to ${p.name} go?`}>
          <span className="small">Did you reach {p.name.split(' ')[0]}?</span>
          <button className="btn lime small" onClick={() => done('answered')}>Yes, we talked</button>
          <button className="btn ghost small" onClick={() => done('no_answer')}>No answer</button>
          <button className="link small" onClick={() => done(null)}>Didn’t call</button>
        </span>
      )}
    </span>
  );
}

/* last Sundays as they were (grey), the coming ones as forecast (green dot, band = likely range) */
function Chart({ history, weeks }) {
  const pts = [...history.map((h) => ({ t: h.t, n: h.n })), ...weeks.map((w) => (w.none ? { t: w.t, none: true } : { t: w.t, n: w.point, low: w.low, high: w.high, f: true }))];
  const W = 640; const H = 190; const L = 30; const R = 8; const T = 10; const B = 30;
  const top = Math.max(10, ...pts.map((p) => p.high ?? p.n ?? 0));
  const ymax = Math.ceil((top * 1.08) / 10) * 10;
  const x = (i) => L + ((i + 0.5) * (W - L - R)) / pts.length;
  const y = (v) => T + (H - T - B) * (1 - v / ymax);
  const bw = Math.min(26, ((W - L - R) / pts.length) * 0.56);
  const line = pts.map((p, i) => (p.f ? `${x(i)},${y(p.n)}` : null)).filter(Boolean).join(' ');
  const ticks = [0, 0.5, 1].map((k) => Math.round(ymax * k));
  return (
    <svg className="fc-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Attendance on the last Sundays and the forecast for the coming ones">
      {ticks.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="fc-grid" /><text x={L - 5} y={y(v) + 3} className="fc-tick" textAnchor="end">{v}</text></g>)}
      {pts.map((p, i) => {
        const e = toEthiopian(p.t);
        return (
          <g key={p.t}>
            {!p.f && !p.none && <rect x={x(i) - bw / 2} y={y(p.n)} width={bw} height={y(0) - y(p.n)} rx="3" className="fc-bar" />}
            {p.f && <rect x={x(i) - bw / 2} y={y(p.high)} width={bw} height={Math.max(2, y(p.low) - y(p.high))} rx="3" className="fc-band" />}
            {p.none && <text x={x(i)} y={y(0) - 6} className="fc-tick" textAnchor="middle">no meeting</text>}
            <text x={x(i)} y={H - 16} className="fc-tick" textAnchor="middle">{e.day}</text>
            {(i === 0 || toEthiopian(pts[i - 1].t).month !== e.month) && <text x={x(i)} y={H - 4} className="fc-tick fc-mon" textAnchor="middle">{etLabel(p.t).split(' ')[0]}</text>}
          </g>
        );
      })}
      <polyline points={line} className="fc-line" />
      {pts.map((p, i) => p.f && <circle key={p.t} cx={x(i)} cy={y(p.n)} r="4" className="fc-dot" />)}
      <line x1={x(history.length - 1) + (W - L - R) / pts.length / 2} x2={x(history.length - 1) + (W - L - R) / pts.length / 2} y1={T} y2={H - B} className="fc-now" />
    </svg>
  );
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}

/* who to call first: the people who are away, the likeliest to come back at the top */
function CallList({ fc, openPerson, act = {} }) {
  const list = fc.away;
  const [n, setN] = useState(10);
  const [sel, setSel] = useState(() => new Set());
  const [msg, setMsg] = useState('');
  const key = list.map((r) => r.p.id).join();
  useEffect(() => { setSel(new Set()); }, [key]);
  const top = (k) => setSel(new Set(list.slice(0, Math.max(0, k)).map((r) => r.p.id)));
  const toggle = (id) => setSel((s) => { const x = new Set(s); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const chosen = list.filter((r) => sel.has(r.p.id));
  async function copy() {
    const text = chosen.map((r) => `${list.indexOf(r) + 1}. ${r.p.name}${r.p.phone ? ` – ${r.p.phone}` : ''}`).join('\n');
    setMsg((await copyText(text)) ? `Copied ${chosen.length} name${chosen.length === 1 ? '' : 's'}` : 'Copy was blocked – use Download');
    setTimeout(() => setMsg(''), 2600);
  }
  if (!list.length) return <p className="small muted">Nobody is away right now.</p>;
  return (
    <div data-dl-scope="" data-dl-title={`People to call – before ${etLabel(fc.next, true)}`}>
      <div className="fc-callbar">
        <label className="fc-top">Select the top
          <input type="number" inputMode="numeric" min="1" max={list.length} value={n} onChange={(e) => setN(Math.max(1, Math.min(list.length, Number(e.target.value) || 1)))} aria-label="How many to select" />
        </label>
        <button className="btn ghost small" onClick={() => top(n)}>Select</button>
        {[5, 10, 20].filter((k) => k < list.length).map((k) => <button key={k} className="chipbtn" onClick={() => { setN(k); top(k); }}>Top {k}</button>)}
        <button className="chipbtn" onClick={() => { setN(list.length); top(list.length); }}>All {list.length}</button>
        {chosen.length > 0 && <button className="link small" onClick={() => setSel(new Set())}>Clear</button>}
        <span className="fc-callbar-r">
          <button className="btn lime small" disabled={!chosen.length} onClick={copy}><Icon.copy width="16" height="16" /> Copy {chosen.length || ''} selected</button>
          <span className="tdl-bar" data-dl-own=""><DlButton /></span>
        </span>
      </div>
      {msg && <p className="tdl-msg small" role="status" style={{ margin: '0 0 6px' }}>{msg}</p>}
      <div className="fc-scroll">
        <table className="gtable left fc-calls">
          <thead><tr>
            <th data-dl-skip="" className="fc-chk"><span className="sr-only">Select</span></th>
            <th>#</th><th>Name</th><th>Group</th><th>Phone</th><th className="num">Away for</th><th className="num">Came in last 12</th><th className="num" data-dl="Chance of coming (%)">Chance</th><th data-dl="Call">Call</th>
          </tr></thead>
          <tbody>
            {list.map((r, i) => {
              const tel = telLink(r.p.phone);
              return (
                <tr key={r.p.id} className={sel.has(r.p.id) ? 'fc-sel' : ''}>
                  <td className="fc-chk"><input type="checkbox" checked={sel.has(r.p.id)} onChange={() => toggle(r.p.id)} aria-label={`Select ${r.p.name}`} /></td>
                  <td>{i + 1}</td>
                  <td data-dl={r.p.name}><button className="link" onClick={() => openPerson && openPerson(r.p.id)}>{r.p.name}</button></td>
                  <td>{SHORT[r.p.category] || r.p.category}</td>
                  <td data-dl={r.p.phone || ''}>{tel ? <a href={tel}>{r.p.phone}</a> : <span className="faint">{r.p.phone || '–'}</span>}</td>
                  <td className="num" data-dl={r.a}>{r.a} Sunday{r.a > 1 ? 's' : ''}</td>
                  <td className="num" data-dl={`${r.cameOf[0]} of ${r.cameOf[1]}`}>{r.cameOf[0]} of {r.cameOf[1]}</td>
                  <td className="num" data-dl={Math.round(r.chance * 100)}><b>{pc(r.chance)}</b></td>
                  <td data-dl={(() => { const m = act.idx?.byPerson[r.p.id]?.[act.latest]; return m?.call_result === 'no_answer' ? 'no answer' : m?.called ? 'called' : ''; })()}><CallButton p={r.p} sunday={act.latest} row={act.idx?.byPerson[r.p.id]?.[act.latest]} saveMark={act.saveMark} canMark={act.canMark} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* the forecast on the Attendance page: one line when closed, everything when open */
export function ForecastPanel({ fc, openPerson, page = false, act = {} }) {
  const [open0, setOpen] = useState(false);
  const open = page || open0;
  const real = useMemo(() => (fc ? fc.weeks.filter((w) => !w.none) : []), [fc]);
  if (!fc) return null;
  const f = fc.f;
  return (
    <section className="card fc-panel" data-dl-own="">
      <button className="fc-head" onClick={() => !page && setOpen(!open)} aria-expanded={open} disabled={page}>
        <span className="fc-num">{r0(fc.point)}</span>
        <span className="fc-head-t">
          <b>Forecast · {etLabel(fc.next, true)}</b>
          <small>likely {fc.low}–{fc.high} · last Sunday {fc.last} · {page ? `the next ${real.length} Sundays below` : open ? 'tap to close' : `see the next ${real.length} Sundays and who to call`}</small>
        </span>
        {!page && <span className="fc-caret" aria-hidden="true">{open ? '▾' : '▸'}</span>}
      </button>
      {open && (
        <div className="fc-body">
          <Chart history={fc.history} weeks={fc.weeks} />
          <p className="tiny muted" style={{ margin: '0 0 10px' }}>Grey bars: how many came. Green dots: forecast, with the likely range as a band. Likely = 2 Sundays in 3 fall inside. The range gets wider the further ahead it looks, which is why it only looks 3 Sundays ahead – the coming Sunday is the one to act on.</p>

          <div data-dl-scope="" data-dl-title="Forecast – coming Sundays">
            <div className="tdl-bar" data-dl-own=""><DlButton /></div>
            <div style={{ overflowX: 'auto' }}>
              <table className="gtable left">
                <thead><tr><th>Sunday</th><th>Program</th><th className="num">Expected</th><th className="num">Likely (2 in 3)</th><th className="num">Almost surely (9 in 10)</th><th>What moves it</th></tr></thead>
                <tbody>
                  {fc.weeks.map((w) => (
                    <tr key={w.t}>
                      <td data-dl={`${etLabel(w.t, true)} (${fmtGreg(w.t)})`}>{etLabel(w.t)} <span className="muted tiny">{fmtGreg(w.t)}</span></td>
                      <td>{w.program || <span className="faint">not planned</span>}</td>
                      {w.none
                        ? <td className="num" colSpan={4} data-dl="No meeting">No meeting planned</td>
                        : <>
                          <td className="num" data-dl={r0(w.point)}><b>{r0(w.point)}</b></td>
                          <td className="num" data-dl={`${w.low}–${w.high}`}><b>{w.low}–{w.high}</b></td>
                          <td className="num muted" data-dl={`${w.wideLow}–${w.wideHigh}`}>{w.wideLow}–{w.wideHigh}</td>
                          <td className="small" data-dl={[w.hol && `${w.hol.name} celebration${w.hol.n ? ` ${sgn(w.hol.factor)}` : ''}`, w.kind && `${w.kind.kind} ${sgn(w.kind.factor)}`, Math.abs(w.season - 1) >= 0.02 && `time of year ${sgn(w.season)}`].filter(Boolean).join(', ')}>
                            {w.hol && <span className="tag ok" title={w.hol.n ? `From ${w.hol.n} past celebration Sunday${w.hol.n === 1 ? '' : 's'}` : 'No past celebration Sunday recorded yet – no change until there is one'}>{w.hol.name} celebration{w.hol.n ? ` ${sgn(w.hol.factor)}` : ''}</span>}
                            {w.kind && <span className="tag sun">{w.kind.kind} {sgn(w.kind.factor)}</span>}
                            {Math.abs(w.season - 1) >= 0.02 && <span className="tag sun">time of year {sgn(w.season)}</span>}
                          </td>
                        </>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="small" style={{ margin: '12px 0 4px' }}>
            <b>{etLabel(fc.next)} by group:</b>{' '}
            {f.byGroup.map((g) => `${g.label} ${r0(g.expected)}`).join(' · ')} · first-time visitors {f.firstTimers.toFixed(1)}
          </p>

          <div className="fc-call">
            <div>Came last Sunday: <b>{fc.came.length}</b> people – each has their own chance of coming again; about <b>{r0(fc.cameExpected)}</b> expected.</div>
            <div><b>{fc.away.length} people missed last Sunday.</b> Going by how often people like them come back, about {r0(fc.awayExpected)} of them will come this Sunday on their own – that {r0(fc.awayExpected)} is already inside the forecast of {r0(fc.point)}. Every extra one you bring back with a call is above the forecast. The list below starts with those most likely to come.</div>
            {fc.call.known ? (
              <div>
                <b>What calls did here:</b> people called after missing a Sunday came back {fc.call.odds >= 1.1 ? `${fc.call.odds.toFixed(1)} times as likely (in odds)` : fc.call.odds <= 0.9 ? 'less often' : 'about as often'} as similar people not called ({fc.call.n} calls ticked so far){fc.call.odds < 1.1 ? ' – calls often go to the hardest cases, so this can hide their effect; keep ticking them' : ''}.
                {fc.call.gain > 0.5 && <> Calling the {fc.call.notCalled} not yet called could add about <b>+{r0(fc.call.gain)}</b>. Tick “called” on the Calls page and the forecast goes up.</>}
              </div>
            ) : <div className="muted">When you call someone, record it (phone button → “Yes, we talked”, or the tick on Calls). Once about 15 calls are recorded, the forecast can see how many more people come back after a call here, and include it.</div>}
          </div>
          <CallList fc={fc} openPerson={openPerson} act={act} />

          <details className="fc-how">
            <summary>How it’s worked out, and how well it did</summary>
            <ul className="small">
              <li><b>Each person has a chance of coming.</b> It is learned from this center’s last 6 months: how long they have been away, how often they came in their last 12 and 26 Sundays, how long they have been around, and their group. Looking further ahead, the chance is carried forward week by week, so a quiet week does not simply repeat – people come back, or drift away, as people like them did.</li>
              <li><b>First-time visitors</b> arrive at the usual pace and some of them keep coming.</li>
              <li><b>The weekly numbers</b> are followed too (their level and direction, with the direction fading out). The two views are blended; each gets the weight it earned on the past Sundays ({pc(fc.weight)} on the people view for the next Sunday).</li>
              <li><b>Planned program and time of year.</b> Sundays of the planned kind that usually draw more or fewer people, and how this time of year went last year (it needs about a year of records), adjust the number.</li>
              <li><b>The range</b> (likely = 2 Sundays in 3; almost surely = 9 in 10) is how far off it was, after correcting any steady lean, at each distance, when the same method forecast past Sundays from the data before them. Rain, holidays, exams and special events can still move the real number, and so can your calls.</li>
            </ul>
            {fc.compare.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <p className="small" style={{ margin: '8px 0 4px' }}><b>On past Sundays</b> – how many people off, on average (lower is better):</p>
                <table className="gtable">
                  <thead><tr><th>Looking</th><th className="num">This forecast</th><th className="num">Same as last Sunday</th><th className="num">Average of last 4</th><th className="num">Tested on</th></tr></thead>
                  <tbody>{fc.compare.map((c) => <tr key={c.h}><td>{c.h === 1 ? '1 Sunday ahead' : `${c.h} Sundays ahead`}</td><td className="num"><b>{c.method.toFixed(1)}</b></td><td className="num">{c.last.toFixed(1)}</td><td className="num">{c.avg4.toFixed(1)}</td><td className="num">{c.n} forecasts</td></tr>)}</tbody>
                </table>
              </div>
            )}
            {fc.tests.length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <p className="small" style={{ margin: '10px 0 4px' }}><b>The last Sundays, forecast one Sunday ahead:</b></p>
                <table className="gtable">
                  <thead><tr><th>Sunday</th><th className="num">Forecast</th><th className="num">Came</th><th className="num">Off by</th></tr></thead>
                  <tbody>{fc.tests.slice(-8).map((x) => <tr key={x.t}><td>{etLabel(x.t)}</td><td className="num">{r0(x.forecast)}</td><td className="num">{x.actual}</td><td className="num" style={{ color: Math.abs(x.err) > (fc.mae || 0) * 1.5 ? 'var(--absent)' : undefined }}>{x.err > 0 ? '+' : ''}{r0(x.err)}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </details>
        </div>
      )}
    </section>
  );
}

/* the Forecast tab (Attendance › Forecast): the coming Sundays, each new comer's chance, who to call first */
export default function ForecastPage({ idx, D, latest, today, progBy, openPerson, saveMark, perm }) {
  const fc = useForecast({ idx, D, latest, today, progBy });
  const act = { idx, latest, saveMark, canMark: !!perm?.mark };
  if (!fc) return <section className="card"><p className="muted">Working out the forecast… It needs at least 8 Sundays of attendance.</p></section>;
  return (
    <>
      <NewcomerOutlook fc={fc} openPerson={openPerson} act={act} />
      <ForecastPanel fc={fc} openPerson={openPerson} page act={act} />
      {fc.knownAway?.length > 0 && (
        <section className="card">
          <div className="card-title">Known to be away</div>
          <p className="small muted" style={{ margin: '2px 0 8px' }}>Left out of the forecast until the date set on their profile.</p>
          {fc.knownAway.map((x) => <div key={x.p.id} className="small">{x.p.name} – until {etLabel(x.until)}{x.note ? ` · ${x.note}` : ''}</div>)}
        </section>
      )}
    </>
  );
}
