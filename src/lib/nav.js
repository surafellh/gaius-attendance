/* The one menu of the app: sections → pages → tabs. The left pane, the phone drawer, the bottom bar and every
   page title read from here, so a page never hides tabs of its own. desc = the line under the page title. */
import { featureOn } from './config';

const P = (key, label, desc, subs) => ({ key, label, desc, subs: subs?.filter(Boolean) });
const S = (key, label, desc, tab) => ({ key, label, desc, tab });   // tab = a shorter name in the tab row

// App admin: users, then (admin) every Settings tab, then backup – the same for the center and the HQ side
export function adminSubs(perm, admin) {
  return [
    S('users', 'Users & roles', admin ? 'Who has an account, their role, center and HQ access. Approve new accounts and give temporary passwords.' : 'Approve new accounts, set roles and give temporary passwords for your center.'),
    ...(admin ? [
      S('access', 'Roles & access', 'What each role can do. Tick abilities, or add a new role.'),
      S('centers', 'Centers', 'Add a center; set its currency, finance and which features it uses.'),
      S('dashboard', 'Dashboard', 'Which cards and number tiles each side sees, in what order.'),
      S('people', 'People columns', 'Which columns the People page shows in Simple and Studio.'),
      S('downloads', 'Downloads', 'Which downloads exist, who may use them, and hidden columns.'),
      S('names', 'Role names', 'What each role is called in the app.'),
      S('other', 'Calendar, finance & lists', 'Calendar rules, finance categories and the lists used in forms.'),
      S('language', 'Language · ቋንቋ', 'The ministry’s default language and your own translations.'),
    ] : []),
    ...(perm.backup || admin ? [S('backup', admin ? 'Backup & landing page' : 'Backup', 'Download everything as one file, restore it, and edit the public landing page.')] : []),
  ];
}

export function centerTree(perm, center, { admin, alerts = 0, unread = 0 } = {}) {
  const on = (k) => featureOn(center, k);
  const keep = (p) => p && on(p.feature || p.key);
  const sections = [
    { key: 'home', label: 'Home', icon: 'home', pages: [P('home', 'Dashboard', 'How the center is doing: the latest Sunday, follow-up, programs and charts.')] },
    { key: 'att', label: 'Attendance', icon: 'check', badge: perm.hqView ? 0 : alerts, pages: [
      P('attendance', 'Sunday sheet', 'Who came each Sunday. Choose Present or Absent, then Save.'),
      !perm.hqView && { ...P('calls', 'Calls', 'Who to call this week: came last Sunday and missed this one, missed 2 or 3 in a row, and promising new comers.'), badge: alerts },
      !perm.hqView && { ...P('forecast', 'Forecast', 'The coming 3 Sundays: how many to expect, each new comer’s chance, and who to call first.'), feature: 'calls' },
      !perm.hqView && { ...P('callsmore', 'Other lists', 'Missed 4+ in a row (this semester and earlier), new comers who came only once, and new comers who went inactive.'), feature: 'calls' },
    ].filter(keep) },
    { key: 'people', label: 'People', icon: 'people', pages: [
      P('people', 'Everyone', 'Everyone in the center, with their details. Type in the table like a spreadsheet.'),
      perm.profiles && P('leadership', 'Leadership', 'Leadership candidates, potential leaders and leaders, with evaluations.'),
      P('roadmap', 'Roadmap', 'Which teachings each person has taken, and which they still need.'),
      perm.mark && P('bulk', 'Bulk upload', 'Many people, past attendance or a semester of programs at once, from Excel.'),
    ].filter(keep) },
    { key: 'plans', label: 'Plans', icon: 'cal', pages: [
      P('calendar', 'Calendar', 'Programs, plans, meetings and events by date.', [
        S('month', 'Month', 'Everything with a date, as a month grid, coloured by department. Red marks two things on one day.', 'Calendar'),
        S('plan', 'Teaching plan', 'The teaching planned for each Sunday, by HQ or by the center.'),
        S('evlist', 'Events', 'The center’s and HQ’s events, month by month.'),
        perm.studio && S('events', 'HQ & our plan', 'HQ’s events next to our own plan, to reconcile them.'),
      ]),
      P('plans', 'Plans & budget', 'Each department’s 6-month action and budget plan.', perm.hqView ? [
        S('dates', 'Planned dates', 'Each department’s planned activities and dates.'),
        S('budget', 'Budget', 'Planned budget by department and month.'),
      ] : [
        S('plans', 'Plans', 'Every activity of the semester: department, dates, budget. Mark done or not done, with the reason.'),
        S('achievement', 'Achievement', 'How well the plan was carried out, by department, activity, person and month.'),
        S('budget', 'Budget', 'Planned budget by department and month.'),
        S('request', 'Month-end request', 'Next month’s plans that need money, to give to admin & finance.'),
        perm.studio && S('report', 'Done / not done', 'Each activity’s result and reason, month by month.'),
      ]),
      P('meeting', 'Meetings', 'The leaders’ meeting: agenda, suggested points, notes and decisions.'),
      perm.studio && P('departments', 'Departments', 'The departments, who leads and serves in each, and how their plans go.'),
    ].filter(keep) },
    ...(perm.finance && on('finance') ? [{ key: 'finance', label: 'Finance', icon: 'card', pages: [
      P('finance', 'Admin & finance', 'The center itself: its details, what it owns, and its money.', [
        S('info', 'Center', 'The center’s details: address, meeting day and time, contacts.'),
        S('assets', 'Assets', 'What the center owns, its value and where it is.'),
        S('money', 'Money in / out', 'Money that comes in and goes out, by category and department.'),
      ]),
    ] }] : []),
    ...(on('messages') ? [{ key: 'messages', label: 'Messages', icon: 'mail', header: true, badge: unread, pages: [P('messages', 'Messages', 'Messages between the center and HQ.')] }] : []),
    ...(perm.users || admin ? [{ key: 'admin', label: 'App admin', icon: 'settings', header: true, pages: [P('users', 'App admin', 'Accounts, roles and the settings of the app.', adminSubs(perm, admin))] }] : []),
  ];
  return sections.filter((s) => s.pages.length);
}

export function hqTree(perm, { admin, unread = 0 } = {}) {
  return [
    { key: 'overview', label: 'Overview', icon: 'home', pages: [P('overview', 'Overview', 'Every center at once: who came, follow-up, programs and what is coming.')] },
    { key: 'attendance', label: 'Attendance', icon: 'check', pages: [P('attendance', 'Attendance', 'Every center’s Sundays side by side, and each center’s follow-up.')] },
    { key: 'people', label: 'People', icon: 'people', pages: [P('people', 'People', 'Leaders, members and informal members of every center, and promising members.')] },
    { key: 'plans', label: 'Plans', icon: 'cal', pages: [P('plans', 'Plans', 'HQ’s own plans and every center’s calendar.', [
      S('mine', 'HQ plans & activities', 'What HQ plans and does, for all centers or one.'),
      S('monthly', 'Monthly activities', 'One month of every center as a table: Sunday programs, department plans and events, with how each went.', 'Monthly'),
      S('performance', 'Performance', 'How each center is doing against its plan, and timely help from HQ.'),
      S('calendar', 'Calendar · all centers', 'Every center’s planned dates in one month grid, with clashes marked.'),
      S('events', 'HQ events', 'HQ’s events for the centers.'),
      S('teaching', 'Teaching plan', 'The teaching HQ plans for each center and Sunday.'),
    ])] },
    ...(perm.finance ? [{ key: 'finance', label: 'Finance', icon: 'card', pages: [P('finance', 'Finance', 'Each center’s budget and money, in its own currency.')] }] : []),
    { key: 'messages', label: 'Messages', icon: 'mail', header: true, badge: unread, pages: [P('messages', 'Messages', 'Messages between HQ and the centers.')] },
    ...(admin ? [{ key: 'admin', label: 'App admin', icon: 'settings', header: true, pages: [P('users', 'App admin', 'Accounts, roles and the settings of the app.', adminSubs(perm, admin))] }] : []),
  ];
}

// where a page sits: its section, the page, and the tab shown
export function locate(tree, page, sub) {
  for (const s of tree) for (const p of s.pages) if (p.key === page) {
    const t = p.subs?.length ? p.subs.find((x) => x.key === sub) || p.subs[0] : null;
    return { section: s, page: p, sub: t };
  }
  return null;
}
