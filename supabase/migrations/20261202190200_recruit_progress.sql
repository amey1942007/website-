-- Progress and admin reads. Callers must pass a live session token.

drop function if exists public.recruit_progress_json(public.recruit_progress);
create function public.recruit_progress_json(p public.recruit_progress)
returns jsonb
language sql
stable
security invoker
set search_path = public, extensions
as $fn$
  select jsonb_build_object(
    'psSlug', p.ps_slug,
    'status', p.status,
    'attempts', p.attempts,
    'bestScore', p.best_score,
    'testsPassed', p.tests_passed,
    'testsTotal', p.tests_total,
    'currentLevel', p.current_level,
    'code', p.code,
    'textAnswer', p.text_answer,
    'links', p.links,
    'files', p.files,
    'payload', p.payload,
    'updatedAt', p.updated_at,
    'submittedAt', p.submitted_at
  );
$fn$;

revoke all on function public.recruit_progress_json(public.recruit_progress) from public, anon, authenticated;

drop function if exists public.recruit_save_progress(text, text, text, numeric, integer, integer, integer, text, text, jsonb, jsonb, jsonb, boolean);
create function public.recruit_save_progress(
  p_token text,
  p_ps_slug text,
  p_status text,
  p_score numeric,
  p_tests_passed integer,
  p_tests_total integer,
  p_level integer,
  p_code text,
  p_text text,
  p_links jsonb,
  p_files jsonb,
  p_payload jsonb,
  p_attempt boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  uid uuid;
  existing public.recruit_progress;
  v_found boolean;
  v_status text;
  v_score numeric;
  v_level integer;
  v_attempts integer;
  v_submitted timestamptz;
  v_tests_passed integer;
  v_tests_total integer;
  v_code text;
  v_text text;
  v_links jsonb;
  v_files jsonb;
  v_payload jsonb;
  saved public.recruit_progress;
begin
  uid := public.recruit_user_id_for_token(p_token);
  if uid is null then
    raise exception 'Not signed in';
  end if;
  if exists (select 1 from public.recruit_users where id = uid and is_admin) then
    raise exception 'Admin accounts do not submit';
  end if;
  if p_ps_slug not in (
    'coding-kinematics',
    'coding-drone-farm',
    'mech-basketball',
    'mech-cad',
    'elec-power-board',
    'elec-filter'
  ) then
    raise exception 'Unknown problem';
  end if;
  if p_status is null or p_status not in ('in_progress', 'submitted', 'completed') then
    raise exception 'Invalid status';
  end if;
  if p_code is not null and char_length(p_code) > 200000 then
    raise exception 'Code is too large';
  end if;
  if p_text is not null and char_length(p_text) > 20000 then
    raise exception 'Text is too large';
  end if;
  if p_links is not null and (jsonb_typeof(p_links) <> 'array' or jsonb_array_length(p_links) > 4) then
    raise exception 'Invalid links';
  end if;
  if p_files is not null and (jsonb_typeof(p_files) <> 'array' or jsonb_array_length(p_files) > 12) then
    raise exception 'Too many files';
  end if;
  if p_files is not null and exists (
    select 1
    from jsonb_array_elements(p_files) elem
    where coalesce(elem->>'path', '') not like (uid::text || '/%')
       or position('..' in coalesce(elem->>'path', '')) > 0
  ) then
    raise exception 'Invalid file path';
  end if;
  if p_payload is not null and octet_length(p_payload::text) > 500000 then
    raise exception 'Submission payload is too large';
  end if;

  select * into existing
  from public.recruit_progress
  where user_id = uid and ps_slug = p_ps_slug;
  v_found := found;

  v_status := p_status;
  if v_found and existing.status = 'completed' then
    v_status := 'completed';
  end if;

  if p_score is null then
    v_score := case when v_found then existing.best_score else null end;
  elsif not v_found or existing.best_score is null then
    v_score := p_score;
  else
    v_score := greatest(existing.best_score, p_score);
  end if;

  if p_level is null then
    v_level := case when v_found then existing.current_level else 0 end;
  else
    v_level := greatest(case when v_found then existing.current_level else 0 end, p_level);
  end if;

  v_attempts := case when v_found then existing.attempts else 0 end;
  if coalesce(p_attempt, false) then
    v_attempts := v_attempts + 1;
  end if;

  v_submitted := case when v_found then existing.submitted_at else null end;
  if v_status in ('submitted', 'completed') and v_submitted is null then
    v_submitted := now();
  end if;

  v_tests_passed := coalesce(p_tests_passed, case when v_found then existing.tests_passed else null end);
  v_tests_total := coalesce(p_tests_total, case when v_found then existing.tests_total else null end);
  v_code := coalesce(p_code, case when v_found then existing.code else null end);
  v_text := coalesce(p_text, case when v_found then existing.text_answer else null end);
  v_links := coalesce(p_links, case when v_found then existing.links else '[]'::jsonb end);
  v_files := coalesce(p_files, case when v_found then existing.files else '[]'::jsonb end);
  v_payload := coalesce(p_payload, case when v_found then existing.payload else '{}'::jsonb end);

  insert into public.recruit_progress as row (
    user_id, ps_slug, status, attempts, best_score, tests_passed, tests_total,
    current_level, code, text_answer, links, files, payload, updated_at, submitted_at
  )
  values (
    uid,
    p_ps_slug,
    v_status,
    v_attempts,
    v_score,
    v_tests_passed,
    v_tests_total,
    v_level,
    v_code,
    v_text,
    v_links,
    v_files,
    v_payload,
    now(),
    v_submitted
  )
  on conflict (user_id, ps_slug) do update set
    status = excluded.status,
    attempts = excluded.attempts,
    best_score = excluded.best_score,
    tests_passed = excluded.tests_passed,
    tests_total = excluded.tests_total,
    current_level = excluded.current_level,
    code = excluded.code,
    text_answer = excluded.text_answer,
    links = excluded.links,
    files = excluded.files,
    payload = excluded.payload,
    updated_at = now(),
    submitted_at = excluded.submitted_at
  returning * into saved;

  return public.recruit_progress_json(saved);
end;
$fn$;

drop function if exists public.recruit_my_progress(text);
create function public.recruit_my_progress(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  uid uuid;
  result jsonb;
begin
  uid := public.recruit_user_id_for_token(p_token);
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select coalesce(jsonb_agg(public.recruit_progress_json(p) order by p.ps_slug), '[]'::jsonb)
  into result
  from public.recruit_progress p
  where p.user_id = uid;
  return result;
end;
$fn$;

drop function if exists public.recruit_admin_overview(text);
create function public.recruit_admin_overview(p_token text)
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
      jsonb_build_object(
        'id', usr.id,
        'name', usr.name,
        'mobile', usr.mobile,
        'entryNumber', usr.entry_number,
        'hostel', usr.hostel,
        'isAdmin', usr.is_admin,
        'createdAt', usr.created_at,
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

revoke all on function public.recruit_save_progress(text, text, text, numeric, integer, integer, integer, text, text, jsonb, jsonb, jsonb, boolean) from public;
revoke all on function public.recruit_my_progress(text) from public;
revoke all on function public.recruit_admin_overview(text) from public;

grant execute on function public.recruit_save_progress(text, text, text, numeric, integer, integer, integer, text, text, jsonb, jsonb, jsonb, boolean) to anon, authenticated;
grant execute on function public.recruit_my_progress(text) to anon, authenticated;
grant execute on function public.recruit_admin_overview(text) to anon, authenticated;
