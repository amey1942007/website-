-- Custom auth RPCs. Tables stay closed; anon calls only these functions.
-- Helper is not granted to anon. API functions check the session token themselves.

drop function if exists public.recruit_user_id_for_token(text);
create function public.recruit_user_id_for_token(p_token text)
returns uuid
language plpgsql
stable
security invoker
set search_path = public, extensions
as $fn$
declare
  uid uuid;
begin
  if p_token is null or length(p_token) < 32 then
    return null;
  end if;
  select s.user_id into uid
  from public.recruit_sessions s
  where s.token = p_token
    and s.expires_at > now();
  return uid;
end;
$fn$;

revoke all on function public.recruit_user_id_for_token(text) from public, anon, authenticated;

create or replace function public.recruit_user_json(u public.recruit_users)
returns jsonb
language sql
stable
security invoker
set search_path = public, extensions
as $fn$
  select jsonb_build_object(
    'id', u.id,
    'name', u.name,
    'mobile', u.mobile,
    'entryNumber', u.entry_number,
    'hostel', u.hostel,
    'isAdmin', u.is_admin,
    'createdAt', u.created_at
  );
$fn$;

revoke all on function public.recruit_user_json(public.recruit_users) from public, anon, authenticated;

drop function if exists public.recruit_register(text, text, text, text, text);
create function public.recruit_register(
  p_name text,
  p_mobile text,
  p_entry_number text,
  p_hostel text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_mobile text := btrim(coalesce(p_mobile, ''));
  v_entry text := btrim(coalesce(p_entry_number, ''));
  v_hostel text := btrim(coalesce(p_hostel, ''));
  v_user public.recruit_users;
  v_token text;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Enter your full name';
  end if;
  if char_length(regexp_replace(v_mobile, '\D', '', 'g')) < 8
     or char_length(v_mobile) > 20 then
    raise exception 'Enter a valid mobile number';
  end if;
  if v_entry !~ '^[A-Za-z0-9-]{2,32}$' then
    raise exception 'Entry number should be 2-32 letters or digits';
  end if;
  if lower(v_entry) = 'admin' then
    raise exception 'That entry number is reserved';
  end if;
  if char_length(v_hostel) < 2 or char_length(v_hostel) > 80 then
    raise exception 'Enter your hostel';
  end if;
  if p_password is null or char_length(p_password) < 6 or char_length(p_password) > 200 then
    raise exception 'Password must be at least 6 characters';
  end if;
  if exists (
    select 1 from public.recruit_users
    where lower(entry_number) = lower(v_entry)
  ) then
    raise exception 'That entry number is already registered';
  end if;

  insert into public.recruit_users (name, mobile, entry_number, hostel, password_hash, is_admin)
  values (
    v_name,
    v_mobile,
    v_entry,
    v_hostel,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    false
  )
  returning * into v_user;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.recruit_sessions (token, user_id, expires_at)
  values (v_token, v_user.id, now() + interval '14 days');

  return jsonb_build_object(
    'token', v_token,
    'user', public.recruit_user_json(v_user)
  );
end;
$fn$;

drop function if exists public.recruit_login(text, text);
create function public.recruit_login(p_entry_number text, p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_entry text := btrim(coalesce(p_entry_number, ''));
  v_user public.recruit_users;
  v_token text;
begin
  if p_password is null or char_length(p_password) < 1 or char_length(p_password) > 200 then
    raise exception 'Invalid entry number or password';
  end if;

  select * into v_user
  from public.recruit_users
  where lower(entry_number) = lower(v_entry);

  if not found
     or extensions.crypt(p_password, v_user.password_hash) is distinct from v_user.password_hash then
    raise exception 'Invalid entry number or password';
  end if;

  delete from public.recruit_sessions
  where user_id = v_user.id and expires_at < now();

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.recruit_sessions (token, user_id, expires_at)
  values (v_token, v_user.id, now() + interval '14 days');

  return jsonb_build_object(
    'token', v_token,
    'user', public.recruit_user_json(v_user)
  );
end;
$fn$;

drop function if exists public.recruit_logout(text);
create function public.recruit_logout(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
begin
  delete from public.recruit_sessions where token = p_token;
  return jsonb_build_object('ok', true);
end;
$fn$;

drop function if exists public.recruit_me(text);
create function public.recruit_me(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  uid uuid;
  v_user public.recruit_users;
begin
  uid := public.recruit_user_id_for_token(p_token);
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select * into v_user from public.recruit_users where id = uid;
  return public.recruit_user_json(v_user);
end;
$fn$;

revoke all on function public.recruit_register(text, text, text, text, text) from public;
revoke all on function public.recruit_login(text, text) from public;
revoke all on function public.recruit_logout(text) from public;
revoke all on function public.recruit_me(text) from public;

grant execute on function public.recruit_register(text, text, text, text, text) to anon, authenticated;
grant execute on function public.recruit_login(text, text) to anon, authenticated;
grant execute on function public.recruit_logout(text) to anon, authenticated;
grant execute on function public.recruit_me(text) to anon, authenticated;
