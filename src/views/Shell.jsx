import { useEffect, useRef, useState } from 'react';
import { Icon } from './common';
import { locate } from '../lib/nav';
import { AutoTableDownloads } from './TableDownload';

/* The frame of every screen, center side and HQ side alike:
   · top bar: the sections (Home, Attendance, People, Plans, Finance…) and the tools that work everywhere
   · one tab row under it with every page and tab of the open section, grouped by page – nothing hides inside a page
   · phones: the sections in the bottom bar; the tab row scrolls sideways
   · each page title says where you are (Page › Tab) with one line about it */

// the tabs of a section, grouped by page: a page's own tabs, or the page itself
function tabsOf(section) {
  return section.pages.map((p) => ({
    page: p,
    tabs: p.subs?.length ? p.subs.map((t) => ({ key: t.key, label: t.tab || t.label })) : [{ key: null, label: p.label }],
  }));
}

export default function Shell({ hq, tree, page, sub, onGo, brand, tools, banner, intro = true, lang, children, overlays }) {
  const here = locate(tree, page, sub);
  const go = (p, s) => { onGo(p, s); window.scrollTo(0, 0); };
  const row = useRef(null);
  const mainRef = useRef(null);
  // on a phone the tab row scrolls sideways: keep the open tab in view
  useEffect(() => { row.current?.querySelector('button.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [page, sub]);
  const menu = tree.filter((s) => !s.header);           // Messages and App admin open from the top-bar icons
  const groups = here ? tabsOf(here.section) : [];
  const count = groups.reduce((n, g) => n + g.tabs.length, 0);
  const sectionBtn = (s) => {
    const Ico = Icon[s.icon] || Icon.grid;
    const on = here?.section.key === s.key;
    return (
      <button key={s.key} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => go(s.pages[0].key, s.pages[0].subs?.[0]?.key)}>
        <Ico />{s.label}{s.badge ? <span className="badge">{s.badge}</span> : null}
      </button>
    );
  };

  return (
    <div className={`shell ${hq ? 'hq' : ''}`}>
      <header className="topbar">
        <div className="topbar-inner">
          {brand}
          <nav className="menubar" aria-label="Sections">{menu.map(sectionBtn)}</nav>
          <div className="top-actions">{tools}</div>
        </div>
      </header>
      {banner}
      <nav className="nav" aria-label="Sections">{menu.map(sectionBtn)}</nav>
      {count > 1 && (
        <div className="subnav" role="tablist" aria-label={here.section.label}>
          <div className="subnav-inner" ref={row}>
            {groups.map((g, gi) => (
              <span key={g.page.key} className="tab-group">
                {gi > 0 && <i className="tab-sep" aria-hidden="true" />}
                {g.tabs.map((t) => {
                  const on = here.page.key === g.page.key && (t.key == null || here.sub?.key === t.key);
                  return (
                    <button key={t.key || g.page.key} role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={() => go(g.page.key, t.key || undefined)}>
                      {t.label}{t.key == null && g.page.badge ? <span className="badge">{g.page.badge}</span> : null}
                    </button>
                  );
                })}
              </span>
            ))}
          </div>
        </div>
      )}
      <main data-lang={lang} ref={mainRef}>
        {intro && here && (
          <div className="page-intro">
            <h1 className="page-title">{here.page.label}{here.sub ? <span className="crumb-sub"> › {here.sub.label}</span> : null}</h1>
            <p className="page-sub">{here.sub?.desc || here.page.desc}</p>
          </div>
        )}
        {children}
        <AutoTableDownloads root={mainRef} />
      </main>
      {overlays}
    </div>
  );
}

/* The toolbar every page uses: what you look at on the left, what you do on the right (main action last).
   On a phone the main action stays and the others move into one "More" menu. */
export function Toolbar({ left, actions, primary, className = '' }) {
  const [more, setMore] = useState(false);
  const acts = [actions].flat().filter(Boolean);
  return (
    <div className={`toolbar ${className}`}>
      <div className="tb-left">{left}</div>
      {(acts.length > 0 || primary) && (
        <div className="tb-right">
          {acts.length > 0 && <div className="tb-acts">{acts}</div>}
          {acts.length > 0 && (
            <div className="tb-more">
              <button className="btn ghost" aria-expanded={more} aria-haspopup="menu" onClick={() => setMore(!more)}><Icon.more width="18" height="18" /> More</button>
              {more && (
                <div className="tb-menu" role="menu" onClick={(e) => { if (!e.target.closest('label')) setMore(false); }}>
                  {acts}
                </div>
              )}
            </div>
          )}
          {primary}
        </div>
      )}
    </div>
  );
}
