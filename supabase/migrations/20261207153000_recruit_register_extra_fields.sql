-- Additive registration fields. Existing accounts keep working (all new
-- columns are nullable). Required-ness for new sign-ups is enforced in
-- recruit_register. Touches only recruit_ objects.

alter table public.recruit_users
  add column if not exists personal_gmail text,
  add column if not exists previous_experience text,
  add column if not exists clubs_societies text,
  add column if not exists join_reason text,
  add column if not exists hours_per_week integer,
  add column if not exists project_idea text,
  add column if not exists date_of_birth date;

alter table public.recruit_users
  drop constraint if exists recruit_users_gmail_fmt,
  drop constraint if exists recruit_users_experience_len,
  drop constraint if exists recruit_users_clubs_len,
  drop constraint if exists recruit_users_join_reason_len,
  drop constraint if exists recruit_users_hours_range,
  drop constraint if exists recruit_users_project_idea_len,
  drop constraint if exists recruit_users_dob_age;

alter table public.recruit_users
  add constraint recruit_users_gmail_fmt
    check (personal_gmail is null or personal_gmail ~ '^[a-z0-9._%+\-]+@gmail\.com$'),
  add constraint recruit_users_experience_len
    check (previous_experience is null or char_length(previous_experience) between 1 and 2000),
  add constraint recruit_users_clubs_len
    check (clubs_societies is null or char_length(clubs_societies) between 1 and 500),
  add constraint recruit_users_join_reason_len
    check (join_reason is null or char_length(join_reason) between 1 and 1000),
  add constraint recruit_users_hours_range
    check (hours_per_week is null or (hours_per_week >= 1 and hours_per_week <= 40)),
  add constraint recruit_users_project_idea_len
    check (project_idea is null or char_length(project_idea) between 1 and 1000),
  add constraint recruit_users_dob_age
    check (
      date_of_birth is null
      or (
        date_of_birth <= (current_date - interval '13 years')
        and date_of_birth > (current_date - interval '36 years')
      )
    );

comment on column public.recruit_users.personal_gmail is 'Personal Gmail collected at registration.';
comment on column public.recruit_users.previous_experience is 'Optional previous experience.';
comment on column public.recruit_users.clubs_societies is 'Clubs or societies the applicant is in, or aims to join.';
comment on column public.recruit_users.join_reason is 'Why the applicant wants to join the club.';
comment on column public.recruit_users.hours_per_week is 'Hours per week the applicant can give the club (1-40).';
comment on column public.recruit_users.project_idea is 'Optional project idea.';
comment on column public.recruit_users.date_of_birth is 'Applicant date of birth; age must be 13-35 at registration.';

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
    'personalGmail', u.personal_gmail,
    'previousExperience', u.previous_experience,
    'clubsSocieties', u.clubs_societies,
    'joinReason', u.join_reason,
    'hoursPerWeek', u.hours_per_week,
    'projectIdea', u.project_idea,
    'dateOfBirth', u.date_of_birth,
    'isAdmin', u.is_admin,
    'createdAt', u.created_at
  );
$fn$;

revoke all on function public.recruit_user_json(public.recruit_users) from public, anon, authenticated;

drop function if exists public.recruit_register(text, text, text, text, text);
drop function if exists public.recruit_register(text, text, text, text, text, text, text, text, text, integer, text, date);

create function public.recruit_register(
  p_name text,
  p_mobile text,
  p_entry_number text,
  p_hostel text,
  p_password text,
  p_personal_gmail text,
  p_previous_experience text,
  p_clubs_societies text,
  p_join_reason text,
  p_hours_per_week integer,
  p_project_idea text,
  p_date_of_birth date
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
  v_gmail text := lower(btrim(coalesce(p_personal_gmail, '')));
  v_experience text := btrim(coalesce(p_previous_experience, ''));
  v_clubs text := btrim(coalesce(p_clubs_societies, ''));
  v_reason text := btrim(coalesce(p_join_reason, ''));
  v_idea text := btrim(coalesce(p_project_idea, ''));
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
  if v_gmail = '' then
    raise exception 'Enter a personal Gmail address';
  end if;
  if v_gmail !~ '^[a-z0-9._%+\-]+@gmail\.com$' then
    raise exception 'Use a Gmail address ending in @gmail.com';
  end if;
  if v_experience = '' then
    v_experience := null;
  elsif char_length(v_experience) > 2000 then
    raise exception 'Previous experience must be at most 2000 characters';
  end if;
  if v_clubs = '' then
    raise exception 'Say which clubs or societies you are part of, or aim to join';
  end if;
  if char_length(v_clubs) > 500 then
    raise exception 'Clubs or societies must be at most 500 characters';
  end if;
  if v_reason = '' then
    raise exception 'Say why you want to join the club';
  end if;
  if char_length(v_reason) > 1000 then
    raise exception 'Keep that under 1000 characters';
  end if;
  if v_idea = '' then
    v_idea := null;
  elsif char_length(v_idea) > 1000 then
    raise exception 'Project idea must be at most 1000 characters';
  end if;
  if p_hours_per_week is null
     or p_hours_per_week < 1
     or p_hours_per_week > 40 then
    raise exception 'Enter whole hours between 1 and 40';
  end if;
  if p_date_of_birth is null then
    raise exception 'Enter your date of birth';
  end if;
  if p_date_of_birth > (current_date - interval '13 years')
     or p_date_of_birth <= (current_date - interval '36 years') then
    raise exception 'You must be between 13 and 35';
  end if;
  if exists (
    select 1 from public.recruit_users
    where lower(entry_number) = lower(v_entry)
  ) then
    raise exception 'That entry number is already registered';
  end if;

  insert into public.recruit_users (
    name, mobile, entry_number, hostel, password_hash, is_admin,
    personal_gmail, previous_experience, clubs_societies, join_reason,
    hours_per_week, project_idea, date_of_birth
  )
  values (
    v_name,
    v_mobile,
    v_entry,
    v_hostel,
    extensions.crypt(p_password, extensions.gen_salt('bf')),
    false,
    v_gmail,
    v_experience,
    v_clubs,
    v_reason,
    p_hours_per_week,
    v_idea,
    p_date_of_birth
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

revoke all on function public.recruit_register(text, text, text, text, text, text, text, text, text, integer, text, date) from public;
grant execute on function public.recruit_register(text, text, text, text, text, text, text, text, text, integer, text, date) to anon, authenticated;

create or replace function public.recruit_admin_overview(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  uid uuid;
  v_admin boolean;
  result jsonb;
begin
  uid := public.recruit_user_id_for_token(p_token);
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select is_admin into v_admin from public.recruit_users where id = uid;
  if not coalesce(v_admin, false) then
    raise exception 'Admin only';
  end if;

  select coalesce(jsonb_agg(person.row_data order by person.created_at), '[]'::jsonb)
  into result
  from (
    select
      usr.created_at,
      public.recruit_user_json(usr) || jsonb_build_object(
        'progress', coalesce((
          select jsonb_agg(public.recruit_progress_json(pr) order by pr.ps_slug)
          from public.recruit_progress pr
          where pr.user_id = usr.id
        ), '[]'::jsonb)
      ) as row_data
    from public.recruit_users usr
  ) person;

  return jsonb_build_object('users', result);
end;
$fn$;

revoke all on function public.recruit_admin_overview(text) from public;
grant execute on function public.recruit_admin_overview(text) to anon, authenticated;
