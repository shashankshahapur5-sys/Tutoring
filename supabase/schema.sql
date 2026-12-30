-- FINAL REBUILD SQL (matching JS bundle)

drop view if exists public.bookings_with_slots;
drop view if exists public.slots_with_status;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'student',
  created_at timestamptz not null default now()
);

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','admin'));
create unique index if not exists profiles_email_unique on public.profiles (lower(email));

create table if not exists public.availability_slots (
  id bigint generated always as identity primary key,
  slot_date date not null,
  slot_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (slot_date, slot_time)
);

create table if not exists public.bookings (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_id bigint not null references public.availability_slots(id) on delete restrict,
  lesson_date date not null,
  lesson_time time not null,
  name text not null,
  email text not null,
  level text not null,
  subject text not null,
  notes text,
  status text not null default 'pending',
  admin_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.bookings drop constraint if exists bookings_status_check;
alter table public.bookings add constraint bookings_status_check check (status in ('pending','approved','rejected','cancelled'));

drop index if exists bookings_one_active_per_slot;
create unique index bookings_one_active_per_slot on public.bookings (slot_id) where status in ('pending','approved');

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.availability_slots to authenticated;
grant select, insert, update on public.bookings to authenticated;

do 
declare seq_name text;
begin
  select pg_get_serial_sequence('public.bookings','id') into seq_name;
  if seq_name is not null then execute format('grant usage, select on sequence %s to authenticated', seq_name); end if;
  select pg_get_serial_sequence('public.availability_slots','id') into seq_name;
  if seq_name is not null then execute format('grant usage, select on sequence %s to authenticated', seq_name); end if;
end ;

alter table public.profiles enable row level security;
alter table public.availability_slots enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles for select to authenticated using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile" on public.profiles for insert to authenticated with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Read active slots" on public.availability_slots;
create policy "Read active slots" on public.availability_slots for select to authenticated using (is_active = true);

drop policy if exists "Insert own bookings" on public.bookings;
create policy "Insert own bookings" on public.bookings for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "View own bookings" on public.bookings;
create policy "View own bookings" on public.bookings for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Update own bookings limited" on public.bookings;
create policy "Update own bookings limited" on public.bookings for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Admin can view all bookings via profiles" on public.bookings;
create policy "Admin can view all bookings via profiles" on public.bookings
for select to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

drop policy if exists "Admin can update all bookings via profiles" on public.bookings;
create policy "Admin can update all bookings via profiles" on public.bookings
for update to authenticated
using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'))
with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'));

create or replace view public.slots_with_status as
select s.id, s.slot_date, s.slot_time,
exists (select 1 from public.bookings b where b.slot_id = s.id and b.status in ('pending','approved')) as is_booked
from public.availability_slots s
where s.is_active = true;

create or replace view public.bookings_with_slots as
select b.id,b.user_id,b.slot_id,b.name,b.email,b.level,b.subject,b.notes,b.status,b.admin_note,b.reviewed_at,b.created_at,s.slot_date,s.slot_time
from public.bookings b
join public.availability_slots s on s.id = b.slot_id;

grant select on public.slots_with_status to authenticated;
grant select on public.bookings_with_slots to authenticated;

insert into public.availability_slots (slot_date, slot_time)
values
(current_date + 1, '10:00'),
(current_date + 1, '11:00'),
(current_date + 1, '14:00'),
(current_date + 2, '09:00'),
(current_date + 2, '13:00')
on conflict (slot_date, slot_time) do nothing;

delete from public.profiles where lower(email) = 'shashankshahapur5@gmail.com';
insert into public.profiles (id, email, role)
select id, email, 'admin'
from auth.users
where lower(email) = 'shashankshahapur5@gmail.com'
on conflict (id) do update set email = excluded.email, role = 'admin';
