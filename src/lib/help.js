/* Help content: every page, the tabs inside it, and questions people ask (how-to and troubleshooting).
   The Help panel opens on the page and tab on screen, and its search box answers typed questions from this list.
   Plain words for a new leader. Keep answers short and say where to tap. */

export const START = [
  'Sign in with your email and password. New here? On the first page tap Sign up, choose your center, and wait for your coordinator to approve you.',
  'The sections (Home, Attendance, People, Plans, Finance) are across the top – at the bottom on a phone. Under them, one row shows every page and tab of that section, grouped by page; on a phone slide the row sideways. Messages (✉) and App admin (⚙) are icons at the top right.',
  'Every page works the same way: what you are looking at (period, month, filters, search) is on the left; what you can do (download, upload, add, register) is on the right, with the main action last. On a phone the other actions are under More.',
  'Changes save as you go, except the Sunday sheet, which has a Save button. Undo (↶) at the top takes back your last change; redo (↷) puts it back.',
  'Simple shows the main things. Studio (the layers button) shows every column and detail.',
  'Language: your round account button at the top right → Language. English, Amharic, or page by page.',
  'The ? button opens this help on the page you are on. Type a question in the box to search all the answers.',
];

export const ROLES = [
  ['Coordinator (አገልግሎት አስተባባሪ)', 'Runs the center: edits everything, approves new accounts, gives temporary passwords.'],
  ['Follow-up leader', 'Marks attendance, edits people, follow-up and plans.'],
  ['Center leader, Leader, Viewer', 'See the center. Viewers do not see profiles or phone numbers.'],
  ['HQ roles (Founder, Director, HQ follow-up, HQ staff)', 'See every center on the HQ side. "Edit" HQ access lets them add HQ plans and events.'],
  ['Admin', 'Everything, plus users, roles, centers and settings for the whole ministry.'],
];
export const ROLES_NOTE = 'What each role can do is set by the admin under App admin → Roles & access, so your center may differ.';

/* pages: key = the page key the app uses. tabs = the tabs inside the page (label as on screen). */
export const PAGES = [
  { key: 'home', title: 'Dashboard', side: 'center',
    what: 'How the center is doing: who came on the chosen Sunday, the change from last week, who needs a call, the programs, and charts for the period you pick.',
    how: ['Pick the Sunday with the arrows at the top; the tiles follow it.', 'The small ▲▼ numbers on tiles are the change from the Sunday before.', 'The bar under the tiles (Sem 1, Sem 2, Whole year, 12 months, year, month) sets the period of the charts and lists.', 'Month to month compares the month you pick with the month before it.', 'Programs shows the current month; switch to Semester to see all of it. Long lists scroll inside their card.', 'Tap a group in a chart legend to show only that group; tap again to show all.'] },
  { key: 'attendance', title: 'Sunday sheet', side: 'center',
    what: 'The attendance register: one row per person, one column per Sunday of the month, grouped by leaders, members, informal members and new comers.',
    how: ['Use the arrows to change month.', 'Tap a box and choose Present or Absent. Nothing is saved until you press Save at the bottom.', 'A light red ✕ is an automatic absence for an inactive new comer; choose Present if they came.', 'Tap a Sunday’s heading to record its program (kind, topic, teacher/minister).', 'Paste a program report and Export this month are at the top right (under More on a phone).', 'Month and Sem. columns show each person’s own rate.'] },
  { key: 'calls', title: 'Calls', side: 'center',
    what: 'Who to call this week: leaders, members, active informal members and active new comers who missed Sundays.',
    how: ['Four lists: came last Sunday but not this one, missed 2 Sundays in a row, missed 3 in a row, and promising new comers.', '“Was consistent · 4+ in a row” beside a name means they had come 4 or more Sundays in a row before missing.', 'New comers are on the missed lists only if, in the last 3 months, they came 2 Sundays in a row or 3+ Sundays.', 'Longer absences, one-time comers and new comers who went inactive are on the Other lists tab.', 'Open a person to record the call and the reason they gave.', 'Who invited a new comer shows under their name, to tell similar names apart.'] },
  { key: 'callsmore', title: 'Other lists', side: 'center',
    what: 'The follow-up lists beyond this week’s calls.',
    how: ['Missed 4+ in a row – this semester: their last Sunday was in this semester.', 'Missed 4+ in a row – from previous semesters: they stopped before this semester began.', 'On both: new comers who were ever regular (2 in a row or 3+ Sundays, any time); informal members only if they came in the last 3 months.', 'Came only once: every one-time comer, most recent first – the same whichever Sunday you choose.', 'New comers who went inactive this month.'] },
  { key: 'people', title: 'Everyone', side: 'center',
    what: 'Everyone in the center, like a spreadsheet: the name stays put while you scroll sideways through the details.',
    how: ['Search by name, phone or who invited them; use the group chips to filter.', 'Type straight into a box; it saves when you leave the box.', 'Change someone’s group in the Group column – the old group is kept in their history.', 'Register someone adds one person. Fill from attendance fills first Sundays and first teachings from the records.', 'Contacts gives names and phone numbers by group, to copy or download.', 'Tap a new comer’s group (New comer · active) to switch them to Inactive or back to Active.', 'Studio shows every profile column.'] },
  { key: 'leadership', title: 'Leadership', side: 'center',
    what: 'The leadership path: leadership candidates (members being prepared) → potential leaders (in the leadership team) → leaders, with regular evaluations.',
    how: ['Open a person to move them along the path or to record an evaluation.', 'Each evaluation scores the same areas, so growth shows over months.', 'The areas are edited under Criteria.'] },
  { key: 'roadmap', title: 'Roadmap', side: 'center',
    what: 'The teaching roadmap: which lessons each person has taken and which they still need.',
    how: ['Filter by a lesson to see who took it and who still needs it.', 'Pick several groups at once (for example leaders and members).', 'A lesson counts as taken when the person was present on a Sunday it was taught, or it was their first teaching.', 'Mark which programs are roadmap lessons under Lessons.'] },
  { key: 'bulk', title: 'Bulk upload', side: 'center',
    what: 'Many people, past attendance, or a semester of programs at once, from an Excel sheet.',
    how: ['Download the template, fill it in Excel (or paste your own list into it), then upload it here.', 'You see every row first: problems are shown in red and those rows are skipped.', 'People: names already in the app are skipped, or only their empty details are filled – you choose.', 'Attendance: one column per Sunday, P or A. Names not in the app are added as new comers.', 'Programs: one row per Sunday; each row replaces the program already set for that Sunday.', 'Everything is saved into your own center.'] },
  { key: 'calendar', title: 'Calendar', side: 'center',
    tabs: [
      { label: 'Month', what: 'A month grid of programs, plans, meetings and events, coloured by department.', how: ['Use the arrows to change month.', 'A red mark means two things fall on the same day – move one.', 'Monthly and any-time plans show in the strip above the grid.'] },
      { label: 'Teaching plan', what: 'The teachings planned for each Sunday, by HQ or by the center.', how: ['Add the teacher and topic for a Sunday, or see what HQ planned for your center.'] },
      { label: 'Events', what: 'HQ events and the center’s events side by side, to reconcile HQ’s plan with ours.', how: ['Check that HQ events and your own do not clash.'] },
    ],
    what: 'Everything with a date: programs, plans, meetings and events.', how: [] },
  { key: 'plans', title: 'Plans & budget', side: 'center',
    tabs: [
      { label: 'Plans', what: 'The semester plan: each department’s activities, dates, responsible person and budget.', how: ['Add a plan, or Upload a semester plan from the template (English or Amharic) to add many at once.', 'Set whether a plan is on dates, every week, in months or any time.', 'Mark plans Done or Not done; Not done needs a reason. Postponing needs approval.', 'Open a plan to edit it or move it to another week or month.'] },
      { label: 'Achievement', what: 'How well the plan was carried out: by department, activity, responsible person and month.', how: ['Pick the period at the top.', 'Download as Excel or PDF.'] },
      { label: 'Budget', what: 'Planned budget totals by department and by month.', how: [] },
      { label: 'Month-end request', what: 'The list of next month’s plans that need money, to give to admin & finance.', how: ['Untick plans you will not ask budget for.', 'Postponed plans move into the next month’s request.'] },
    ],
    what: 'The semester plan, its budget and how it went.', how: [] },
  { key: 'meeting', title: 'Meetings', side: 'center',
    what: 'The leaders’ meeting: its agenda, suggested points from this week, and notes and decisions.',
    how: ['Add agenda points before the meeting; suggestions come from follow-up and coming events.', 'Write notes and decisions, and who follows each up.', 'The meeting day is set by the coordinator under App admin → Users & roles.'] },
  { key: 'departments', title: 'Departments', side: 'center',
    what: 'The center’s departments, who leads and serves in each, and how each department’s plans are going. Shown in Studio.',
    how: ['Add a department, then its leader and members.'] },
  { key: 'finance', title: 'Admin & finance', side: 'center',
    tabs: [
      { label: 'Center', what: 'The center’s details: address, meeting day and time, contacts.', how: [] },
      { label: 'Assets', what: 'What the center owns: item, value, where it is.', how: ['Type in the table like a spreadsheet.'] },
      { label: 'Money in / out', what: 'Money that comes in and goes out.', how: ['Add an entry with its category and department.', 'Filter by period, direction, category, department or text.', 'Planned budget vs spent compares the plan with what was spent.'] },
    ],
    what: 'Everything about the center itself: its details, what it owns, and its money.', how: [] },
  { key: 'messages', title: 'Messages', side: 'both',
    what: 'Messages between the center and HQ.', how: ['Write and send. The envelope at the top counts unread messages.'] },
  { key: 'users', title: 'App admin', side: 'both',
    tabs: [
      { label: 'Users & roles', what: 'Who has an account, their role, center and HQ access.', how: ['Approve new accounts by giving them a role.', 'Give a temporary password: for someone who can’t confirm their email.', 'Admin: Invite an HQ person gives someone an HQ role by email – with a temporary password now, or they sign up with that email and go straight in.', 'Set a person who left to Former.', 'The leaders’ meeting day and time are set here.', 'Admin: View as a role shows exactly what that role sees.'] },
            { label: 'Roles & access', what: 'What each role is allowed to do. Tick or untick abilities; add a new role.', how: [] },
      { label: 'Centers', what: 'Add a center and choose its currency, finance set-up and features.', how: [] },
      { label: 'Dashboard', what: 'Which cards and tiles each side sees, and in what order.', how: [] },
      { label: 'People columns', what: 'Which columns the People page shows in Simple and Studio.', how: [] },
      { label: 'Downloads', what: 'Which downloads exist, who may use them, and hidden columns.', how: [] },
      { label: 'Role names', what: 'What each role is called in the app.', how: [] },
      { label: 'Calendar, finance & lists', what: 'Calendar rules, finance categories and the lists used in forms.', how: [] },
      { label: 'Language · ቋንቋ', what: 'The ministry’s default language and your own translations.', how: ['Words still in English on Amharic pages appear in Your translations once you open those pages; type the Amharic there.'] },
      { label: 'Backup', what: 'Download everything as one file, and restore from it.', how: ['Restore replaces data – make a fresh backup first.'] },
      { label: 'Backup & landing page', what: 'Backup and restore, and the text of the public landing page (English and Amharic).', how: [] },
    ],
    what: 'Accounts, roles and the settings of the app.', how: [] },
  // HQ side
  { key: 'hq-overview', title: 'HQ overview', side: 'hq',
    what: 'All centers at once: total present, leaders, members, informal members, first-time comers, charts and what is coming up.',
    how: ['Focus (top) shows one center or all centers on every HQ page.', 'Tap a center to open its report.', 'The download icon (⤓) at the top downloads any center’s data.', 'Plans → Monthly shows the month of every center as one table.'] },
  { key: 'hq-attendance', title: 'HQ attendance', side: 'hq',
    what: 'Every center, every Sunday, and each center’s follow-up lists (leaders, members and informal members only).',
    how: ['Tap a number to see the names.'] },
  { key: 'hq-people', title: 'HQ people', side: 'hq',
    what: 'Leaders, members and informal members of every center, promising members, and the HQ roadmap lessons.', how: ['Use Focus to see one center.'] },
  { key: 'hq-plans', title: 'HQ plans', side: 'hq',
    tabs: [
      { label: 'HQ plans & activities', what: 'What HQ itself plans and does, for all centers or one.', how: ['Add an activity, its owner, dates and status, or upload the HQ template.'] },
      { label: 'Monthly', what: 'One month of every center as a table: each Sunday’s program and how many came, the department plans due that month with done / not done and the reason, events and HQ activities.', how: ['Change month with the arrows.', 'The chips hide or show Sunday programs, department plans, events and HQ activities.', 'By center groups the rows per center; By date mixes the centers in date order.', 'Excel, PDF or Copy table to share it.'] },
      { label: 'Performance', what: 'How each center is doing against its plan, departments across centers, and timely help from HQ.', how: [] },
      { label: 'Calendar · all centers', what: 'Every center’s planned dates in one month grid, with clashes marked.', how: [] },
      { label: 'HQ events', what: 'HQ’s events for the centers.', how: [] },
      { label: 'Teaching plan', what: 'The teachings HQ plans for each center and Sunday.', how: [] },
    ],
    what: 'HQ’s own plans and every center’s calendar.', how: [] },
  { key: 'hq-finance', title: 'HQ finance', side: 'hq',
    what: 'Each center’s budget and money in and out, in its own currency. Centers record their entries; HQ reads them.',
    how: ['Filter by center, period and category.', 'Totals are per currency, never added across currencies.', 'Centers that keep finance separately are shown on their own.'] },
  { key: 'hq-messages', title: 'HQ messages', side: 'hq', what: 'Messages between HQ and the centers.', how: ['Choose a center, read and reply.'] },
];

/* questions: q = the question, a = the answer (lines), k = extra search words, p = pages where it shows first */
export const FAQ = [
  // accounts and signing in
  { q: 'How do I get an account?', a: ['On the first page tap Sign up, enter your name, email and a password, and choose your center.', 'Confirm the email Supabase sends you, then sign in.', 'You see a waiting screen until your coordinator or the admin approves you.'], k: 'sign up register join new account create', p: ['start', 'users'] },
  { q: 'I signed up but it says I am waiting for approval', a: ['Your coordinator (or the admin) approves you under App admin → Users & roles by giving you a role.', 'Tell them you have signed up; once they do, refresh the page.'], k: 'pending waiting approve approval', p: ['start', 'users'] },
  { q: 'The confirmation email did not arrive', a: ['Look in spam or promotions.', 'The free email service sends only a few emails an hour – wait a little and try again.', 'Quicker: ask your coordinator for a temporary password. It needs no email.'], k: 'email confirm confirmation not received spam link', p: ['start'] },
  { q: 'I forgot my password', a: ['On the sign-in page tap Forgot password?, enter your email and open the link on the same device to choose a new one.', 'No email? Ask your coordinator or the admin for a temporary password.'], k: 'forgot reset password lost', p: ['start'] },
  { q: 'I got a temporary password. What now?', a: ['Sign in with your email and that password.', 'Then change it: account button (top right) → Account → new password.'], k: 'temporary password change', p: ['start'] },
  { q: 'How do I give someone a temporary password?', a: ['App admin → Users & roles → Give a temporary password.', 'Enter their name, email and role (the admin also picks the center), then Create temporary password.', 'The password shows once – copy it and give it to them in person or by phone. If they already had an account, their old password stops working.', 'A coordinator can do this only for their own center.'], k: 'temporary password give create account without email', p: ['users'] },
  { q: 'How do I invite someone to HQ by email?', a: ['App admin → Users & roles → Invite an HQ person (admin only).', 'Enter their name and email, the HQ role and whether they may edit HQ plans. If they also serve in a center, choose their center role and center.', 'Make the account now: a temporary password appears once – or let them sign up with that email: they confirm their email and go straight in, no approval.', 'Copy the ready message, or open it in email, and send it to them.', 'Someone who already has an account gets the HQ role at once. Invitations not used yet are listed; Cancel removes one.'], k: 'invite hq person email add hq user role director staff', p: ['users'] },
  { q: 'Invite shows an error about the database', a: ['The admin must run v13_hq_invite_numbers.sql once in Supabase → SQL Editor. After that inviting works.'], k: 'invite error sql function database', p: ['users'] },
  { q: 'The temporary password form shows an error', a: ['The admin must run the file v12_temp_login.sql once in Supabase → SQL Editor. After that it works.'], k: 'temporary password error sql function', p: ['users'] },
  { q: 'How do I change my center?', a: ['Only the admin can move an account to another center: App admin → Users & roles → Center.'], k: 'change center move', p: ['users'] },
  { q: 'Someone left the ministry. How do I remove their access?', a: ['App admin → Users & roles → set their role to Former. Their records stay; they can no longer see anything.'], k: 'remove user left former delete access', p: ['users'] },
  { q: 'How do I switch between the HQ side and the center side?', a: ['If your account has both a center role and an HQ role, a switch button sits in the top bar (and in the account menu on the HQ side).'], k: 'hq side center side switch both roles', p: ['hq-overview', 'home'] },
  // attendance
  { q: 'How do I record Sunday attendance?', a: ['Attendance → Sunday sheet. Tap each person’s box for that Sunday and choose Present or Absent.', 'Press Save at the bottom – nothing is saved until you do.'], k: 'mark attendance present absent record sunday tick', p: ['attendance'] },
  { q: 'My marks did not save', a: ['The Sunday sheet saves only when you press Save. The bar at the bottom shows how many changes are unsaved.', 'If you change month or leave with unsaved marks, the app warns you first.'], k: 'not saved lost marks disappeared save', p: ['attendance'] },
  { q: 'I can’t mark someone – their box is grey', a: ['The person’s first Sunday is after that Sunday, so they weren’t with us yet.', 'If they were coming before, change their First Sunday on the People page, or choose “before records”.', 'People added as “before records” can be marked on every Sunday of the semester they were registered in.'], k: 'cannot tick grey disabled box before records first sunday', p: ['attendance', 'people'] },
  { q: 'What does the light red ✕ mean?', a: ['An automatic absence for an inactive new comer. If they came, choose Present – they become active again.'], k: 'red x auto absent inactive', p: ['attendance'] },
  { q: 'How do I add the program (teaching, topic, teacher) for a Sunday?', a: ['Tap the Sunday’s heading in the Sunday sheet and fill it in.', 'For a whole month: Paste a program report, at the top right of the Sunday sheet (the Amharic monthly report works as it is).', 'For a whole semester: People → Bulk upload → Programs.'], k: 'program topic teacher minister teaching sunday report', p: ['attendance', 'bulk', 'home'] },
  { q: 'How do I paste the monthly program report?', a: ['Attendance → Sunday sheet → Paste a program report (top right; under More on a phone). Check the Ethiopian year, paste the report (one line per Sunday: month day - teacher - program - topic), check the preview and save.', 'Headings and the Event lines are skipped by themselves.'], k: 'paste report amharic monthly program', p: ['attendance'] },
  { q: 'How do I register a newcomer on Sunday?', a: ['Attendance → Register (or People → Register someone). Enter the name, phone and who invited them; they are marked present that Sunday.', 'For someone who is not a new comer, choose their group and “before records” if they were coming before.'], k: 'new comer register add person first time', p: ['attendance', 'people'] },
  { q: 'Why is the total present different from the rate?', a: ['Total present counts everyone who came.', 'The rate counts only leaders and members, because they are the fixed list we expect every week. New comers and informal members are counted, not rated.', 'Senior leaders are not in the rate or the leader count.'], k: 'rate percentage total present wrong different', p: ['home', 'attendance', 'hq-overview'] },
  { q: 'When does a new comer become active or inactive?', a: ['Every new comer starts active. After 4 absences in a row they become inactive; 3 of their last 4 Sundays make them active again.', 'Each Sunday keeps the status it had, so old numbers never change.', 'To switch someone by hand: People → tap their group in the Group column, or tap their name on the Sunday sheet → New comer status → Active or Inactive. It counts from the latest Sunday on; after that the rule above carries on.'], k: 'active inactive new comer status switch change manually', p: ['attendance', 'home', 'calls'] },
  { q: 'When is a new comer ready to become a member?', a: ['Ready = 6 months since their first Sunday and 70%+ of the Sundays since then (the admin can change both). Leaders still decide.', '“Promising” = a new comer, active or not, who came 60%+ of the Sundays since their first visit (after at least 4 Sundays) or 60%+ of their last 12 Sundays, and is not missing 4+ in a row right now. A slow start or missing 4 in a row earlier doesn’t take them off. The admin sets these numbers in App admin › Calendar, finance & lists › New comers.'], k: 'member ready promising six months 6', p: ['home', 'people', 'hq-people'] },
  { q: 'Who is on the call list?', a: ['Came last Sunday, missed this one; missed 2 in a row; missed 3 in a row: leaders, members, active informal members, and new comers who in the last 3 months came 2 Sundays in a row or 3+ Sundays at any time.', 'Missed 4+ in a row comes in two lists: since this semester began (their last Sunday was in this semester) and since a previous semester (they stopped before it began). Both: new comers who were ever regular (2 Sundays in a row or 3+ Sundays at any time, no time limit); informal members only if they came at least once in the last 3 months.', 'Came only once: every new comer who has come only once, the most recent at the top – a list to keep and call when needed. It is the same whichever Sunday you choose.', 'Each list says its rule under its title.'], k: 'calls call list follow up needs a call missed', p: ['calls', 'home', 'hq-attendance'] },
  // people
  { q: 'How do I add many people at once?', a: ['People → Bulk upload → People and profiles. Download the template, fill it (or paste your list into it), upload it, check the preview, save.', 'Names already in your center are skipped, or only their empty details are filled.'], k: 'bulk upload many excel import list', p: ['bulk', 'people'] },
  { q: 'The bulk upload shows problems in some rows', a: ['Rows with a problem are skipped; fix them in Excel and upload again (rows already saved are skipped as existing).', 'Phone: 09… or +2519…. Date: 2026-11-30 or 30/11/2026 (day first). Category: Leader, Senior Leader, Member, Active Informal Member, Inactive Informal Member or New Comer. Attendance marks: P or A.'], k: 'bulk problem error row phone date category wrong', p: ['bulk'] },
  { q: 'Can I undo a bulk upload?', a: ['No – undo (↶) covers changes made one by one. Upload a few rows first to check; fix a wrong upload on the People page.'], k: 'undo bulk upload mistake', p: ['bulk'] },
  { q: 'How do I copy the names and phone numbers of new comers (or any group)?', a: ['People → Everyone → Contacts. Tick the groups; people are listed by group, then by when they registered (the latest last).', 'Tick any people (not only neighbours) and press Copy ticked, or Copy this group, or Copy all.', 'Copy as Message gives numbered lines for WhatsApp/Telegram; Spreadsheet gives columns for Excel. Download Excel is there too.'], k: 'contacts phone numbers copy export new comers list share whatsapp telegram', p: ['people'] },
  { q: 'I can’t see phone numbers', a: ['Your role doesn’t have the phone-numbers ability. Ask your coordinator or the admin.'], k: 'phone hidden not visible numbers', p: ['people', 'calls'] },
  { q: 'How do I change someone’s group (member, leader…)?', a: ['People → Everyone → Group column, or open the person. The change is kept in their history, so old weeks still count them in the group they were in.'], k: 'change group category member leader informal', p: ['people'] },
  { q: 'Two people have the same name', a: ['Add who invited them – it shows under their name in follow-up and helps tell them apart. When you type a name, the app suggests the closest people.'], k: 'same name similar duplicate invited by', p: ['people', 'calls'] },
  { q: 'A person shows “before records”. How do I fix the date?', a: ['People → Everyone → First Sunday: type the date they first came. Or press Fill from attendance to fill it from the records.'], k: 'before records first sunday date joined', p: ['people'] },
  { q: 'How do I remove a person?', a: ['Open the person → Mark as left. They leave the lists but their history stays; find them under the Left / archived chip, and Bring back undoes it.'], k: 'remove delete person archive left', p: ['people'] },
  { q: 'How do I assign a responsible leader to follow someone?', a: ['Open the person (or People in Studio) → Responsible. Changes keep a record of who followed them before.'], k: 'responsible leader follow assign', p: ['people', 'calls'] },
  // plans, calendar, meeting
  { q: 'How do I upload the semester plan?', a: ['Plans → Plans & budget → Upload a semester plan. Download the template (English, Amharic or both), fill one row per activity with department, responsible, dates and budget, and upload.', 'Impossible dates are flagged so you can fix them before saving. Plans then appear on the calendar.'], k: 'upload plan template semester amharic excel six month 6', p: ['plans', 'bulk', 'calendar'] },
  { q: 'How do I move a plan to another week or month?', a: ['Open the plan and change its date or month. Postponing asks for a reason and approval; it then moves into the next month’s request.'], k: 'move plan postpone reschedule', p: ['plans', 'calendar'] },
  { q: 'A plan says “Reason needed”', a: ['Its month ended and it was not marked done. Open it and mark Done, or Not done with the reason.'], k: 'reason needed not done plan month end', p: ['plans'] },
  { q: 'The calendar shows a red mark', a: ['Two programs or plans fall on the same day. Move one if they clash.'], k: 'red overlap clash calendar same day', p: ['calendar', 'hq-plans'] },
  { q: 'How do I change the leaders’ meeting day?', a: ['App admin → Users & roles → Leaders’ meeting day and time (coordinator or admin).'], k: 'meeting day wednesday time change', p: ['meeting', 'users'] },
  // downloads, language, settings
  { q: 'How do I switch a new comer to inactive (or back to active)?', a: ['People → Everyone: tap the person’s group (New comer · active). Or on the Sunday sheet tap their name.', 'Under New comer status choose Active or Inactive. It applies from the latest Sunday on; earlier Sundays keep what they had.', 'After that the usual rule carries on: 4 absences in a row → inactive, 3 of the last 4 Sundays → active.', 'You need an account that can mark attendance.'], k: 'new comer active inactive switch change status manual', p: ['people', 'attendance', 'calls'] },
  { q: 'Registering a new person fails, or says the number is taken', a: ['This is fixed: the app now finds a free person number by itself, even when another center uses the next one.', 'For a lasting fix the admin runs v13_hq_invite_numbers.sql once in Supabase → SQL Editor; the database then gives each new person a number.', 'A person is known by their name, who invited them and their phone. The same name with a different phone or inviter is a different person and registers fine. The same name with the same phone or inviter is the same person, so it is not added twice. The same name with no phone or inviter on either: add one of them, or tick “It’s a different person”.'], k: 'register registration not working fails error similar name duplicate number sn', p: ['people', 'attendance', 'bulk'] },
  { q: 'How do I download a table I see on the screen?', a: ['Every table has a Download button at its top right (⤓ on a phone).', 'Tap it and choose Excel, PDF or Copy table – you get the table as it is on the screen, as a clean table.', 'Columns & filters… lets you leave out columns, keep only some sections (for example one center or one group), filter by a column such as Type, Status or Center, or keep only rows containing a word.', 'Copy table pastes straight into Excel, Google Sheets or Telegram.'], k: 'download table excel pdf copy columns filter export this table screen', p: ['home', 'attendance', 'people', 'plans', 'calendar', 'finance', 'hq-overview', 'hq-attendance', 'hq-people', 'hq-plans', 'hq-finance', 'downloads'] },
  { q: 'How do I call someone from the app and record it?', a: ['Tap the phone button next to the person (Calls, or Attendance → Forecast). Your phone opens the call.', 'When you come back, the app asks: Yes, we talked (ticks “called”), No answer (noted, so someone tries again), or Didn’t call.', 'Tapping alone never ticks anything – only your answer does.'], k: 'call phone button record called no answer track', p: ['calls', 'forecast', 'callsmore'] },
  { q: 'Someone is travelling or has exams – how do I mark that?', a: ['Open the person (tap their name) → Away until: pick the date and, if you like, why. Save.', 'The forecast leaves them out until that date, and Calls shows “away until …” beside their name. Clear it when they are back.'], k: 'away travel exams sick absent until date known absence', p: ['people', 'calls', 'forecast'] },
  { q: 'Does the forecast know about New Year, Genna and Fasika?', a: ['Yes. Each center says when it celebrates them – the Sunday before the holiday (the default), the Sunday on or after it, or not at all – in App admin › Centers › What each center uses. That Sunday is marked in the forecast (for example “Genna (Christmas) celebration”).', 'How much more (or fewer) people come is learned from past celebration Sundays compared with the 4 Sundays before them. Until one has been recorded, it is marked but the number is not changed.'], k: 'holiday new year enkutatash genna christmas fasika easter celebration forecast', p: ['forecast'] },
  { q: 'Do calls change the forecast?', a: ['Yes. Call from the app (phone button) and answer “Yes, we talked”, or tick “called” on the Calls page.', 'The forecast learns from this center’s own ticked calls how much more often called people come back (it needs about 15 ticked calls), counts the calls already made this week, and shows how many more could come if you call the rest.'], k: 'calls forecast called tick effect more people come back', p: ['forecast', 'calls'] },
  { q: 'Which new comers should we reach before Sunday?', a: ['Attendance → Forecast → Who to reach before (next Sunday): everyone who missed last Sunday and every new comer seen in the last 3 months (even if they came), each with their own chance of coming.', 'Four groups: Could go either way (40–70%) – start here; Probably not (15–40%) – they are slipping; Not likely (under 15%), in two groups – came in the last 6 months (who came most often first, then the most recent) and not seen for 6 months; Likely to come (70%+) – a short welcome or reminder.', 'Narrow it to new comers, leaders & members or informal members; copy the names and phones, or call from the phone button.', 'The chance comes from the forecast model, learned from this center’s own Sundays.'], k: 'new comer before sunday proactive chance likely call encourage forecast', p: ['forecast', 'calls', 'attendance'] },
  { q: 'How many people should we expect on the coming Sundays?', a: ['Attendance → Forecast tab (the next Sunday’s number also shows on top of Calls). Tap it to open: the next 3 Sundays – the coming one is the one to act on – with the likely range (2 Sundays in 3 fall inside) and the almost-sure range (9 in 10), a chart, and who to call first.', 'Each person gets a chance of coming, learned from this center’s last 6 months: how long they have been away, how often they came lately and how long they have been around. The chances are carried forward week by week, added up, and blended with the trend of the weekly totals. The planned program and, after about a year of records, the time of year adjust it.', 'The range is how far off the same method was on past Sundays, and the card shows that test next to simple guesses such as “same as last Sunday”.', '“Calls can beat it” lists the people who are away, the likeliest to come first. Select the top 10 (or any number) and copy their names and phone numbers, or download the list as Excel or PDF.'], k: 'expected expect forecast predict how many next sunday coming sundays target attendance estimate who to call top', p: ['attendance', 'home', 'calls'] },
  { q: 'How do I download a report?', a: ['Tap the download icon (⤓) at the top, choose the report, the period, the groups and the file language, then download Excel or PDF. Copy table copies it to paste elsewhere.', 'Reports include: month, 6-month summary, programs only, follow-up, profiles, plans.'], k: 'download export report excel pdf print copy table', p: ['downloads', 'home', 'attendance', 'plans'] },
  { q: 'How does HQ download a center’s data?', a: ['On the HQ side tap the download icon (⤓) at the top, or open a center and tap Download its data.', 'Choose the center at the top, then any report or record: monthly attendance, semester summary, plans, programs, profiles, calls, events, meetings, or Everything in one workbook.', 'Excel, PDF or Copy table, in English or Amharic.'], k: 'hq download center data export excel report', p: ['hq-overview', 'hq-attendance', 'hq-people', 'hq-plans', 'hq-finance'] },
  { q: 'Where does HQ see what each center did this month?', a: ['HQ → Plans → Monthly.', 'Pick the month with the arrows. The first table counts each center’s Sundays, programs and plans; the second lists everything: Sunday programs (with how many came), department plans (done, not done and the reason), events and HQ activities.', 'Show it By center or By date, hide types with the chips, and download it as Excel or PDF, or copy it.'], k: 'monthly activities month table hq programs plans events report', p: ['hq-plans', 'hq-overview'] },
  { q: 'I only want the programs (no attendance numbers) in a report', a: ['Download → the programs-only report.'], k: 'programs only report coordination', p: ['downloads'] },
  { q: 'How do I switch to Amharic?', a: ['Account button (top right) → Language: English, አማርኛ, or Page by page (for example people in English and plans in Amharic). Downloads have their own file language.'], k: 'amharic language english translate', p: ['users'] },
  { q: 'Some words are still in English on Amharic pages', a: ['Names and typed text stay as typed. For other words, the admin can add the Amharic under App admin → Language → Your translations.'], k: 'english words not translated amharic', p: ['users'] },
  { q: 'What is the difference between Simple and Studio?', a: ['Simple shows the main things. Studio shows every column, tab and detail. Switch with the layers button at the top.'], k: 'simple studio more columns details hidden', p: ['home', 'people'] },
  { q: 'What does undo cover?', a: ['Your changes since you opened the app, one by one (Ctrl+Z / Ctrl+Y on a computer). Not bulk uploads or restores.'], k: 'undo redo mistake', p: ['home'] },
  { q: 'A page says “run the SQL” or “needs the SQL”', a: ['A database update hasn’t been run yet. The admin runs the latest SQL file once in Supabase → SQL Editor; the page then works.'], k: 'sql error run notice database settings locked', p: ['users'] },
  { q: 'Settings or roles don’t save', a: ['Only the admin changes settings. If you are the admin, run_v8_to_v11.sql has to have been run once in Supabase.'], k: 'settings not saving roles access locked', p: ['users'] },
  { q: 'The app looks old after an update', a: ['Refresh the page (or close and reopen it on your phone).'], k: 'old version update refresh not changed', p: ['home'] },
  { q: 'How do I make a backup?', a: ['App admin → Backup → Download a backup now. Keep the file safe. Restore replaces data, so make a new backup before restoring.'], k: 'backup restore download safety', p: ['users'] },
  { q: 'How do I add a new center?', a: ['Admin: App admin → Centers → Add. Choose its currency (dollars for international centers), whether its finance is kept separately, and which features it uses.'], k: 'new center add international currency dollar', p: ['users'] },
  { q: 'How do I let a role do more (or less)?', a: ['Admin: App admin → Roles & access. Tick the abilities for each role, or add a new role.'], k: 'access permission role ability can not edit view only', p: ['users'] },
  { q: 'I can only view, not edit', a: ['Your role is view-only for this. Ask your coordinator or the admin; they can change your role or what the role may do.'], k: 'cannot edit view only read only disabled', p: ['home', 'people', 'plans'] },
  { q: 'How do I message HQ?', a: ['The envelope at the top → write the message → Send.'], k: 'message hq contact', p: ['messages'] },
  // HQ
  { q: 'How do I look at one center only?', a: ['Use Focus at the top of the HQ pages: choose the center, or All centers.'], k: 'focus filter one center hq', p: ['hq-overview', 'hq-people', 'hq-plans', 'hq-attendance'] },
  { q: 'Why are new comers not named on the HQ side?', a: ['HQ sees leaders, members and informal members by name; new comers are counted in the totals but kept with the center.'], k: 'hq new comers names hidden', p: ['hq-overview', 'hq-people'] },
];

/* search: score each question and page by the words of the query */
const STOP = new Set('a an the to of in on is are i my me how do does can cant t s what why when where who it its for and or with this that be not we our someone somebody anyone get got'.split(' '));
const words = (s) => (s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w && !STOP.has(w));
const stem = (w) => w.replace(/(ing|ed|es|s)$/, '');

export function searchHelp(query) {
  const qs = words(query).map(stem);
  if (!qs.length) return [];
  const score = (text, boost = 1) => {
    const ws = words(text).map(stem);
    return qs.reduce((n, q) => n + (ws.includes(q) ? 2 : ws.some((w) => w.startsWith(q) || (q.length > 3 && w.includes(q))) ? 1 : 0), 0) * boost;
  };
  const hits = [
    ...FAQ.map((f) => ({ kind: 'q', item: f, s: score(f.q, 2) + score(f.k, 2) + score(f.a.join(' ')) })),
    ...PAGES.flatMap((p) => [
      { kind: 'page', item: p, s: score(p.title, 2) + score(p.what) + score(p.how.join(' ')) * 0.5 },
      ...(p.tabs || []).map((t) => ({ kind: 'tab', item: t, page: p, s: score(t.label, 2) + score(t.what) + score(t.how.join(' ')) * 0.5 })),
    ]),
  ].filter((h) => h.s > 0);
  return hits.sort((a, b) => b.s - a.s).slice(0, 8);
}
