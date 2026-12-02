-- Seed the recruitment admin. Password is hashed with bcrypt.
-- Re-running does not reset the password if the account already exists.
-- Sign-in: entry number `admin`, password `imgrot`.

insert into public.recruit_users (name, mobile, entry_number, hostel, password_hash, is_admin)
select
  'Recruit Admin',
  '0000000000',
  'admin',
  'Club Office',
  extensions.crypt('imgrot', extensions.gen_salt('bf')),
  true
where not exists (
  select 1 from public.recruit_users where lower(entry_number) = 'admin'
);
