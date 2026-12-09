import { useMemo, useState } from 'react';
import { forecastNext } from '../lib/forecast';
import { etLabel, fmtGreg } from '../lib/ethiopian';
import { SHORT } from '../lib/stats';

const r0 = (x) => Math.round(x);
const pc = (x) => `${Math.round(x * 100)}%`;

export function useForecast({ idx, D, latest, today, progBy }) {
  return useMemo(() => (idx.held.length >= 4 ? forecastNext(idx, D.people, latest, today, { progBy }) : null), [idx, D.people, latest, today, progBy]);
}

/* the short version, for the Calls page: the number, and what calls could add */
export function ForecastStrip({ fc, go }) {
  if (!fc) return null;
  return (
    <section className="card fc-strip">
      <div className="fc-strip-num"><b>{r0(fc.point)}</b><span>expected on {etLabel(fc.next)}<br /><span className="muted">likely {fc.low}–{fc.high}</span></span></div>
      <p className="small" style={{ margin: 0 }}>
        Of the <b>{fc.away.length}</b> people who missed last Sunday, the forecast expects only about <b>{r0(fc.awayExpected)}</b> back.
        Every one you call back is one more than the forecast.
        {go && <> <button className="link small" onClick={go}>How it’s worked out</button></>}
      </p>
    </section>
  );
}

/* the full card, on Finance › Center */
export default function ForecastCard({ fc }) {
  const [showAway, setShowAway] = useState(false);
  const [showTest, setShowTest] = useState(false);
  if (!fc) return <section className="card"><div className="card-title">Next Sunday forecast</div><p className="muted small">It needs at least 4 Sundays of attendance first.</p></section>;
  const f = fc.f;
  return (
    <section className="card fc-card">
      <div className="card-head"><div>
        <div className="card-title">Next Sunday forecast</div>
        <div className="card-sub">{etLabel(fc.next, true)} · {fmtGreg(fc.next)} · updates every time a Sunday is saved</div>
      </div></div>
      <div className="exp-big"><b>{r0(fc.point)}</b><span>expected · likely between {fc.low} and {fc.high}{fc.mae != null ? ` · on the last ${fc.tests.length} Sundays it was off by ${fc.mae.toFixed(1)} on average` : ''}</span></div>
      {f.effect && <p className="small" style={{ margin: '0 0 8px' }}>{f.effect.kind} is planned: such Sundays drew {f.effect.factor > 1 ? `${pc(f.effect.factor - 1)} more` : `${pc(1 - f.effect.factor)} fewer`} than usual ({f.effect.n} of them in 6 months) – included.</p>}
      <div style={{ overflowX: 'auto' }}>
        <table className="gtable exp-table">
          <thead><tr><th>Group</th><th className="num">People</th><th className="num">Expected</th></tr></thead>
          <tbody>
            {f.byGroup.map((g) => <tr key={g.g}><td>{g.label}</td><td className="num">{g.people}</td><td className="num"><b>{r0(g.expected)}</b></td></tr>)}
            <tr><td>First-time visitors <span className="tiny muted">– usual number a Sunday</span></td><td /><td className="num"><b>{f.firstTimers.toFixed(1)}</b></td></tr>
            {fc.tests.length >= 4 && Math.abs(fc.bias) >= 0.5 && <tr><td>Correction <span className="tiny muted">– the method ran {fc.bias > 0 ? 'low' : 'high'} lately</span></td><td /><td className="num">{fc.bias > 0 ? '+' : ''}{fc.bias.toFixed(1)}</td></tr>}
            <tr className="total"><td>Forecast</td><td /><td className="num"><b>{r0(fc.point)}</b></td></tr>
          </tbody>
        </table>
      </div>

      <div className="fc-call">
        <b>Calls can beat it.</b> {fc.away.length} people missed last Sunday; the forecast counts on only about {r0(fc.awayExpected)} of them coming back. Each one you call back is one more.
        <button className="link small" onClick={() => setShowAway(!showAway)} aria-expanded={showAway}>{showAway ? 'Hide' : 'Show'} them, most likely to come back first</button>
      </div>
      {showAway && (
        <div style={{ overflowX: 'auto' }}>
          <table className="gtable left">
            <thead><tr><th>Name</th><th>Group</th><th className="num">Missed in a row</th><th>Last came</th><th className="num">Chance</th></tr></thead>
            <tbody>{fc.away.map((r) => <tr key={r.p.id}><td>{r.p.name}</td><td>{SHORT[r.p.category] || r.p.category}</td><td className="num">{r.a}</td><td className="small">{r.lastCame ? etLabel(r.lastCame) : ''}</td><td className="num">{pc(r.chance)}</td></tr>)}</tbody>
          </table>
        </div>
      )}

      <details className="fc-how" open={showTest} onToggle={(e) => setShowTest(e.target.open)}>
        <summary>How it’s worked out, and how well it did</summary>
        <ul className="small">
          <li>Each person gets a chance of coming: what people in their group did after the same number of absences in a row (learned from this center’s last 6 months), moved up or down by the person’s own last 12 Sundays.</li>
          <li>The chances are added up, with the usual number of first-time visitors and, when the planned program is a kind that usually draws more or fewer people, that difference.</li>
          <li>The range is how far off it was on the last Sundays, each forecast from the data before it. Rain, holidays and events can still move the real number.</li>
        </ul>
        {fc.tests.length > 0 && (
          <div style={{ overflowX: 'auto' }}>
            <table className="gtable">
              <thead><tr><th>Sunday</th><th className="num">Forecast</th><th className="num">Came</th><th className="num">Off by</th></tr></thead>
              <tbody>{fc.tests.map((x) => <tr key={x.t}><td>{etLabel(x.t)}</td><td className="num">{r0(x.forecast)}</td><td className="num">{x.actual}</td><td className="num" style={{ color: Math.abs(x.err) > (fc.mae || 0) * 1.5 ? 'var(--absent)' : undefined }}>{x.err > 0 ? '+' : ''}{r0(x.err)}</td></tr>)}</tbody>
            </table>
            <p className="tiny muted" style={{ margin: '6px 0 0' }}>{fc.within} of {fc.tests.length} Sundays fell inside the range.</p>
          </div>
        )}
      </details>
    </section>
  );
}
