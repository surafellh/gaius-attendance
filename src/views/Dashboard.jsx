import { useMemo, useState, cloneElement, Fragment } from 'react';
import { DEFAULT_CONFIG } from '../lib/config';
import { etLabel, fmtGreg, toEthiopian, ET_MONTHS, ET_MONTHS_AM, semesterOf, semNo, semYear, monthOf, monthRange, monthLabel, addMonths, semesterStart, semesterEnd, semName } from '../lib/ethiopian';
import { pct, readiness, RULES, FOLLOWED, dropCount } from '../lib/stats';
import { WeekPicker, Meter, Delta, CAT_COLOR, Initials, Icon, PeriodPicker, periodOf } from './common';
import { StackedBars, RateLines } from './Charts';
import { meetingInfo, whenText } from './Meeting';

/* bars: everyone who came, by group (new comers and informal members each as one group) */
const BAR_KEYS = ['Leader', 'Senior Leader', 'Member', 'Informal', 'New Comer'];
const BAR_LABELS = { 'Leader': 'Leaders', 'Senior Leader': 'Senior leaders', 'Member': 'Members', 'Informal': 'Informal members', 'New Comer': 'New comers' };
const barKey = (r) => (r.category === 'Active Informal Member' || r.category === 'Inactive Informal Member' ? 'Informal' : r.category);
const RANK_GROUPS = [['Member', 'Members'], ['Leader', 'Leaders'], ['Active Informal Member', 'Informal members'], ['New Comer', 'New comers']];

export default function Dashboard({ idx, summaries, latest, week, setWeek, calInfo, progBy, D, personBy, openPerson, go, today, perm, config }) {
  const sel = week || latest;
  const [period, setPeriod] = useState(() => ({ kind: 'sem', no: semNo(semesterOf(sel)), year: semYear(semesterOf(sel)) }));
  const P = periodOf(period);
  const [hidden, setHidden] = useState(() => new Set());
  const hq = perm.hqView;   // HQ lens: leaders, members and informal members; no new comer names or statuses
  const [rankGroup, setRankGroup] = useState('Member');
  const [rankDir, setRankDir] = useState('top');
  const [ncView, setNcView] = useState('since');
  const [expanded, setExpanded] = useState(false);
  const [ov, setOv] = useState({});             // a card's own period, overriding the page period
  const Pf = (card) => (ov[card] ? periodOf({ ...ov[card], year: ov[card].year ?? period.year }) : P);
  // what this dashboard shows: the Settings page (Dashboard), in the current mode
  const cfg = config || DEFAULT_CONFIG;
  const mode = perm.studio ? 'studio' : 'simple';
  const cardOn = (k) => { const c = cfg.dash.find((x) => x.key === k); return c ? !!c[mode] || (hq && k === 'promising') : true; };
  const order = (k) => cfg.dash.findIndex((x) => x.key === k);
  const slot = (k, el) => (cardOn(k) ? cloneElement(el, { style: { ...(el.props.style || {}), order: order(k) } }) : null);
  const cardPeriod = (card) => !cardOn('periods') ? null : <CardPeriod value={ov[card]} year={period.year} pageLabel={P.label} onChange={(v) => setOv((o) => ({ ...o, [card]: v }))} />;
  const weeksOf = (Pc) => idx.held.filter((s) => s >= Pc.from && s <= Pc.to);

  const heldIdx = idx.held.indexOf(sel);
  const prevS = heldIdx > 0 ? idx.held[heldIdx - 1] : null;
  const cur = summaries[sel];
  const prev = prevS ? summaries[prevS] : null;
  const years = useMemo(() => [...new Set([...idx.held.map((s) => toEthiopian(s).year), toEthiopian(today).year])].sort((a, b) => b - a), [idx.held, today]);

  const weeks = useMemo(() => idx.held.filter((s) => s >= P.from && s <= P.to), [idx.held, P.from, P.to]);
  const PB = Pf('bars'), bWeeks = weeksOf(PB), PL = Pf('rate'), lWeeks = weeksOf(PL);
  const avgPresent = bWeeks.length ? bWeeks.reduce((n, s) => n + summaries[s].present, 0) / bWeeks.length : null;
  const coreRates = lWeeks.map((s) => summaries[s].rate).filter((v) => v != null);
  const avgCore = coreRates.length ? coreRates.reduce((a, b) => a + b, 0) / coreRates.length : null;
  const pick = (s) => setWeek(s === latest ? null : s);

  const rateWeeks = lWeeks.map((s) => ({ sunday: s, note: noteOf(progBy[s]), values: { rate: summaries[s].rate, members: summaries[s].memberRate, leaders: summaries[s].leaderRate } }));
  const barWeeks = bWeeks.map((s) => {
    const v = {};
    for (const r of idx.bySunday[s] || []) if (r.status === 'Present') { const k = barKey(r); v[k] = (v[k] || 0) + 1; }
    return { sunday: s, values: v, note: noteOf(progBy[s]) };
  });

  const rows = idx.bySunday[sel] || [];
  const dropped = dropCount(idx, personBy, sel, (r) => !hq || FOLLOWED.includes(r.category));
  const firstTimers = D.people.filter((p) => p.week_joined === sel).length;

  // new comers in the period
  const PN = Pf('nc');
  const pipeline = useMemo(() => {
    const P = PN, weeks = weeksOf(PN);
    const inP = (d) => d && d >= P.from && d <= P.to;
    const first = D.people.filter((p) => inP(p.week_joined) && p.week_joined <= sel);
    const cameBack = first.filter((p) => weeks.some((s) => s > p.week_joined && idx.byPerson[p.id]?.[s]?.status === 'Present'));
    const ncRows = rows.filter((r) => r.category === 'New Comer' && r.active);
    const ready = ncRows.map((r) => personBy[r.person_id]).filter(Boolean).filter((p) => readiness(p, idx.byPerson[p.id], idx.held, sel).ready);
    const becameMembers = D.history.filter((h) => h.category === 'Member' && inP(h.since) && h.note !== 'from sheet').length;
    // promising (the shared rule: enough Sundays, a good rate since the first visit, not missing 4+ now)
    const isPromising = (p) => !p.archived && p.category === 'New Comer' && readiness(p, idx.byPerson[p.id], idx.held, sel).promising;
    const rate = (p) => readiness(p, idx.byPerson[p.id], idx.held, sel).sinceRate || 0;
    const byRate = (a, b) => rate(b) - rate(a);
    const promisingFirst = first.filter(isPromising).sort(byRate);
    const promisingAll = D.people.filter(isPromising).sort(byRate);
    return { first: first.length, cameBack: cameBack.length, activeNow: ncRows.length, ready, becameMembers, promisingFirst, promisingAll };
  }, [idx, D.people, D.history, PN.from, PN.to, sel, rows, personBy]); // eslint-disable-line

  // month by month inside the period
  const PM = Pf('months');
  const months = useMemo(() => {
    const m = new Map();
    for (const s of weeksOf(PM)) { const e = toEthiopian(s); const k = `${e.year}-${e.month}`; if (!m.has(k)) m.set(k, { k, name: ET_MONTHS[e.month], am: ET_MONTHS_AM[e.month], list: [] }); m.get(k).list.push(s); }
    return [...m.values()].map((x) => {
      const r = x.list.map((s) => summaries[s].rate).filter((v) => v != null);
      return { ...x, present: x.list.reduce((n, s) => n + summaries[s].present, 0) / x.list.length, rate: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null };
    });
  }, [PM.from, PM.to, idx.held, summaries]); // eslint-disable-line

  // ranking over the period
  const isNC = rankGroup === 'New Comer';
  const PR = Pf('rank');
  const ranked = useMemo(() => {
    const P = PR, weeks = weeksOf(PR);
    const last = weeks.filter((s) => s <= sel).pop() || weeks[weeks.length - 1];
    if (!last) return { list: [], tooNew: [] };
    const list = (idx.bySunday[last] || []).filter((r) => personBy[r.person_id] && (isNC ? r.category === 'New Comer' && r.active : r.category === rankGroup)).map((r) => {
      const p = personBy[r.person_id];
      const marks = idx.byPerson[p.id] || {};
      if (isNC) {
        const x = readiness(p, marks, idx.held, last, P.from);
        const score = ncView === 'since' ? x.sinceRate : x.periodRate;
        const sub = ncView === 'since'
          ? `${x.sincePresent} of ${x.weeksIn} Sundays since ${x.first ? etLabel(x.first) : 'first visit'} · ${x.sixDone ? '6 months reached' : `6 months on ${etLabel(x.sixEnd, true)}`}`
          : `${x.periodPresent} of ${x.periodHeld} Sundays from ${etLabel(P.from)}${x.first > P.from ? ` (joined ${etLabel(x.first)})` : ''}`;
        return { p, score, sub, ready: x.ready, six: x.sixDone, weeks: x.weeksIn };
      }
      const held = weeks.filter((s) => s <= last && marks[s]?.status);
      const present = held.filter((s) => marks[s].status === 'Present').length;
      return { p, score: held.length ? present / held.length : null, sub: `${present} of ${held.length} Sundays · ${P.label}` };
    }).filter((x) => x.score != null);
    const tooNew = isNC && ncView === 'since' ? list.filter((x) => x.weeks < 4) : [];
    const main = list.filter((x) => !tooNew.includes(x))
      .sort((a, b) => (rankDir === 'top' ? b.score - a.score : a.score - b.score) || (b.weeks || 0) - (a.weeks || 0) || a.p.name.localeCompare(b.p.name));
    return { list: main, tooNew };
  }, [idx, sel, personBy, rankGroup, rankDir, isNC, ncView, PR.from, PR.to, PR.label]); // eslint-disable-line

  // programs inside the period
  // programs: one month at a time (this month first) or the whole semester
  const [progView, setProgView] = useState(() => ({ all: false, month: monthOf(idx.held.filter((d) => d <= today).pop() || today) }));  // the month of the latest Sunday
  const PP = progView.all ? (() => { const sm = semesterOf(today > sel ? sel : today); return { from: semesterStart(sm), to: semesterEnd(sm), label: semName(sm) }; })()
    : (() => { const [a, b] = monthRange(progView.month); return { from: a, to: b, label: monthLabel(progView.month) }; })();
  const progWeeks = useMemo(() => {
    const P = PP, weeks = weeksOf(PP);
    const extra = Object.keys(progBy).filter((d) => d >= P.from && d <= P.to && d <= today && !idx.heldSet.has(d));
    return [...new Set([...weeks, ...extra])].sort().reverse();
  }, [progBy, PP.from, PP.to, idx.heldSet, idx.held, today]); // eslint-disable-line

  if (!cur) return <div className="page"><div className="card empty">No attendance recorded yet. Start on the Attendance page.</div></div>;
  // first tap shows only that group; further taps add or remove groups
  const toggle = (k) => setHidden((h) => {
    if (h.size === 0) return new Set(BAR_KEYS.filter((x) => x !== k));
    const n = new Set(h); n.has(k) ? n.delete(k) : n.add(k);
    return n.size === BAR_KEYS.length ? new Set() : n;
  });
  const leaders = cur.byCat.Leader, members = cur.byCat.Member;
  const shown = expanded ? ranked.list : ranked.list.slice(0, 8);

  // change since the Sunday before, for the tiles that have "vs last week" ticked (Settings → Dashboard)
  const dOn = (k) => cfg.tiles.find((t) => t.key === k)?.delta;
  const pL = prev?.byCat.Leader, pM = prev?.byCat.Member;
  const prevFirst = prevS ? D.people.filter((p) => p.week_joined === prevS).length : null;
  const vs = (k, d) => (dOn(k) && prev ? <><Delta d={d} /> vs last week · </> : null);
  const TILE = {
    rate: <Kpi label="Leaders & members rate" val={<>{pct(cur.rate)}<small>{cur.countedPresent}/{cur.counted}</small></>} foot={dOn('rate') ? <><Delta d={prev && prev.rate != null && cur.rate != null ? (cur.rate - prev.rate) * 100 : null} suffix=" pts" /> vs last week</> : `${cur.countedPresent} of ${cur.counted} came`} />,
    leaders: <Kpi label="Leaders" color={CAT_COLOR.Leader} val={<>{leaders.present}<small>/{leaders.total}</small></>} foot={<>{vs('leaders', pL && leaders.present - pL.present)}{pct(cur.leaderRate)} came</>} />,
    members: <Kpi label="Members" color={CAT_COLOR.Member} val={<>{members.present}<small>/{members.total}</small></>} foot={<>{vs('members', pM && members.present - pM.present)}{pct(cur.memberRate)} came</>} />,
    informalnc: <Kpi label="Informal & new comers" color={CAT_COLOR['New Comer']} val={cur.informal + cur.newComers} foot={<>{vs('informalnc', prev && cur.informal + cur.newComers - prev.informal - prev.newComers)}{cur.informal} informal · {cur.newComers} new · {firstTimers} first time</>} />,
    informal: <Kpi label="Informal members" color={CAT_COLOR['Active Informal Member']} val={cur.informal} foot={<>{vs('informal', prev && cur.informal - prev.informal)}present</>} />,
    others: <Kpi label="Others" color={CAT_COLOR['New Comer']} val={cur.present - leaders.present - members.present - cur.informal} foot={<>{vs('others', prev && (cur.present - leaders.present - members.present - cur.informal) - (prev.present - pL.present - pM.present - prev.informal))}senior leaders &amp; new comers</>} />,
    firsttime: <Kpi label="First-time comers" color="var(--lime-strong)" val={firstTimers} foot={<>{vs('firsttime', prevFirst != null && firstTimers - prevFirst)}came for the first time on {etLabel(sel)}</>} />,
    needcall: (
      <button className="kpi" onClick={() => go(hq ? 'attendance' : 'calls')} style={{ cursor: 'pointer' }}>
        <span className="kpi-label"><span className="dot" style={{ background: 'var(--absent)' }} />Need a call</span>
        <span className="kpi-val">{dropped}</span>
        <span className="kpi-foot">{hq ? 'leaders, members & informal · came last week, missed this one' : 'came last week, missed this one ›'}</span>
      </button>
    ),
  };

  return (
    <div className="page">
      <section className="dash-bar">
        <div className="dash-bar-left">
          <WeekPicker value={week} latest={latest} onChange={setWeek} held={idx.held} info={calInfo} allowLatest />
          {week && <button className="chip-back" onClick={() => setWeek(null)}>Viewing {etLabel(sel)} · back to latest <Icon.x width="14" height="14" /></button>}
        </div>
      </section>
      <div className="period-float">
        <span className="pf-label">Charts &amp; lists for</span>
        <PeriodPicker value={period} onChange={(v) => { setPeriod(v); setExpanded(false); }} years={years} />
        <b className="pf-now">{P.label}</b>
      </div>

      {perm.meetingBanner && <Reminders D={D} today={today} go={go} />}

      {cardOn('kpis') && <section className="kpis" aria-label={`Summary for ${etLabel(sel, true)}`}>
        <div className="kpi hero">
          <span className="kpi-label">Total present · {etLabel(sel)}</span>
          <span className="kpi-val">{cur.present}</span>
          <span className="kpi-foot"><Delta d={prev ? cur.present - prev.present : null} /> vs last week</span>
        </div>
        {cfg.tiles.filter((t) => t[hq ? 'hq' : 'center']).map((t) => <Fragment key={t.key}>{TILE[t.key]}</Fragment>)}
      </section>}

      <div className="dash-grid">
        {slot('bars', <section className="card span2">
          <div className="card-head">
            <div>
              <div className="card-title">Who came each Sunday · {PB.label}</div>
              <div className="card-sub">Average {avgPresent != null ? avgPresent.toFixed(1) : '–'} people over {bWeeks.length} Sundays. Tap a bar to see that Sunday. Tap a group to show only it; tap more to add them.</div>
            </div>
            {cardPeriod('bars')}
          </div>
          {bWeeks.length ? <StackedBars weeks={barWeeks} keys={BAR_KEYS} labels={BAR_LABELS} hidden={hidden} selected={sel} onSelect={pick} /> : <p className="muted small">No Sundays recorded in this period.</p>}
          <div className="legend">
            {BAR_KEYS.map((k) => (
              <button key={k} className={hidden.has(k) ? 'off' : ''} onClick={() => toggle(k)} aria-pressed={!hidden.has(k)}>
                <span className="dot" style={{ background: CAT_COLOR[k] }} />{BAR_LABELS[k]}
              </button>
            ))}
            {hidden.size > 0 && <button className="legend-all" onClick={() => setHidden(new Set())}>Show all</button>}
          </div>
        </section>)}

        {slot('rate', <section className="card span2">
          <div className="card-head">
            <div>
              <div className="card-title">Leaders & members rate</div>
              <div className="card-sub">The groups with a fixed list. Average {pct(avgCore)} in {PL.label}. Informal members and new comers are counted above, not rated.</div>
            </div>
            {cardPeriod('rate')}
          </div>
          {lWeeks.length > 0 && <RateLines weeks={rateWeeks} selected={sel} onSelect={pick} series={[
            { key: 'rate', label: 'Leaders & members', color: 'var(--lime-strong)', width: 3 },
            { key: 'members', label: 'Members', color: 'var(--c-member)' },
            { key: 'leaders', label: 'Leaders', color: 'var(--c-leader)', dash: '5 4' },
          ]} />}
          <div className="legend">
            <span className="lg"><i className="ln" style={{ background: 'var(--lime-strong)' }} />Leaders & members</span>
            <span className="lg"><i className="ln" style={{ background: 'var(--c-member)' }} />Members</span>
            <span className="lg"><i className="ln" style={{ background: 'var(--c-leader)' }} />Leaders</span>
          </div>
        </section>)}

        {slot('compare', <Compare idx={idx} summaries={summaries} D={D} hq={hq} today={today} />)}

        {slot('groups', <section className="card">
          <div className="card-head"><div><div className="card-title">Groups on {etLabel(sel)}</div><div className="card-sub">Compared with the 4 Sundays before.</div></div></div>
          <table className="gtable">
            <thead><tr><th>Group</th><th>Came</th><th>Rate</th><th>4-wk avg</th></tr></thead>
            <tbody>
              {[['Leader', 'Leaders', true], ['Member', 'Members', true], ['Senior Leader', 'Senior leaders'], ['Active Informal Member', 'Active informal'], ['Inactive Informal Member', 'Inactive informal'], ['New Comer', 'New comers']].map(([k, l, rated]) => {
                const c = cur.byCat[k];
                const prev4 = idx.held.slice(Math.max(0, heldIdx - 4), heldIdx).map((s) => summaries[s].byCat[k]);
                const avg4 = prev4.length ? prev4.reduce((n, x) => n + (rated ? (x.total ? x.present / x.total : 0) : x.present), 0) / prev4.length : null;
                const r = c.total ? c.present / c.total : null;
                return (
                  <tr key={k}>
                    <td><span className="row" style={{ gap: 6 }}><span className="dot" style={{ background: CAT_COLOR[k] }} />{l}</span></td>
                    <td className="num">{rated ? `${c.present}/${c.total}` : c.present}</td>
                    <td className="num">{rated ? <><span className="bar-inline"><span style={{ width: `${(r || 0) * 100}%` }} /></span>{pct(r)}</> : <span className="faint">–</span>}</td>
                    <td className="num">{avg4 == null ? '–' : rated ? <>{pct(avg4)} <Delta d={r != null ? (r - avg4) * 100 : null} /></> : <>{avg4.toFixed(1)} <Delta d={c.present - avg4} /></>}</td>
                  </tr>
                );
              })}
              <tr className="total"><td>Total present</td><td className="num">{cur.present}</td><td className="num">{pct(cur.rate)}<span className="tiny muted"> L+M</span></td><td /></tr>
            </tbody>
          </table>
        </section>)}

        {slot('newcomers', <section className="card">
          <div className="card-head"><div><div className="card-title">New comers · {PN.label}</div><div className="card-sub">Ready = {RULES.readyMonths} months since the first visit and at least {Math.round(RULES.readyRate * 100)}% since then. Leaders still decide.</div></div>{cardPeriod('nc')}</div>
          <div className="funnel">
            {[['First-time visitors', pipeline.first], ['Came back again', pipeline.cameBack], ['Active new comers now', pipeline.activeNow], ['Promising – of these first-timers', pipeline.promisingFirst.length], ['Promising – all new comers', pipeline.promisingAll.length], ['Ready for membership', pipeline.ready.length], ['Became members', pipeline.becameMembers]].map(([l, n], i, arr) => (
              <div className="funnel-row" key={l}>
                <span>{l}</span>
                <span className="funnel-track"><span style={{ width: `${(n / Math.max(1, ...arr.map((a) => a[1]))) * 100}%`, opacity: 1 - i * 0.12 }} /></span>
                <b className="num">{n}</b>
              </div>
            ))}
          </div>
          {!hq && [['Promising – first came in ' + PN.label, pipeline.promisingFirst], ['Promising – all new comers', pipeline.promisingAll], ['Ready for membership', pipeline.ready]].filter(([, l]) => l.length).map(([t, l]) => (
            <details key={t} className="nc-names" open={t.startsWith('Ready')}>
              <summary className="small"><b>{t}</b> · {l.length}</summary>
              <div className="chips" style={{ marginTop: 6 }}>
                {l.map((p) => { const why = t.startsWith('Promising') ? readiness(p, idx.byPerson[p.id], idx.held, sel).promisingWhy : ''; return <button key={p.id} className="chipbtn" title={why} onClick={() => openPerson(p.id)}>{p.name}{why ? <span className="muted tiny"> · {why}</span> : null}</button>; })}
              </div>
            </details>
          ))}
          <p className="tiny muted" style={{ margin: '8px 0 0' }}>Promising = a new comer, active or not, who came {Math.round(RULES.promisingRate * 100)}%+ of the Sundays since their first visit (after at least {RULES.minSundays} Sundays) or of their last 12 Sundays, and is not missing 4+ in a row now. Missing 4 in a row earlier does not exclude anyone.</p>
        </section>)}

        {slot('programs', <section className="card">
          <div className="card-head"><div><div className="card-title">Programs · {PP.label}</div><div className="card-sub">{progWeeks.filter((s) => progBy[s]?.kind && progBy[s].kind !== 'No meeting').length} programs recorded.</div></div></div>
          <div className="card-nav">
            <button className="icon-btn" disabled={progView.all} onClick={() => setProgView({ ...progView, month: addMonths(progView.month, -1) })} aria-label="Previous month"><Icon.left width="18" height="18" /></button>
            <button className="btn ghost small" disabled={progView.all} onClick={() => setProgView({ all: false, month: monthOf(idx.held.filter((d) => d <= today).pop() || today) })} title="Back to this month">{monthLabel(progView.month)}</button>
            <button className="icon-btn" disabled={progView.all} onClick={() => setProgView({ ...progView, month: addMonths(progView.month, 1) })} aria-label="Next month"><Icon.right width="18" height="18" /></button>
            <div className="seg" style={{ marginLeft: 'auto' }}><button className={!progView.all ? 'on' : ''} onClick={() => setProgView({ ...progView, all: false })}>Month</button><button className={progView.all ? 'on' : ''} onClick={() => setProgView({ ...progView, all: true })}>Semester</button></div>
          </div>
          {progWeeks.length === 0 && <p className="muted small">No Sundays in {PP.label} yet.</p>}
          <ul className="prog-list card-scroll">
            {progWeeks.map((s) => {
              const p = progBy[s]; const e = toEthiopian(s);
              return (
                <li className="prog-item" key={s}>
                  <span className="prog-date"><small>{ET_MONTHS[e.month].slice(0, 3)}</small><b>{e.day}</b></span>
                  <span style={{ minWidth: 0 }}>
                    <span className="prog-title">{p?.kind ? <><span className={`tag ${p.kind === 'No meeting' ? 'bad' : 'lime'}`}>{p.kind}</span> <span className="am">{p.topic || ''}</span></> : <span className="faint">No program recorded</span>}</span>
                    <span className="prog-meta" style={{ display: 'block' }}>{[p?.minister && `by ${p.minister}`, p?.planned_by && `${p.planned_by} plan`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="num" style={{ textAlign: 'right' }}>{summaries[s] ? <><b>{summaries[s].present}</b><span className="tiny muted" style={{ display: 'block' }}>present</span></> : <span className="tiny muted">–</span>}</span>
                </li>
              );
            })}
          </ul>
        </section>)}

        {slot('months', <section className="card">
          <div className="card-head"><div><div className="card-title">Month by month</div><div className="card-sub">Average per Sunday in {PM.label}.</div></div>{cardPeriod('months')}</div>
          <table className="gtable">
            <thead><tr><th>Month</th><th className="hide-sm">Sundays</th><th>Total present</th><th>L+M rate</th></tr></thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.k}>
                  <td>{m.name} <span className="am muted tiny hide-sm">{m.am}</span></td>
                  <td className="num hide-sm">{m.list.length}</td>
                  <td className="num">{m.present.toFixed(1)}</td>
                  <td className="num">{pct(m.rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>)}

        {slot('ranking', <section className="card span2">
          <div className="card-head">
            <div>
              <div className="card-title">{isNC ? (ncView === 'since' ? 'New comers since they joined' : 'Membership review') : rankDir === 'top' ? 'Most faithful' : 'Needs encouragement'} · {PR.label}</div>
              <div className="card-sub">{isNC
                ? (ncView === 'since' ? 'Weekly follow-up: each person from their own first Sunday. Fewer than 4 Sundays is too early to rank.'
                  : `For deciding membership: every Sunday from ${etLabel(PR.from)} counts, so someone who joined late can't outrank someone who came all along.`)
                : 'Present ÷ Sundays they were on the list in this period.'}</div>
            </div>
            {cardPeriod('rank')}
            <div className="seg">
              <button className={rankDir === 'top' ? 'on' : ''} onClick={() => setRankDir('top')}>Top</button>
              <button className={rankDir === 'bottom' ? 'on' : ''} onClick={() => setRankDir('bottom')}>Lowest</button>
            </div>
          </div>
          <div className="rank-tools">
            <div className="chips" style={{ flexWrap: 'wrap' }}>
              {RANK_GROUPS.filter(([k]) => !hq || ['Member', 'Leader'].includes(k)).map(([k, l]) => <button key={k} className={`chipbtn ${rankGroup === k ? 'on' : ''}`} onClick={() => { setRankGroup(k); setExpanded(false); }}>{l}</button>)}
            </div>
            {isNC && (
              <div className="seg">
                <button className={ncView === 'since' ? 'on' : ''} onClick={() => setNcView('since')}>Since joining</button>
                <button className={ncView === 'review' ? 'on' : ''} onClick={() => setNcView('review')}>Membership review</button>
              </div>
            )}
          </div>
          {ranked.list.length === 0 && <p className="muted small">Nobody to rank for this period.</p>}
          <ol className={`rank-list ${expanded ? "card-scroll" : ""}`}>
            {shown.map(({ p, score, sub, ready, six }, i) => (
              <li key={p.id} className="rank-item" onClick={() => openPerson(p.id)}>
                <span className="rank-pos">{i + 1}</span>
                <span className="row" style={{ minWidth: 0 }}>
                  <Initials name={p.name} category={p.category} />
                  <span className="rank-name">{p.name}{ready ? <span className="tag ok" style={{ marginLeft: 6 }}>ready</span> : six ? <span className="tag lime" style={{ marginLeft: 6 }}>6 months</span> : null}<small>{sub}</small></span>
                </span>
                <Meter v={score} color={rankDir === 'top' ? 'var(--present)' : 'var(--absent)'} />
              </li>
            ))}
          </ol>
          {ranked.list.length > 8 && <button className="btn ghost wide" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${ranked.list.length}`}</button>}
          {ranked.tooNew.length > 0 && <p className="small muted" style={{ marginTop: 10 }}>Too early to rank (under 4 Sundays): {ranked.tooNew.map((x) => x.p.name).join(', ')}</p>}
        </section>)}
        {slot('promising', <Promising idx={idx} rows={rows} personBy={personBy} sel={sel} />)}
      </div>
      <p className="muted tiny">Each Sunday keeps the group people had on that day, so past numbers don't change later. {fmtGreg(sel)}.</p>
    </div>
  );
}

function Kpi({ label, val, foot, color }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{color && <span className="dot" style={{ background: color }} />}{label}</span>
      <span className="kpi-val">{val}</span>
      <span className="kpi-foot">{foot}</span>
    </div>
  );
}
const noteOf = (p) => (p?.kind ? `${p.kind}${p.topic ? ': ' + p.topic : ''}${p.minister ? ' – ' + p.minister : ''}` : null);

function Reminders({ D, today, go }) {
  if (!D.p2) return null;
  const m = meetingInfo(D.center, today);
  const openItems = D.agenda.filter((a) => a.status === 'open' && (a.center_id || 1) === (D.center?.id || 1)).length;
  const next = D.events.filter((e) => (e.ends_on || e.starts_on) >= today && (e.center_id == null || e.center_id === D.center?.id))
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
  return (
    <div className="dash-reminders">
      <button onClick={() => go('meeting')}>
        <span className="ic"><Icon.list /></span>
        <span className="pinfo"><span className="pname">Leaders’ meeting {whenText(m.inDays)} · {m.time}</span><span className="pmeta">{etLabel(m.next, true)} · {openItems} open agenda item{openItems === 1 ? '' : 's'}</span></span>
      </button>
      {next && (
        <button onClick={() => go('calendar')}>
          <span className="ic"><Icon.cal /></span>
          <span className="pinfo"><span className="pname am">{next.title}</span><span className="pmeta">{etLabel(next.starts_on, true)} · {whenText(Math.max(0, Math.round((Date.parse(next.starts_on) - Date.parse(today)) / 864e5)))}{next.location ? ` · ${next.location}` : ''}</span></span>
        </button>
      )}
    </div>
  );
}

/* a card's own period: "Same as page" or a semester / the year / a month of the page year */
function CardPeriod({ value, year, pageLabel, onChange }) {
  const v = !value ? '' : value.kind === 'sem' ? `s${value.no}` : value.kind === 'year' ? 'y' : `m${value.month}`;
  return (
    <select className={`small-select card-period ${value ? 'on' : ''}`} value={v} aria-label="Period for this card"
      onChange={(e) => { const x = e.target.value; onChange(!x ? null : x[0] === 's' ? { kind: 'sem', no: Number(x.slice(1)), year } : x === 'y' ? { kind: 'year', year } : { kind: 'month', month: Number(x.slice(1)), year }); }}>
      <option value="">Same as page ({pageLabel})</option>
      <option value="s1">Semester 1 · {year}</option><option value="s2">Semester 2 · {year}</option><option value="y">Year {year}</option>
      {ET_MONTHS.map((m, i) => <option key={m} value={`m${i}`}>{m} {year}</option>)}
    </select>
  );
}

/* HQ: the new comers coming most faithfully since their first visit – the members of tomorrow */
function Promising({ idx, rows, personBy, sel, style }) {
  const list = rows.filter((r) => r.category === 'New Comer' && personBy[r.person_id]).map((r) => {
    const p = personBy[r.person_id];
    const x = readiness(p, idx.byPerson[p.id] || {}, idx.held, sel);
    return { p, x };
  }).filter(({ x }) => x.promising).sort((a, b) => b.x.sinceRate - a.x.sinceRate || b.x.weeksIn - a.x.weeksIn).slice(0, 6);
  return (
    <section className="card" style={style}>
      <div className="card-head"><div><div className="card-title">Promising members</div><div className="card-sub">New comers (active or not) who came {Math.round(RULES.promisingRate * 100)}%+ of the Sundays since their first visit (after at least {RULES.minSundays} Sundays) or of their last 12 Sundays, and are not missing 4+ in a row now.</div></div></div>
      {list.length === 0 ? <p className="muted small">No new comers meet the promising rule yet.</p> : (
        <ol className="rank-list">
          {list.map(({ p, x }, i) => (
            <li key={p.id} className="rank-item">
              <span className="rank-pos">{i + 1}</span>
              <span className="row" style={{ minWidth: 0 }}><Initials name={p.name} category="New Comer" /><span className="rank-name">{p.name}{x.ready && <span className="tag ok" style={{ marginLeft: 6 }}>ready</span>}<small>{x.sincePresent} of {x.weeksIn} Sundays since {etLabel(x.first)}</small></span></span>
              <Meter v={x.sinceRate} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/* a month against the month before: pick any month (this month first) */
function Compare({ idx, summaries, D, hq, today, style }) {
  const months = useMemo(() => {
    const seen = new Map();
    for (const s of [...idx.held, today]) { const m = monthOf(s); seen.set(`${m.year}-${m.month}`, m); }
    return [...seen.values()].sort((x, y) => y.year - x.year || y.month - x.month);
  }, [idx.held, today]);
  const [pick, setPick] = useState(() => { const last = idx.held.filter((s) => s <= today).pop(); const m = monthOf(last || today); return `${m.year}-${m.month}`; });
  const [yy, mm] = pick.split('-').map(Number);
  const A = { year: yy, month: mm }, B = addMonths(A, -1);
  const stats = (M) => {
    const [from, to] = monthRange(M);
    const weeks = idx.held.filter((s) => s >= from && s <= to);
    const w = weeks.map((s) => summaries[s]);
    const avg = (f) => { const v = w.map(f).filter((x) => x != null); return v.length ? v.reduce((a2, b2) => a2 + b2, 0) / v.length : null; };
    const inX = (d) => d && d >= from && d <= to;
    return {
      n: weeks.length, present: avg((x) => x.present), rate: avg((x) => x.rate), leaders: avg((x) => x.byCat.Leader.present), members: avg((x) => x.byCat.Member.present),
      informal: avg((x) => x.informal), best: w.length ? Math.max(...w.map((x) => x.present)) : null,
      first: D.people.filter((p) => inX(p.week_joined)).length, became: D.history.filter((h) => h.category === 'Member' && inX(h.since) && h.note !== 'from sheet').length,
    };
  };
  const a = stats(A), b = stats(B);
  const f1 = (v) => (v == null ? '–' : v.toFixed(1));
  const rows = [
    ['Sundays held', a.n, b.n, (v) => v, false, true],
    ['Average present', a.present, b.present, f1],
    ['Leaders (avg present)', a.leaders, b.leaders, f1],
    ['Members (avg present)', a.members, b.members, f1],
    ['Informal members (avg)', a.informal, b.informal, f1],
    ['Leaders & members rate', a.rate, b.rate, pct, true],
    ['Highest Sunday', a.best, b.best, (v) => v ?? '–'],
    ['First-time comers', a.first, b.first, (v) => v],
    ...(hq ? [] : [['Became members', a.became, b.became, (v) => v]]),
  ];
  return (
    <section className="card span2" style={style}>
      <div className="card-head"><div><div className="card-title">Month to month · {monthLabel(A)} / {monthLabel(B)}</div>
        <div className="card-sub">Averages per Sunday. Pick another month to compare it with the month before.</div></div>
        <select className="small-select" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Month to compare">
          {months.map((m) => <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>{monthLabel(m)}</option>)}
        </select>
      </div>
      {!b.n && <p className="muted small">No Sundays recorded in {monthLabel(B)} – nothing to compare with.</p>}
      <div style={{ overflowX: 'auto' }}>
        <table className="gtable compare">
          <thead><tr><th /><th>{monthLabel(A)}</th><th>{monthLabel(B)}</th><th>Change</th></tr></thead>
          <tbody>{rows.map(([l, x, y, fmt, isRate, plain]) => (
            <tr key={l}><td>{l}</td><td className="num"><b>{fmt(x)}</b></td><td className="num muted">{fmt(y)}</td>
              <td className="num">{!plain && x != null && y != null && b.n ? <Delta d={isRate ? (x - y) * 100 : x - y} suffix={isRate ? ' pts' : ''} /> : <span className="faint">–</span>}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
