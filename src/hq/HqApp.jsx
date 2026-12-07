import { HelpButton } from '../views/Help';
import Shell from '../views/Shell';
import { hqTree, locate } from '../lib/nav';
import { useMemo, useState } from 'react';
import { semesterOf, semNo, semYear, addDays, semesterStart } from '../lib/ethiopian';
import { roleName } from '../lib/roles';
import { undo, redo, useUndo } from '../lib/undo';
import { Icon, Sheet } from '../views/common';
import Dashboard from '../views/Dashboard';
import PersonSheet from '../views/Person';
import Messages from '../views/Messages';
import AccountPanel from '../views/Account';
import Admin from '../views/Admin';
import { MyLanguage } from '../views/LangPicker';
import HqOverview from './HqOverview';
import HqAttendance from './HqAttendance';
import HqPeople from './HqPeople';
import HqPlans from './HqPlans';
import HqFinance from './HqFinance';
import { allCenters, agenda, colorOf } from './hqData';
import ExportSheet from '../views/ExportSheet';
import { centerCtx } from '../lib/scope';


/* The HQ side: its own app. Every center at once – no switching – plus HQ's own plans and activities.
   HQ-only accounts always land here; accounts with a center role and an HQ role (and the admin) switch sides. */
export default function HqApp({ L = () => 'en', myLang, setMyLang, R, today, profile, realProfile, perm, reload, setError, error, loading, Logo, onCenterSide, viewAs, setViewAs, studio, setMode }) {
  const [tab, setTab] = useState('overview');
  const [subs, setSubs] = useState({});
  const [centerOpen, setCenterOpen] = useState(null);
  const [person, setPerson] = useState(null);          // { cid, id }
  const [menu, setMenu] = useState(false);
  const [toast, setToast] = useState('');
  const [week, setWeek] = useState(null);
  const [exporting, setExporting] = useState(null);   // { cid } – a center's downloads
  const [period, setPeriod] = useState(() => ({ kind: 'sem', no: semNo(semesterOf(today)), year: semYear(semesterOf(today)) }));
  const U = useUndo();
  // focus: pick one or more centers and every HQ page shows only them (none picked = all centers)
  const [focus, setFocusState] = useState(() => { try { return JSON.parse(localStorage.getItem('gaius-hq-focus') || '[]'); } catch { return []; } });
  const setFocus = (f) => { setFocusState(f); try { localStorage.setItem('gaius-hq-focus', JSON.stringify(f)); } catch { /* private mode */ } };
  const live = focus.filter((id) => R.centers.some((c) => c.id === id));
  const RF = useMemo(() => (live.length ? { ...R, centers: R.centers.filter((c) => live.includes(c.id)) } : R), [R, live.join()]); // eslint-disable-line
  const C = useMemo(() => allCenters(RF, today), [RF, today]);
  const upcoming = useMemo(() => agenda(RF, today, addDays(today, 30)), [RF, today]);
  const hqPerm = { ...perm, hqView: true, switchCenter: true, studio: false };
  const adminCtx = C[0] ? { ...C[0], perm, profile, reload, setError, config: R.config, today, semStart: today, L } : null;
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2200); };
  const doUndo = async (fn, w) => { try { const l = await fn(); if (l) flash(`${w}: ${l}`); } catch (e) { setError(`Couldn’t ${w.toLowerCase()}: ${e.message}`); } };
  const go = (k, s) => { if (s) setSubs((m) => ({ ...m, [k]: s })); setTab(k); setCenterOpen(null); window.scrollTo(0, 0); };
  const openCenter = (id) => { setCenterOpen(id); setWeek(null); window.scrollTo(0, 0); };
  const openPerson = (cid, id) => setPerson({ cid, id });
  const unreadOf = (cid) => (R.messages || []).filter((m) => !m.from_hq && (cid == null || m.center_id === cid) && !(R.reads || []).some((x) => x.message_id === m.id && x.user_id === realProfile.user_id)).length;
  const unread = unreadOf(null);
  const initials = (realProfile.full_name || realProfile.email || '?').trim()[0].toUpperCase();
  const px = person && C.find((x) => x.c.id === person.cid);
  const common = { R: { ...RF, L },  C, today, perm: hqPerm, reload, setError, period, setPeriod, openCenter, openPerson, go };

  const tree = hqTree(perm, { admin: realProfile.role === 'admin', unread });
  const here = locate(tree, tab, subs[tab]);
  const sub = here?.sub?.key;
  const brand = (
    <button className="hq-brand" onClick={() => go('overview')}>
      <Logo site={R.site} size={34} />
      <span><span className="hq-name">Gaius <b>HQ</b></span><span className="hq-sub">{profile.title && !viewAs ? profile.title : roleName(perm.hqRole || profile.role)} · all centers</span></span>
    </button>
  );
  const sideSwitch = onCenterSide ? <button className="btn ghost wide" onClick={onCenterSide}><Icon.layers width="18" height="18" /> Switch to the center side</button> : null;
  const tools = (
    <>
      {perm.hqEdit && (
        <span className="undo-group">
          <button className="top-icon" disabled={!U.canUndo || U.busy} onClick={() => doUndo(undo, 'Undone')} title={U.canUndo ? `Undo: ${U.undoLabel}` : 'Nothing to undo'} aria-label="Undo"><Icon.undo /></button>
          <button className="top-icon" disabled={!U.canRedo || U.busy} onClick={() => doUndo(redo, 'Redone')} title={U.canRedo ? `Redo: ${U.redoLabel}` : 'Nothing to redo'} aria-label="Redo"><Icon.redo /></button>
        </span>
      )}
      {onCenterSide && <button className="side-switch" onClick={onCenterSide} title="Switch to the center side (Gerji, Mekanisa… as the center sees it)"><Icon.layers /><span className="desk-only">Center side</span></button>}
      {perm.download && <button className="top-icon" onClick={() => setExporting({ cid: centerOpen || live[0] || R.centers[0]?.id })} aria-label="Download a center’s data" title="Downloads"><Icon.download /></button>}
      <button className={`top-icon ${tab === 'messages' ? 'on' : ''}`} onClick={() => go('messages')} aria-label="Messages" title="Messages"><Icon.mail />{unread ? <span className="dot-badge">{unread}</span> : null}</button>
      {realProfile.role === 'admin' && <button className={`top-icon hide-phone ${tab === 'users' ? 'on' : ''}`} onClick={() => go('users')} aria-label="App admin" title="App admin"><Icon.settings /></button>}
      <HelpButton page={tab === 'users' ? 'users' : `hq-${tab}`} sub={here?.sub?.label} hq />
      <button className="avatar" onClick={() => setMenu(true)} aria-label="Account">{initials}</button>
    </>
  );
  // Focus: which centers every HQ page shows – the first thing on the left of each page
  const focusBar = R.centers.length > 1 && !centerOpen && tab !== 'users' && (
    <div className="hq-focus" role="group" aria-label="Focus on centers">
      <span className="hq-focus-label">Focus</span>
      <button className={`chipbtn ${!live.length ? 'on' : ''}`} onClick={() => setFocus([])}>All centers</button>
      {R.centers.map((c) => { const on = live.includes(c.id); return (
        <button key={c.id} className={`chipbtn ${on ? 'on' : ''}`} style={{ '--cc': colorOf(R, c.id) }} aria-pressed={on}
          onClick={() => setFocus(on ? live.filter((x) => x !== c.id) : [...live, c.id])}><i className="cdot" />{c.name}{c.international ? ' 🌍' : ''}</button>
      ); })}
      {live.length > 0 && <span className="tiny muted">{live.length} of {R.centers.length} · tap more to compare</span>}
    </div>
  );

  return (
    <div className="app hq" data-lang={L('menu')}>
      <Shell hq tree={tree} page={tab} sub={sub} onGo={go} brand={brand} tools={tools} intro={!centerOpen}
        lang={centerOpen ? L('home') : tab === 'users' ? L('users') : L(`hq-${tab}`)}
        banner={viewAs && <div className="viewas-bar">Viewing as <b>{roleName(viewAs)}</b>. Changes still use your admin rights. <button className="btn small" onClick={() => setViewAs(null)}>Exit</button></div>}
        overlays={<>
          {toast && <div className="toast">{toast}</div>}
          {exporting && perm.download && <CenterDownloads R={R} cid={exporting.cid} setCid={(cid) => setExporting({ cid })} today={today} perm={hqPerm} profile={realProfile} L={L} onClose={() => setExporting(null)} />}
          {px && px.personBy[person.id] && (
            <PersonSheet {...px} today={today} perm={hqPerm} person={px.personBy[person.id]} saveMark={() => {}} reload={reload} setError={setError} onClose={() => setPerson(null)} />
          )}
          {menu && (
            <Sheet title="Account" onClose={() => setMenu(false)}>
              <AccountPanel profile={realProfile} perm={{ ...perm, canStudio: false }} studio={studio} setMode={setMode} hq go={(k) => { setMenu(false); go(k === 'users' ? 'users' : 'overview'); }} onExport={() => setMenu(false)} />
              {myLang && <MyLanguage myLang={myLang} setMyLang={setMyLang} ministry={R.config?.language} hq />}
              {sideSwitch && <div style={{ marginTop: 10 }}>{sideSwitch}</div>}
            </Sheet>
          )}
        </>}>
        {error && <div className="banner err" style={{ marginBottom: 12 }}>{error} <button className="link small" onClick={() => setError('')}>Dismiss</button></div>}
        {focusBar}
        {loading ? <div className="center muted">Loading every center…</div> : centerOpen ? (
          <CenterReport x={C.find((y) => y.c.id === centerOpen)} R={R} C={C} today={today} perm={hqPerm} week={week} setWeek={setWeek} openCenter={openCenter} openPerson={openPerson} back={() => setCenterOpen(null)} go={go} onDownload={() => setExporting({ cid: centerOpen })} />
        ) : <>
          {tab === 'overview' && <HqOverview {...common} upcoming={upcoming} />}
          {tab === 'attendance' && <HqAttendance {...common} />}
          {tab === 'people' && <HqPeople {...common} />}
          {tab === 'plans' && <HqPlans {...common} perm={perm} sub={sub} />}
          {tab === 'finance' && perm.finance && <HqFinance {...common} />}
          {tab === 'messages' && <HqMessages R={R} C={C} profile={realProfile} perm={hqPerm} reload={reload} setError={setError} unreadOf={unreadOf} />}
          {tab === 'users' && realProfile.role === 'admin' && adminCtx && <Admin ctx={adminCtx} R={R} realProfile={realProfile} viewAs={viewAs} setViewAs={setViewAs} sub={sub} />}
          {tab === 'finance' && !perm.finance && <p className="muted">Finance is not turned on for your HQ role.</p>}
        </>}
      </Shell>
    </div>
  );
}

/* one center, opened from the HQ side: its dashboard through the HQ lens. Other centers are one tap away. */
function CenterReport({ x, R, C, today, perm, week, setWeek, openCenter, openPerson, back, go, onDownload }) {
  if (!x) return null;
  const c = x.c;
  return (
    <div className="hq-center">
      <div className="hq-center-head">
        <button className="btn ghost small" onClick={back}><Icon.left width="16" height="16" /> All centers</button>
        <div className="chips hq-center-chips">
          {C.map((y) => <button key={y.c.id} className={`chipbtn ${y.c.id === c.id ? 'on' : ''}`} style={{ '--cc': colorOf(R, y.c.id) }} onClick={() => openCenter(y.c.id)}><i className="cdot" />{y.c.name}</button>)}
        </div>
      </div>
      <div className="hq-center-title">
        <h1 className="page-title">{c.name} <span className="am muted">{c.name_am}</span></h1>
        <p className="page-sub">{[c.address || c.meeting_place, c.sunday_time && `Sundays ${c.sunday_time}`, c.phone].filter(Boolean).join(' · ') || 'Center report'} · as HQ sees it</p>
      </div>
      {perm.download && <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 8 }}><button className="btn ghost small" onClick={onDownload}><Icon.download width="16" height="16" /> Download {c.name}’s data</button></div>}
      <Dashboard {...x} config={R.config} week={week} setWeek={setWeek} today={today} perm={perm} openPerson={(id) => openPerson(c.id, id)} go={(k) => go(k === 'attendance' || k === 'calls' ? 'attendance' : k === 'calendar' || k === 'meeting' ? 'plans' : 'overview')} />
    </div>
  );
}

/* HQ downloads: pick a center, then any of the center side's reports and records for it */
function CenterDownloads({ R, cid, setCid, today, perm, profile, L, onClose }) {
  const x = useMemo(() => centerCtx(R, cid, today), [R, cid, today]);
  const ctx = { ...x, today, perm, profile, config: R.config, L, semStart: semesterStart(semesterOf(x.latest)) };
  const top = (
    <label>Center
      <select value={cid} onChange={(e) => setCid(Number(e.target.value))}>
        {R.centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
  return <ExportSheet key={cid} ctx={ctx} onClose={onClose} top={top} title={`Downloads · ${x.D.center?.name || ''}`} />;
}

function HqMessages({ R, C, profile, perm, reload, setError, unreadOf }) {
  const [cid, setCid] = useState(() => (C.find((x) => unreadOf(x.c.id)) || C[0])?.c.id);
  const x = C.find((y) => y.c.id === cid) || C[0];
  if (!x) return null;
  return (
    <>
      <div className="chips hq-msg-chips" style={{ flexWrap: 'wrap' }}>
        {C.map((y) => { const n = unreadOf(y.c.id); return <button key={y.c.id} className={`chipbtn ${cid === y.c.id ? 'on' : ''}`} onClick={() => setCid(y.c.id)}>{y.c.name}{n ? <span className="badge inline">{n}</span> : null}</button>; })}
      </div>
      <Messages key={x.c.id} D={x.D} perm={perm} profile={profile} reload={reload} setError={setError} />
    </>
  );
}
