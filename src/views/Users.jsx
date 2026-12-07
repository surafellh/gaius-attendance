import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ROLES, roleName, HQ_ROLES } from '../lib/roles';
import { AccessGrid } from './Settings';
import { HQ_ROLE_KEYS, CENTER_ROLE_KEYS } from '../lib/config';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function Users({ D, R, perm, profile, realProfile, viewAs, setViewAs, reload }) {
  const me = realProfile || profile;
  const isAdmin = me.role === 'admin';
  const CENTER_ROLES = [...CENTER_ROLE_KEYS, 'former', 'pending'];
  const [list, setList] = useState([]);
  const [msg, setMsg] = useState('');
  const [c, setC] = useState({ meeting_weekday: D.center?.meeting_weekday ?? 3, meeting_time: D.center?.meeting_time || '18:00' });
  const load = () => supabase.from('profiles').select('*').order('created_at').then(({ data }) => setList(data || []));
  useEffect(() => { load(); }, []);

  async function upd(u, patch) {
    const { error } = await supabase.from('profiles').update(patch).eq('user_id', u.user_id);
    setMsg(error ? error.message : 'Saved.');
    load();
  }
  async function saveCenter() {
    const { error } = await supabase.from('centers').update({ meeting_weekday: Number(c.meeting_weekday), meeting_time: c.meeting_time }).eq('id', D.center.id);
    setMsg(error ? error.message : 'Center settings saved.');
    reload();
  }
  // the coordinator sees and approves the people of their own center; the admin sees everyone
  const shown = isAdmin ? list : list.filter((u) => u.center_id === me.center_id && !HQ_ROLES.includes(u.role));
  const pending = shown.filter((u) => u.role === 'pending');
  const leaders = D.people.filter((p) => ['Leader', 'Senior Leader'].includes(p.category));

  return (
    <div className="page" style={{ paddingTop: 0 }}>
      {isAdmin && (
        <section className="card">
          <div className="card-head"><div><div className="card-title">View as a role</div><div className="card-sub">Check exactly what a role can see and do, with the abilities set on the Settings tab. HQ roles open the HQ side, center roles the center side. A bar at the top lets you exit.</div></div></div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {ROLES.filter(([k]) => !['former', 'pending', 'admin'].includes(k)).map(([k]) => <button key={k} className={`chipbtn ${viewAs === k ? 'on' : ''}`} onClick={() => setViewAs(viewAs === k ? null : k)}>{roleName(k)}</button>)}
          </div>
        </section>
      )}
      {msg && <div className="banner ok">{msg}</div>}
      {pending.length > 0 && <div className="banner">{pending.length} account{pending.length > 1 ? 's' : ''} waiting for approval.</div>}
      {isAdmin && <InviteHq centers={R?.centers || []} onDone={load} />}
      <TempPassword isAdmin={isAdmin} centers={R?.centers || []} myCenter={me.center_id} />

      <section className="card">
        <div className="card-head"><div><div className="card-title">{D.center?.name} center</div><div className="card-sub">The leaders' meeting day drives the Meeting page, dashboard reminder and the weekly phone reminder.</div></div></div>
        <div className="form">
          <div className="row2">
            <label>Leaders' meeting day<select disabled={!perm.manage} value={c.meeting_weekday} onChange={(e) => setC({ ...c, meeting_weekday: e.target.value })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
            <label>Time<input disabled={!perm.manage} type="time" value={c.meeting_time} onChange={(e) => setC({ ...c, meeting_time: e.target.value })} /></label>
          </div>
          {perm.manage && <button className="btn lime" onClick={saveCenter} style={{ alignSelf: 'flex-start' }}>Save</button>}
        </div>
      </section>

      <section className="card flush">
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl">
            <thead><tr><th>Name</th><th>Role</th>{isAdmin && <><th>Center</th><th title="A second role on the HQ side – the same account switches between the two">HQ role</th><th title="On the HQ side: view only, or also edit HQ plans, activities and events">HQ access</th></>}<th>Title</th><th>Linked person</th></tr></thead>
            <tbody>
              {shown.map((u) => (
                <tr key={u.user_id}>
                  <td><b>{u.full_name}</b><div className="muted small">{u.email}</div></td>
                  <td>
                    <select value={u.role} disabled={!perm.users || u.user_id === me.user_id || (!isAdmin && !CENTER_ROLES.includes(u.role))} onChange={(e) => upd(u, { role: e.target.value })}>
                      {ROLES.filter(([k]) => isAdmin || CENTER_ROLES.includes(k) || k === u.role).map(([k]) => <option key={k} value={k}>{roleName(k)}</option>)}
                    </select>
                    {u.role === 'pending' && <span className="tag sun" style={{ marginLeft: 6 }}>new</span>}
                  </td>
                  {isAdmin && <>
                    <td><select value={u.center_id || 1} onChange={(e) => upd(u, { center_id: Number(e.target.value) })}>{(R?.centers || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td>
                    <td>{HQ_ROLES.includes(u.role) ? <span className="muted small">{u.role === 'admin' ? 'everything' : 'main role'}</span> : (
                      <select value={u.hq_role || ''} disabled={!R.config?.fromDb || ['pending', 'former'].includes(u.role)} onChange={(e) => upd(u, { hq_role: e.target.value || null })}>
                        <option value="">— none</option>{HQ_ROLE_KEYS.map((k) => <option key={k} value={k}>{roleName(k)}</option>)}
                      </select>)}</td>
                    <td>{u.role === 'admin' ? <span className="muted small">edit</span> : (HQ_ROLES.includes(u.role) || u.hq_role) ? (
                      <select value={u.hq_access || (R.config?.fromDb ? 'view' : 'edit')} disabled={!R.config?.fromDb} onChange={(e) => upd(u, { hq_access: e.target.value })}>
                        <option value="view">View</option><option value="edit">Edit HQ plans</option>
                      </select>) : <span className="faint">–</span>}</td>
                  </>}
                  <td><input defaultValue={u.title || ''} disabled={!perm.users} placeholder="e.g. Follow-up dept." onBlur={(e) => e.target.value !== (u.title || '') && upd(u, { title: e.target.value || null })} /></td>
                  <td>
                    <select value={u.person_id || ''} disabled={!perm.users} onChange={(e) => upd(u, { person_id: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">—</option>
                      {leaders.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className="section-h">Who can do what{isAdmin ? ' – tick to change' : ''}</h2>
      <AccessGrid R={R} reload={reload} setError={(m) => setMsg(m)} editable={isAdmin} />
    </div>
  );
}

// A temporary password for someone who cannot confirm their email: the admin (any center) or a coordinator (their own center)
// creates the account or gives a new password, and shows it once.
function TempPassword({ isAdmin, centers, myCenter }) {
  const [f, setF] = useState({ name: '', email: '', role: 'viewer', center: String(myCenter || '') });
  const [out, setOut] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function give(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setOut(null); setCopied(false);
    const { data, error } = await supabase.rpc('create_temp_login', {
      p_email: f.email, p_name: f.name, p_role: f.role, p_center: isAdmin ? Number(f.center) : null,
    });
    setBusy(false);
    if (error) return setErr(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    setOut({ email: f.email.trim().toLowerCase(), password: row.out_password, isNew: row.out_new });
    setF({ ...f, name: '', email: '' });
  }
  async function copy() {
    try { await navigator.clipboard.writeText(out.password); setCopied(true); } catch { setCopied(false); }
  }

  return (
    <section className="card">
      <div className="card-head"><div>
        <div className="card-title">Give a temporary password</div>
        <div className="card-sub">For someone who can't confirm their email. Enter their name and email, then give them the password in person or by phone. They sign in with it and change it under Account. The password is shown once, so copy it before you leave the page.</div>
      </div></div>
      <form className="form" onSubmit={give}>
        <div className="row2">
          <label>Full name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
          <label>Email<input type="email" autoComplete="off" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
        </div>
        <div className="row2">
          <label>Role in the center<select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {CENTER_ROLE_KEYS.map((k) => <option key={k} value={k}>{roleName(k)}</option>)}
          </select></label>
          {isAdmin && <label>Center<select value={f.center} onChange={(e) => setF({ ...f, center: e.target.value })}>
            {centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></label>}
        </div>
        {err && <div className="banner err">{err}</div>}
        <button className="btn lime" disabled={busy} style={{ alignSelf: 'flex-start' }}>{busy ? 'One moment…' : 'Create temporary password'}</button>
      </form>
      {out && (
        <div className="banner ok" style={{ marginTop: 12 }}>
          <div>{out.isNew ? 'Account created for' : 'New temporary password for'} <b>{out.email}</b>. Password: <code className="temp-pw">{out.password}</code></div>
          <div className="small" style={{ marginTop: 6 }}>{out.isNew ? 'Their account is ready now. Their old password, if any, no longer works.' : 'Their previous password no longer works.'}
            {' '}<button className="link" onClick={copy}>{copied ? 'Copied' : 'Copy password'}</button></div>
        </div>
      )}
    </section>
  );
}


/* Invite an HQ person by email (admin only). Either the account is made now with a temporary password,
   or the person signs up with this email and gets the HQ role at once – no approval. Needs v13_hq_invite_numbers.sql. */
function InviteHq({ centers, onDone }) {
  const blank = { name: '', email: '', hq: HQ_ROLE_KEYS[0] || 'hq_staff', access: 'view', centerRole: '', center: String(centers[0]?.id || 1), how: 'temp' };
  const [f, setF] = useState(blank);
  const [out, setOut] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [invites, setInvites] = useState(null);     // null = table missing / not loaded
  const loadInvites = () => supabase.from('invites').select('*').is('used_at', null).order('created_at', { ascending: false })
    .then(({ data, error }) => setInvites(error ? null : data || []));
  useEffect(() => { loadInvites(); }, []);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function invite(e) {
    e.preventDefault();
    setBusy(true); setErr(''); setOut(null); setCopied('');
    const { data, error } = await supabase.rpc('invite_hq', {
      p_email: f.email, p_name: f.name, p_hq_role: f.hq, p_access: f.access,
      p_center_role: f.centerRole || null, p_center: f.centerRole ? Number(f.center) : null, p_temp: f.how === 'temp',
    });
    setBusy(false);
    if (error) return setErr(/invite_hq|function/i.test(error.message) && /not find|does not exist/i.test(error.message)
      ? 'Inviting needs the database update v13_hq_invite_numbers.sql. Run it once in Supabase → SQL Editor, then try again.' : error.message);
    const row = (Array.isArray(data) ? data[0] : data) || {};
    setOut({ email: f.email.trim().toLowerCase(), name: f.name.trim(), role: roleName(f.hq), password: row.out_password, isNew: row.out_new, existing: row.out_existing });
    setF({ ...blank, hq: f.hq, access: f.access, how: f.how });
    loadInvites(); onDone?.();
  }
  const site = typeof window !== 'undefined' ? window.location.origin : '';
  const message = out && [
    `Hello${out.name ? ` ${out.name.split(' ')[0]}` : ''},`,
    `You are invited to the Gaius ministry app as ${out.role}.`,
    `Open ${site}`,
    out.password ? `Sign in with your email ${out.email} and this temporary password: ${out.password}\nThen change the password under Account (your initial, top right).`
      : out.existing ? `Sign in with your email ${out.email} as usual – the HQ side is open for you now.`
        : `Choose “Create account” and use this email: ${out.email}. After you confirm your email you go straight in – no approval needed.`,
  ].join('\n\n');
  async function copy() {
    try { await navigator.clipboard.writeText(message); setCopied('Copied – paste it into Telegram, SMS or an email.'); } catch { setCopied('The browser blocked copying – select the text and copy it.'); }
  }
  async function cancel(email) {
    const { error } = await supabase.from('invites').delete().eq('email', email);
    if (error) setErr(error.message); else loadInvites();
  }

  return (
    <section className="card">
      <div className="card-head"><div>
        <div className="card-title">Invite an HQ person</div>
        <div className="card-sub">Give someone HQ access with their email. Make their account now with a temporary password, or let them sign up with this email – they get the HQ role at once, without waiting for approval. Someone who already has an account gets the HQ role straight away.</div>
      </div></div>
      <form className="form" onSubmit={invite}>
        <div className="row2">
          <label>Full name<input value={f.name} onChange={set('name')} required /></label>
          <label>Email<input type="email" autoComplete="off" value={f.email} onChange={set('email')} required /></label>
        </div>
        <div className="row2">
          <label>HQ role<select value={f.hq} onChange={set('hq')}>{HQ_ROLE_KEYS.map((k) => <option key={k} value={k}>{roleName(k)}</option>)}</select></label>
          <label>HQ access<select value={f.access} onChange={set('access')}><option value="view">View</option><option value="edit">Edit HQ plans</option></select></label>
        </div>
        <div className="row2">
          <label>Also works in a center<select value={f.centerRole} onChange={set('centerRole')}>
            <option value="">No – HQ only</option>{CENTER_ROLE_KEYS.map((k) => <option key={k} value={k}>Yes, as {roleName(k)}</option>)}
          </select></label>
          {f.centerRole && <label>Center<select value={f.center} onChange={set('center')}>{centers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
        </div>
        <fieldset className="invite-how">
          <legend>How they get in</legend>
          <label className="check"><input type="radio" name="how" checked={f.how === 'temp'} onChange={() => setF({ ...f, how: 'temp' })} /> Make the account now with a temporary password <span className="muted small">– no email confirmation needed</span></label>
          <label className="check"><input type="radio" name="how" checked={f.how === 'signup'} onChange={() => setF({ ...f, how: 'signup' })} /> They sign up themselves with this email <span className="muted small">– they confirm their email, then go straight in</span></label>
        </fieldset>
        {err && <div className="banner err">{err}</div>}
        <button className="btn lime" disabled={busy} style={{ alignSelf: 'flex-start' }}>{busy ? 'One moment…' : 'Invite'}</button>
      </form>
      {out && (
        <div className="banner ok invite-out" style={{ marginTop: 12 }}>
          <div>
            {out.existing ? <>{out.email} already had an account: it now has the HQ role <b>{out.role}</b>.</>
              : out.isNew ? <>Account made for <b>{out.email}</b> as <b>{out.role}</b>.</>
                : <><b>{out.email}</b> is invited as <b>{out.role}</b>. When they sign up with this email they go straight in.</>}
            {out.password && <> Temporary password: <code className="temp-pw">{out.password}</code> – shown once.</>}
          </div>
          <div className="small" style={{ marginTop: 6 }}>Send them this message:</div>
          <textarea className="invite-msg" readOnly value={message} rows={7} onFocus={(e) => e.target.select()} />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn small" onClick={copy}>Copy message</button>
            <a className="btn ghost small" href={`mailto:${out.email}?subject=${encodeURIComponent('Your invitation to the Gaius app')}&body=${encodeURIComponent(message)}`}>Open in email</a>
            {copied && <span className="small">{copied}</span>}
          </div>
        </div>
      )}
      {invites?.length > 0 && (
        <div style={{ marginTop: 14 }}>
          <div className="small muted" style={{ marginBottom: 6 }}>Waiting for them to sign up</div>
          <table className="gtable left">
            <thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Invited</th><th /></tr></thead>
            <tbody>{invites.map((i) => (
              <tr key={i.email}><td>{i.email}</td><td>{i.full_name || ''}</td><td>{roleName(i.hq_role || i.role)}{i.hq_role ? ` + ${roleName(i.role)}` : ''} · {i.hq_access === 'edit' ? 'edit' : 'view'}</td>
                <td className="small muted">{(i.created_at || '').slice(0, 10)}</td><td><button className="link small" onClick={() => cancel(i.email)}>Cancel</button></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
