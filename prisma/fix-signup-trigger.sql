-- Run once in the Supabase SQL editor.
-- Fixes "Database error saving new user" on sign up:
-- profiles."updatedAt" is NOT NULL with no default, so the old trigger's insert failed
-- and Supabase rejected the whole sign up. This version also saves the chosen role
-- and can never block a sign up (the app creates the profile itself as a fallback).

alter table public.profiles alter column "updatedAt" set default now();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public  
as $$
begin
  insert into public.profiles (id, email, "fullName", role, "updatedAt")
  values (
    new.id,
    lower(new.email),
    new.raw_user_meta_data->>'full_name',
    case when new.raw_user_meta_data->>'role' = 'ORGANIZER' then 'ORGANIZER'::"Role" else 'ATTENDEE'::"Role" end,
    now()
  )
  on conflict (id) do nothing;
  return new;
exception when others then
  -- Never block the auth sign up; ensureProfile() in the app fills the gap on first login.
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
