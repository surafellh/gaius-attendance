-- Gaius release 9: temporary passwords. An admin or a coordinator gives a person an account with a
-- temporary password (no email confirmation needed). The person signs in with it, then changes it under Account.
-- Run once after run_v8_to_v11.sql. Safe to run more than once. The regular sign-up still works as before.

create extension if not exists pgcrypto with schema extensions;

create or replace function public.create_temp_login(p_email text, p_name text, p_role text, p_center int default null)
returns table (out_password text, out_new boolean)
language plpgsql security definer set search_path = public, auth, extensions as $$
declare
  me_role text := public.my_role();
  v_email text := lower(trim(p_email));
  v_center int;
  v_uid uuid;
  v_existing uuid;
  v_pw text;
begin
  if me_role is null then raise exception 'Sign in first'; end if;
  if me_role <> 'admin' and not (public.has_cap('approve') and public.is_center_role(me_role)) then
    raise exception 'Only the admin or a coordinator can give temporary passwords';
  end if;
  if not exists (select 1 from public.app_roles where key = p_role and side = 'center') then
    raise exception 'Choose a center role';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Check the email address'; end if;
  -- a coordinator works only for their own center; the admin chooses the center
  v_center := case when me_role = 'admin' then coalesce(p_center, 1) else public.my_center() end;
  if v_center is null then raise exception 'Your account has no center'; end if;

  v_pw := translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', 'xyz');  -- 12 letters and digits
  select id into v_existing from auth.users where email = v_email;

  if v_existing is not null then
    -- an account that already exists: a new temporary password only for someone in this center
    if me_role <> 'admin' and not exists (select 1 from public.profiles where user_id = v_existing and center_id = v_center) then
      raise exception 'That email belongs to an account outside your center';
    end if;
    update auth.users set encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now()
      where id = v_existing;
    return query select v_pw, false;
    return;  -- RETURN QUERY does not end the function: stop here
  end if;

  v_uid := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
      extensions.crypt(v_pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}',
      jsonb_build_object('full_name', coalesce(nullif(trim(p_name), ''), v_email), 'center_id', v_center::text, 'temporary', true),
      now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_uid,
      jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      'email', v_uid::text, now(), now(), now());
  -- the sign-up trigger made the profile; give it the role and the center
  update public.profiles set role = p_role, center_id = v_center where user_id = v_uid;
  return query select v_pw, true;
end $$;

revoke execute on function public.create_temp_login(text, text, text, int) from public, anon;
grant execute on function public.create_temp_login(text, text, text, int) to authenticated;
