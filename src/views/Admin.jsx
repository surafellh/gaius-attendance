import Users from './Users';
import Backup from './Backup';
import Settings from './Settings';

/* App admin: users & roles, settings (admin), backup & the landing page */
export default function Admin({ ctx, R, realProfile, viewAs, setViewAs, sub = 'users' }) {
  const { perm } = ctx;
  const admin = realProfile.role === 'admin';
  // the tab is chosen in the menu: Users & roles, each Settings tab (admin), Backup
  const SETTINGS = ['access', 'centers', 'dashboard', 'people', 'downloads', 'names', 'other', 'language'];
  const tab = sub === 'backup' && (perm.backup || admin) ? 'backup' : SETTINGS.includes(sub) && admin ? 'settings' : 'users';
  return (
    <div className="page">
      {tab === 'users' && <Users {...ctx} R={R} realProfile={realProfile} viewAs={viewAs} setViewAs={setViewAs} />}
      {tab === 'settings' && <Settings R={R} ctx={ctx} reload={ctx.reload} setError={ctx.setError} tab={sub} />}
      {tab === 'backup' && <Backup {...ctx} R={R} realProfile={realProfile} />}
    </div>
  );
}
