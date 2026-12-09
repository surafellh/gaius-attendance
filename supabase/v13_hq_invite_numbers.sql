-- Gaius release 10: invite HQ people by email, person numbers from the database, switching a new comer
-- active / inactive by hand, known absences (away until) and call results. Run once after v12_temp_login.sql. Safe to run more than once.

-- ── 1. person numbers (S.N): the database gives the next free one ───────────────────────────────
-- The number is unique across ALL centers, but a center only sees its own people, so the app could pick a
-- number another center already uses ("registering does not work"). A sequence never repeats a number.
create sequence if not exists public.people_sn_seq;
select setval('public.people_sn_seq', greatest((select coalesce(max(sn), 0) from public.people), 1));
alter table public.people alter column sn set default nextval('public.people_sn_seq');
grant usage, select on sequence public.people_sn_seq to authenticated;

-- ── 2. a new comer switched active / inactive by hand: the Sunday it applies from ─────────────────
alter table public.people add column if not exists nc_set_on date;

-- ── 2b. known absences, and what happened when someone was called ───────────────────────────────
-- "Away until" on a person (travel, exams, illness…): the forecast leaves them out until that date.
alter table public.people add column if not exists away_until date;
alter table public.people add column if not exists away_note text;
-- a call from the app: answered (also ticks "called") or no answer, and when
alter table public.attendance add column if not exists call_result text check (call_result in ('answered','no_answer'));
alter table public.attendance add column if not exists call_at timestamptz;

-- ── 3. invitations: the admin invites someone by email with their HQ role ──────────────────────
create table if not exists public.invites (
  email text primary key,                 -- lower case
  full_name text,
  role text not null,                     -- the account's role: an HQ role, or a center role for someone on both sides
  hq_role text,                           -- the HQ role when role is a center role
  hq_access text not null default 'view' check (hq_access in ('view','edit')),
  center_id int references public.centers(id),
  invited_by uuid default auth.uid(),
  created_at timestamptz default now(),
  used_at timestamptz
);
alter table public.invites enable row level security;
drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

-- when the invited person signs up (or the account is made below), their account gets the invited role
create or replace function public.apply_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare inv public.invites;
begin
  select * into inv from public.invites where email = lower(new.email) and used_at is null;
  if found then
    new.role := inv.role;
    new.hq_role := inv.hq_role;
    new.hq_access := inv.hq_access;
    new.center_id := coalesce(inv.center_id, new.center_id);
    new.full_name := coalesce(nullif(trim(inv.full_name), ''), new.full_name);
    if new.title = 'Asked for HQ access' then new.title := null; end if;
    update public.invites set used_at = now() where email = inv.email;
  end if;
  return new;
end $$;
revoke execute on function public.apply_invite() from public, anon, authenticated;
drop trigger if exists apply_invite on public.profiles;
create trigger apply_invite before insert on public.profiles for each row execute function public.apply_invite();

/* invite_hq: the admin only.
   · p_hq_role: an HQ role (founder, director, hq_followup, hq_staff or one the admin added)
   · p_center_role / p_center: optional – someone who also works in a center (both sides)
   · p_temp: true = make the account now with a temporary password (shown once);
             false = they sign up themselves with this email and get the role at once, no approval needed
   An account that already exists gets the HQ role straight away. */
create or replace function public.invite_hq(p_email text, p_name text, p_hq_role text, p_access text default 'view',
    p_center_role text default null, p_center int default null, p_temp boolean default true)
returns table (out_password text, out_new boolean, out_existing boolean)
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  v_email text := lower(trim(p_email));
  v_role text;
  v_hq text;
  v_access text := case when p_access = 'edit' then 'edit' else 'view' end;
  v_existing uuid;
  v_prof public.profiles;
  v_uid uuid;
  v_pw text;
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Only the admin can invite HQ people'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Check the email address'; end if;
  if not exists (select 1 from public.app_roles where key = p_hq_role and side = 'hq') then raise exception 'Choose an HQ role'; end if;
  if nullif(p_center_role, '') is not null then
    if not exists (select 1 from public.app_roles where key = p_center_role and side = 'center') then raise exception 'Choose a center role'; end if;
    if p_center is null or not exists (select 1 from public.centers where id = p_center) then raise exception 'Choose the center'; end if;
    v_role := p_center_role; v_hq := p_hq_role;           -- both sides: center role + HQ role
  else
    v_role := p_hq_role; v_hq := null;                    -- HQ only
  end if;

  select id into v_existing from auth.users where email = v_email;
  if v_existing is not null then
    select * into v_prof from public.profiles where user_id = v_existing;
    if v_prof.role = 'admin' then raise exception 'That account is the admin and can already see everything'; end if;
    if nullif(p_center_role, '') is null and v_prof.role is not null and v_prof.role not in ('pending', 'former')
       and exists (select 1 from public.app_roles where key = v_prof.role and side = 'center') then
      -- someone already working in a center keeps that role and gets the HQ role on top
      update public.profiles set hq_role = p_hq_role, hq_access = v_access,
        title = case when title = 'Asked for HQ access' then null else title end where user_id = v_existing;
    else
      update public.profiles set role = v_role, hq_role = v_hq, hq_access = v_access,
        center_id = coalesce(case when v_hq is not null then p_center end, center_id),
        full_name = coalesce(nullif(trim(p_name), ''), full_name),
        title = case when title = 'Asked for HQ access' then null else title end where user_id = v_existing;
    end if;
    if p_temp then
      v_pw := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', 'xyz');
      update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')),
        email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = v_existing;
    end if;
    return query select v_pw, false, true;
    return;
  end if;

  -- a new person: keep the invitation (used when the account is made, now or when they sign up)
  insert into public.invites (email, full_name, role, hq_role, hq_access, center_id, invited_by, used_at)
  values (v_email, nullif(trim(p_name), ''), v_role, v_hq, v_access, case when v_hq is not null then p_center end, auth.uid(), null)
  on conflict (email) do update set full_name = excluded.full_name, role = excluded.role, hq_role = excluded.hq_role,
    hq_access = excluded.hq_access, center_id = excluded.center_id, invited_by = excluded.invited_by, created_at = now(), used_at = null;

  if not p_temp then
    return query select null::text, false, false;
    return;
  end if;

  v_pw := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', 'xyz');
  v_uid := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', coalesce(nullif(trim(p_name), ''), v_email), 'temporary', true),
      now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      'email', v_uid::text, now(), now(), now());
  -- the sign-up trigger made the profile and apply_invite gave it the role
  return query select v_pw, true, false;
end $$;
revoke execute on function public.invite_hq(text, text, text, text, text, int, boolean) from public, anon;
grant execute on function public.invite_hq(text, text, text, text, text, int, boolean) to authenticated;
