import { useEffect, useState } from 'react';
import { Icon } from './common';
import { locate } from '../lib/nav';

/* The frame of every screen, center side and HQ side alike:
   · left pane (desktop) / ☰ drawer (phone): sections → pages → tabs, all visible as one tree
   · top bar: only tools that work everywhere (undo, messages, downloads, help, account)
   · the page title says where you are (Page › Tab) with one line about it
   · phone: a bottom bar for the main sections, and ☰ for everything */

const MENU = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);

function Tree({ tree, page, sub, onGo }) {
  const here = locate(tree, page, sub);
  return (
    <nav className="tree" aria-label="Menu">
      {tree.map((s) => {
        const Ico = Icon[s.icon] || Icon.grid;
        const single = s.pages.length === 1;
        const active = here?.section.key === s.key;
        const first = s.pages[0];
        return (
          <div key={s.key} className={`tree-sec ${active ? 'here' : ''}`}>
            <button className={`tree-head ${single && active && !first.subs?.length ? 'on' : ''}`} aria-current={single && active ? 'page' : undefined}
              onClick={() => onGo(first.key, first.subs?.[0]?.key)}>
              <Ico /><span>{s.label}</span>{s.badge ? <span className="badge">{s.badge}</span> : null}
            </button>
            <div className="tree-pages">
              {s.pages.map((p) => {
                const on = here?.page.key === p.key;
                return (
                  <div key={p.key}>
                    {!single && (
                      <button className={`tree-page ${on && !p.subs?.length ? 'on' : ''} ${on ? 'open' : ''}`} aria-current={on && !p.subs?.length ? 'page' : undefined}
                        onClick={() => onGo(p.key, p.subs?.[0]?.key)}>
                        <span>{p.label}</span>{p.badge ? <span className="badge">{p.badge}</span> : null}
                      </button>
                    )}
                    {p.subs?.length > 0 && (active || on) && (
                      <div className={`tree-subs ${single ? 'flat' : ''}`}>
                        {p.subs.map((t) => {
                          const tOn = on && here.sub?.key === t.key;
                          return <button key={t.key} className={`tree-sub ${tOn ? 'on' : ''}`} aria-current={tOn ? 'page' : undefined} onClick={() => onGo(p.key, t.key)}>{t.label}</button>;
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export default function Shell({ hq, tree, page, sub, onGo, brand, paneTop, paneFoot, tools, banner, intro = true, lang, children, overlays }) {
  const [drawer, setDrawer] = useState(false);
  const here = locate(tree, page, sub);
  const go = (p, s) => { setDrawer(false); onGo(p, s); window.scrollTo(0, 0); };
  useEffect(() => {
    if (!drawer) return undefined;
    const k = (e) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [drawer]);
  const bottom = tree.slice(0, 4);

  return (
    <div className={`shell ${hq ? 'hq' : ''}`}>
      <aside className="pane" aria-label="Menu">
        <div className="pane-brand">{brand}</div>
        {paneTop && <div className="pane-top">{paneTop}</div>}
        <Tree tree={tree} page={page} sub={sub} onGo={go} />
        {paneFoot && <div className="pane-foot">{paneFoot}</div>}
      </aside>

      <div className="shell-main">
        <header className="topbar">
          <div className="topbar-inner">
            <button className="top-icon menu-btn" onClick={() => setDrawer(true)} aria-label="Open the menu" aria-expanded={drawer}>{MENU}</button>
            <div className="top-brand">{brand}</div>
            <div className="top-actions">{tools}</div>
          </div>
        </header>
        {banner}
        <main data-lang={lang}>
          {intro && here && (
            <div className="page-intro">
              <h1 className="page-title">{here.page.label}{here.sub ? <span className="crumb-sub"> › {here.sub.label}</span> : null}</h1>
              <p className="page-sub">{here.sub?.desc || here.page.desc}</p>
            </div>
          )}
          {children}
        </main>
      </div>

      <nav className="bottom-bar" aria-label="Main sections">
        {bottom.map((s) => {
          const Ico = Icon[s.icon] || Icon.grid;
          const on = here?.section.key === s.key;
          return (
            <button key={s.key} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => go(s.pages[0].key, s.pages[0].subs?.[0]?.key)}>
              <Ico />{s.label}{s.badge ? <span className="badge">{s.badge}</span> : null}
            </button>
          );
        })}
        <button onClick={() => setDrawer(true)} className={here && !bottom.includes(here.section) ? 'on' : ''}>{MENU}Menu</button>
      </nav>

      {drawer && (
        <div className="drawer-bg" onClick={() => setDrawer(false)}>
          <aside className="pane drawer" role="dialog" aria-modal="true" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div className="pane-brand">{brand}</div>
              <button className="top-icon" onClick={() => setDrawer(false)} aria-label="Close the menu"><Icon.x /></button>
            </div>
            {paneTop && <div className="pane-top">{paneTop}</div>}
            <Tree tree={tree} page={page} sub={sub} onGo={go} />
            {paneFoot && <div className="pane-foot">{paneFoot}</div>}
          </aside>
        </div>
      )}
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
