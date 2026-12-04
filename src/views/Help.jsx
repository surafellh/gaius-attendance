import { useEffect, useMemo, useRef, useState } from 'react';
import { START, ROLES, ROLES_NOTE, PAGES, FAQ, searchHelp } from '../lib/help';
import { tr } from '../lib/i18n';

/* Help: opens on the page and tab on screen, with the questions people ask there.
   The box at the top answers typed questions from the whole guide – a static helper, no server. */

const ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" /><path d="M12 17.2v.1" />
  </svg>
);
const SUGGEST = {
  start: ['How do I get an account?', 'I forgot my password', 'The confirmation email did not arrive'],
  center: ['How do I record Sunday attendance?', 'I can’t mark someone – their box is grey', 'How do I copy the names and phone numbers of new comers (or any group)?', 'How do I add many people at once?'],
  hq: ['How do I look at one center only?', 'Why are new comers not named on the HQ side?', 'How do I download a report?'],
};

const norm = (s) => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
// the tabs selected on screen right now (inner tabs of the page), matched to this page's help tabs
function tabsOnScreen(page) {
  if (!page?.tabs || typeof document === 'undefined') return [];
  const on = [...document.querySelectorAll('main .seg button.on, main [role="tab"][aria-selected="true"]')].map((b) => norm(b.textContent));
  return page.tabs.filter((t) => on.some((x) => x === norm(t.label) || x === norm(tr(t.label, 'am'))));
}

export function HelpButton({ page, sub, hq, light }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button className={`top-icon help-btn ${light ? 'light' : ''}`} onClick={() => setOpen(true)} aria-label="Help: how this page works and common questions" title="Help">{ICON}</button>
      {open && <HelpSheet pageKey={page} subLabel={sub} side={page === 'start' ? 'start' : hq ? 'hq' : 'center'} onClose={() => setOpen(false)} />}
    </>
  );
}

function Answer({ f, open = false }) {
  return (
    <details className="help-qa" open={open}>
      <summary>{f.q}</summary>
      <ul>{f.a.map((l) => <li key={l}>{l}</li>)}</ul>
    </details>
  );
}

function HelpSheet({ pageKey, subLabel, side, onClose }) {
  const [q, setQ] = useState('');
  const box = useRef(null);
  useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);

  const page = PAGES.find((p) => p.key === pageKey);
  // the tab picked in the menu; otherwise whatever tab is selected on screen
  const tabs = useMemo(() => { const t = page?.tabs?.filter((x) => norm(x.label) === norm(subLabel)); return t?.length ? t : tabsOnScreen(page); }, [page, subLabel]);
  const hits = useMemo(() => searchHelp(q), [q]);
  const here = FAQ.filter((f) => f.p?.includes(pageKey));
  const others = PAGES.filter((p) => p.key !== pageKey && (side === 'start' ? false : p.side === side || p.side === 'both'));
  const suggestions = (SUGGEST[side] || []).map((s) => FAQ.find((f) => f.q === s)).filter(Boolean);

  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet help-sheet" role="dialog" aria-modal="true" aria-label="Help" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head">
          <h3>Help</h3>
          <button className="btn small" onClick={onClose}>Close</button>
        </div>

        <label className="help-ask">
          <span className="sr-only">Ask a question</span>
          <input ref={box} type="search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Type a question, e.g. forgot password" />
        </label>

        {q.trim() ? (
          <div className="help-results" aria-live="polite">
            {hits.length === 0 ? (
              <div className="help-none">
                <p>No answer matches “{q}”. Try other words (for example “password”, “attendance”, “upload”, “phone”), or ask your coordinator or the admin.</p>
              </div>
            ) : hits.map((h, i) => (
              h.kind === 'q' ? <Answer key={h.item.q} f={h.item} open={i === 0} />
                : (
                  <details key={`${h.kind}-${h.page?.key || h.item.key}-${h.item.label || ''}`} className="help-qa page" open={i === 0}>
                    <summary>{h.kind === 'tab' ? `${h.page.title} › ${h.item.label}` : h.item.title} <span className="tag">page</span></summary>
                    <p>{h.item.what}</p>
                    {h.item.how?.length > 0 && <ul>{h.item.how.map((l) => <li key={l}>{l}</li>)}</ul>}
                  </details>
                )
            ))}
          </div>
        ) : (
          <>
            {page && (
              <section className="help-here">
                <div className="help-crumb">You’re on <b>{page.title}</b>{tabs.map((t) => <span key={t.label}> › <b>{t.label}</b></span>)}</div>
                <p>{page.what}</p>
                {tabs.map((t) => (
                  <div key={t.label} className="help-tab">
                    <p><b>{t.label}:</b> {t.what}</p>
                    {t.how.length > 0 && <ul>{t.how.map((l) => <li key={l}>{l}</li>)}</ul>}
                  </div>
                ))}
                {page.how.length > 0 && <ul>{page.how.map((l) => <li key={l}>{l}</li>)}</ul>}
                {page.tabs && tabs.length === 0 && (
                  <ul>{page.tabs.map((t) => <li key={t.label}><b>{t.label}:</b> {t.what}</li>)}</ul>
                )}
              </section>
            )}

            {(here.length > 0 || suggestions.length > 0) && (
              <section>
                <h4 className="help-h">{here.length ? 'Questions about this page' : 'Common questions'}</h4>
                {(here.length ? here : suggestions).map((f) => <Answer key={f.q} f={f} />)}
              </section>
            )}

            <details className="help-more" open={side === 'start' || !page}>
              <summary>Getting started</summary>
              <ol className="help-list">{START.map((s) => <li key={s}>{s}</li>)}</ol>
            </details>
            <details className="help-more">
              <summary>Who can do what</summary>
              <dl className="help-roles">{ROLES.map(([r, d]) => <div key={r}><dt>{r}</dt><dd>{d}</dd></div>)}</dl>
              <p className="small muted">{ROLES_NOTE}</p>
            </details>
            {others.length > 0 && (
              <details className="help-more">
                <summary>Other pages</summary>
                {others.map((p) => (
                  <div key={p.key} className="help-other">
                    <b>{p.title}</b> – {p.what}
                    {p.tabs && <span className="muted"> Tabs: {p.tabs.map((t) => t.label).join(', ')}.</span>}
                  </div>
                ))}
              </details>
            )}
            <details className="help-more">
              <summary>All questions ({FAQ.length})</summary>
              {FAQ.map((f) => <Answer key={f.q} f={f} />)}
            </details>
          </>
        )}
      </div>
    </div>
  );
}
