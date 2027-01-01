-- Participant tags for the admin panel. Additive only.
-- Does not delete or rewrite recruit_users, recruit_progress, or recruit_grades.
-- NOT APPLIED to production. Apply only after the owner approves.
--
-- trainee: previously selected Robotics Club trainees, matched by normalized name.
-- interview_shortlist: replaced as a set when an admin shortlists the top N compiled results.
-- No email or message is sent.

create table if not exists public.recruit_tags (
  user_id uuid not null references public.recruit_users (id) on delete cascade,
  tag text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, tag),
  constraint recruit_tags_tag check (tag in ('trainee', 'interview_shortlist'))
);

create index if not exists recruit_tags_tag_idx on public.recruit_tags (tag);

alter table public.recruit_tags enable row level security;
revoke all on table public.recruit_tags from public, anon, authenticated;

create or replace function public.recruit_norm_name(p_name text)
returns text
language sql
immutable
as $fn$
  select lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'));
$fn$;

revoke all on function public.recruit_norm_name(text) from public, anon, authenticated;

create or replace function public.recruit_require_admin(p_token text)
returns uuid
language plpgsql
stable
security definer
set search_path = public, extensions
as $fn$
declare
  uid uuid;
  v_admin boolean;
begin
  uid := public.recruit_user_id_for_token(p_token);
  if uid is null then
    raise exception 'Not signed in';
  end if;
  select is_admin into v_admin from public.recruit_users where id = uid;
  if not coalesce(v_admin, false) then
    raise exception 'Admin only';
  end if;
  return uid;
end;
$fn$;

revoke all on function public.recruit_require_admin(text) from public, anon, authenticated;

-- Match the known trainee names to existing participant accounts.
-- A name with no account is left unmatched. This never inserts a recruit_users row.
create or replace function public.recruit_admin_sync_trainees(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_matched integer := 0;
  v_unmatched text[] := '{}';
  v_ambiguous text[] := '{}';
  v_name text;
  v_ids uuid[];
begin
  perform public.recruit_require_admin(p_token);

  foreach v_name in array array[
    'Kyna Rathaur',
    'Akshit Kumar Singh',
    'Vatsala Jindal',
    'Asmi Gupta',
    'Darsh Agrawal',
    'Lakshya Shukla',
    'Nishant Prajapati',
    'Shreyas Mishra',
    'Yash Kapoor',
    'Gauransh Singhal',
    'Nakul Garg',
    'Atishay Jain',
    'Anirudha Gupta',
    'Kovid Singhal',
    'Ayaan Verma'
  ]
  loop
    select coalesce(array_agg(u.id), '{}')
      into v_ids
    from public.recruit_users u
    where u.is_admin = false
      and public.recruit_norm_name(u.name) = public.recruit_norm_name(v_name);

    if coalesce(cardinality(v_ids), 0) = 1 then
      insert into public.recruit_tags (user_id, tag)
      values (v_ids[1], 'trainee')
      on conflict (user_id, tag) do nothing;
      v_matched := v_matched + 1;
    elsif coalesce(cardinality(v_ids), 0) = 0 then
      v_unmatched := array_append(v_unmatched, v_name);
    else
      v_ambiguous := array_append(v_ambiguous, v_name);
    end if;
  end loop;

  return jsonb_build_object(
    'matched', v_matched,
    'unmatched', to_jsonb(v_unmatched),
    'ambiguous', to_jsonb(v_ambiguous)
  );
end;
$fn$;

create or replace function public.recruit_admin_tags(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  result jsonb;
begin
  perform public.recruit_require_admin(p_token);
  select coalesce(jsonb_agg(jsonb_build_object(
    'userId', t.user_id,
    'tag', t.tag,
    'createdAt', t.created_at
  ) order by t.tag, t.created_at), '[]'::jsonb)
  into result
  from public.recruit_tags t;
  return jsonb_build_object('tags', result);
end;
$fn$;

-- Replace the interview shortlist. Previous interview_shortlist rows are removed first.
-- Trainee tags are left unchanged. Submissions and grades are not touched.
create or replace function public.recruit_admin_set_interview_shortlist(p_token text, p_user_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $fn$
declare
  v_id uuid;
begin
  perform public.recruit_require_admin(p_token);
  if p_user_ids is null then
    raise exception 'Shortlist is required';
  end if;
  if cardinality(p_user_ids) > 500 then
    raise exception 'Shortlist is too large';
  end if;

  foreach v_id in array p_user_ids
  loop
    if not exists (select 1 from public.recruit_users where id = v_id and is_admin = false) then
      raise exception 'Shortlist can only include registered participants';
    end if;
  end loop;

  delete from public.recruit_tags where tag = 'interview_shortlist';

  insert into public.recruit_tags (user_id, tag)
  select distinct x, 'interview_shortlist'
  from unnest(p_user_ids) as x;

  return public.recruit_admin_tags(p_token);
end;
$fn$;

revoke all on function public.recruit_admin_sync_trainees(text) from public;
revoke all on function public.recruit_admin_tags(text) from public;
revoke all on function public.recruit_admin_set_interview_shortlist(text, uuid[]) from public;

grant execute on function public.recruit_admin_sync_trainees(text) to anon, authenticated;
grant execute on function public.recruit_admin_tags(text) to anon, authenticated;
grant execute on function public.recruit_admin_set_interview_shortlist(text, uuid[]) to anon, authenticated;
