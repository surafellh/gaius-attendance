import { useEffect, useState } from 'react';

/* The help guide: what each page is for and how to use it, in plain words for a new person.
   HelpButton opens it from the top-right corner; it opens on the page you are looking at. */

const ICON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6" /><path d="M12 17.2v.1" />
  </svg>
);

const START = [
  'Sign in with the email and password you chose. If you are new, tap "New leader? Create an account", choose your center, and wait for your center’s coordinator to approve you.',
  'The menu across the top has the main sections. Each section may have tabs under it. Your phone shows the same sections at the bottom of the screen.',
  'Changes save as you go. If you make a mistake, the undo arrow at the top undoes it (Ctrl+Z on a computer), and the redo arrow brings it back.',
  'Simple view shows the main things. Studio mode (the layers button at the top) shows every detail and column. Use it when you want the full picture.',
  'The language is English or Amharic (አማ). Change it under your account menu (the round button at the top right).',
];

const ROLES = [
  ['Coordinator', 'Runs the center. Edits everything and approves new people in the center.'],
  ['Follow-up leader', 'Marks attendance, edits people, follow-up and plans.'],
  ['Center leader / Leader / Viewer', 'Sees the center. Can add phone calls and downloads as allowed. Viewers cannot see profiles.'],
  ['HQ roles (Founder, Director, HQ follow-up, HQ staff)', 'See every center on the HQ side. Editing depends on the HQ access given to them (view or edit).'],
  ['Admin', 'Everything, plus app admin: users, roles, centers, and settings.'],
];

// key = the page key the app uses; hq = shown on the HQ side
const PAGES = [
  { key: 'home', title: 'Dashboard', what: 'A summary of the center: how many came on the latest Sunday, how that compares with last week, who needs a call, and the programs for the month or semester.',
    how: ['The number tiles show the latest Sunday. Small arrows show the change from last week.', 'Use the month picker to compare this month with the month before it.', 'Programs show the current month by default. Switch to "Semester" to see the whole semester.', 'Long lists scroll inside their card.'] },
  { key: 'attendance', title: 'Sunday sheet', what: 'Where Sunday attendance is recorded. Each row is a person and each column is a Sunday of the semester.',
    how: ['Pick the Sunday at the top.', 'Tap or type a status for each person: Present, Absent, Late, and so on.', 'Dots under each name show attendance since the semester began.', 'Use the arrow keys or Tab to move between cells, like a spreadsheet.'] },
  { key: 'calls', title: 'Calls', what: 'A list of people who were absent and should get a phone call. New comers who have not yet joined are not on this list.',
    how: ['Open a person and record the call, the date and the reason if they shared one.', 'Phone numbers are shown only to people allowed to see them.'] },
  { key: 'people', title: 'Everyone', what: 'The full list of people in the center, with their category, phone, and attendance.',
    how: ['Search by name.', 'Open a person to see their profile, their attendance, and their roadmap.', 'Choose which columns show under Settings → People columns.'] },
  { key: 'leadership', title: 'Leadership', what: 'The people in leadership positions and their assignments. Visible only to people allowed to see profiles.',
    how: ['Open a leader to see their responsibilities and history.'] },
  { key: 'roadmap', title: 'Roadmap', what: 'The teaching path for each person: which lessons they have taken and which come next.',
    how: ['Tick a lesson when it is taught to a person.', 'Lessons link to the program topics of the semester.'] },
  { key: 'calendar', title: 'Calendar', what: 'A month view of the center’s programs, meetings and activities, with clashes highlighted when two things fall on the same day.',
    how: ['Use the arrows to move between months.', 'A red mark or banner means two items overlap on the same day. Move one of them to fix it.'] },
  { key: 'plans', title: 'Plans & budget', what: 'The semester plan: tasks, the department and person responsible, the date, and the budget.',
    how: ['Add a plan item, or upload the semester template (English or Amharic) to add many at once.', 'Achievement (a tab here) shows how well the plan was carried out: done, late and not done, by task, department, center and responsible person. Choose a period, then download Excel or PDF.', 'Dates are checked; an impossible date is flagged so you can fix it in place.', 'Budgets follow the currency set for the center.'] },
  { key: 'meeting', title: 'Meetings', what: 'Meetings, their agenda items and the decisions taken.',
    how: ['Create a meeting, add agenda items, and record decisions and who will follow them up.'] },
  { key: 'departments', title: 'Departments', what: 'The departments of the center and their members. Shown in Studio mode.',
    how: ['Add a department, then add its members.'] },
  { key: 'finance', title: 'Admin & finance', what: 'Money in and out of the center, and the assets the center owns.',
    how: ['Add an entry for money in or out. Choose its category and department.', 'Use the period picker and filters (direction, category, department, search) to narrow the list.', 'Assets are listed separately with their value and location.'] },
  { key: 'messages', title: 'Messages', what: 'Messages between the center and HQ.',
    how: ['Write a message and send it. Unread messages are counted on the envelope icon.'] },
  { key: 'users', title: 'App admin', both: true, what: 'Who has an account, their center, their role and HQ access. Also the settings that control roles, pages, downloads, languages and centers.',
    how: ['Approve new accounts and set their roles.', 'Settings → Roles & access: change what each role is allowed to do.', 'Settings → Centers: add a center, set its currency, and turn its features on or off.', 'Settings → Language: choose the language of the app and add your own translations.'] },
  { key: 'downloads', title: 'Downloads and reports', both: true, what: 'Excel and PDF reports of attendance, people, plans and finance.',
    how: ['Tap the download icon at the top, choose the report, the period and the language, then download.'] },
  // HQ side
  { key: 'hq-overview', title: 'HQ overview', what: 'All centers at once: attendance, people who need a call, leaders, and first-time comers, with a focus filter to look at one center.', hq: true,
    how: ['Use the focus filter to choose one center or all centers.', 'Open a center to see its report.'] },
  { key: 'hq-attendance', title: 'HQ attendance', what: 'Attendance of every center side by side for the chosen period.', hq: true,
    how: ['Pick the period and compare the centers.'] },
  { key: 'hq-people', title: 'HQ people', what: 'Promising members and people to follow across centers.', hq: true,
    how: ['Filter by center to see its list.'] },
  { key: 'hq-plans', title: 'HQ plans', what: 'HQ’s own activities and plans for all centers or one center, with the HQ calendar, the teaching plan and the performance of each center, including timely help from HQ.', hq: true,
    how: ['Add an HQ activity and choose whether it is for all centers or one center.', 'Upload an HQ semester template to add many activities at once.', 'Performance shows how each center is doing against its plan.'] },
  { key: 'hq-finance', title: 'HQ finance', what: 'Money of each center, in its own currency, and the finance of centers that keep their accounts separately.', hq: true,
    how: ['Filter by center, category or period.', 'Totals are shown per currency; they are not added together across currencies.'] },
  { key: 'hq-messages', title: 'HQ messages', what: 'Messages between HQ and the centers.', hq: true,
    how: ['Choose a center, read its messages, and reply.'] },
];

export function HelpButton({ page, hq }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <>
      <button className="top-icon help-btn" onClick={() => setOpen(true)} aria-label="Help: how this page works" title="Help">{ICON}</button>
      {open && <HelpSheet page={page} hq={hq} onClose={() => setOpen(false)} />}
    </>
  );
}

function HelpSheet({ page, hq, onClose }) {
  // the page you are on first; the other pages of this side after it
  const sameSide = PAGES.filter((p) => p.both || !!p.hq === !!hq);
  const current = PAGES.find((p) => p.key === page);
  const ordered = [...(current && (current.both || !!current.hq === !!hq) ? [current] : []), ...sameSide.filter((p) => p.key !== page)];
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet help-sheet" role="dialog" aria-modal="true" aria-label="Help" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head">
          <h3>Help</h3>
          <button className="btn small" onClick={onClose}>Close</button>
        </div>

        <h4 className="help-h">Start here</h4>
        <ol className="help-list">{START.map((s) => <li key={s}>{s}</li>)}</ol>

        <h4 className="help-h">Who can do what</h4>
        <dl className="help-roles">{ROLES.map(([r, d]) => <div key={r}><dt>{r}</dt><dd>{d}</dd></div>)}</dl>
        <p className="small muted">Your role decides what you see and change. If something is missing, ask your coordinator or the admin.</p>

        <h4 className="help-h">{hq ? 'HQ pages' : 'Pages'}</h4>
        {ordered.map((p) => (
          <details key={p.key} className="help-page" open={p.key === page}>
            <summary>{p.title}{p.key === page ? <span className="tag lime">this page</span> : null}</summary>
            <p>{p.what}</p>
            <ul>{p.how.map((h) => <li key={h}>{h}</li>)}</ul>
          </details>
        ))}
        {!current && <p className="small muted">Open any page above to read how it works.</p>}
      </div>
    </div>
  );
}
