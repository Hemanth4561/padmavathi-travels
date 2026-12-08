-- Run this ONCE in Supabase Dashboard > SQL Editor, after supabase.sql. Safe to run again.
-- Adds: owner/admin roles, owner-only user management, and vehicle photo storage.

-- Public visitors can read approved reviews and available vehicles without
-- querying the admins table. Admins can read all rows for management.
drop policy if exists "Anyone can read approved reviews" on public.reviews;
create policy "Anyone can read approved reviews"
on public.reviews for select to anon, authenticated
using (status = 'approved');

drop policy if exists "Admins can read all reviews" on public.reviews;
create policy "Admins can read all reviews"
on public.reviews for select to authenticated
using (exists (select 1 from public.admins where admins.user_id = auth.uid()));

drop policy if exists "Anyone can read available vehicles" on public.vehicles;
create policy "Anyone can read available vehicles"
on public.vehicles for select to anon, authenticated
using (is_available = true);

drop policy if exists "Admins can read all vehicles" on public.vehicles;
create policy "Admins can read all vehicles"
on public.vehicles for select to authenticated
using (exists (select 1 from public.admins where admins.user_id = auth.uid()));

-- 1. Roles ------------------------------------------------------------------
alter table public.admins add column if not exists role text not null default 'admin';
alter table public.admins drop constraint if exists admins_role_check;
alter table public.admins add constraint admins_role_check check (role in ('owner', 'admin'));

-- 2. Make the business owner the OWNER (EDIT THE EMAIL BELOW) -----------------
insert into public.admins (user_id, role)
select id, 'owner' from auth.users
where lower(email) = lower('owner@example.com')
on conflict (user_id) do update set role = 'owner';

-- 3. Owner-only helper functions ---------------------------------------------
create or replace function public.is_owner()
returns boolean
language sql security definer stable
set search_path = public
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid() and role = 'owner'
  );
$$;

create or replace function public.list_users()
returns table (
  id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed boolean,
  role text
)
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  return query
  select u.id, u.email::text, u.created_at, u.last_sign_in_at,
         (u.email_confirmed_at is not null), a.role
  from auth.users u
  left join public.admins a on a.user_id = u.id
  order by u.created_at desc;
end;
$$;

create or replace function public.add_admin_by_email(admin_email text)
returns void
language plpgsql security definer
set search_path = public, auth
as $$
declare
  target uuid;
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  select u.id into target from auth.users u
  where lower(u.email) = lower(trim(admin_email));
  if target is null then
    raise exception 'No account found for that email. Ask them to create an account on the sign-in page first.';
  end if;
  insert into public.admins (user_id, role) values (target, 'admin')
  on conflict (user_id) do nothing;
end;
$$;

create or replace function public.set_admin(target uuid, make_admin boolean)
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own access.'; end if;
  if make_admin then
    insert into public.admins (user_id, role) values (target, 'admin')
    on conflict (user_id) do nothing;
  else
    delete from public.admins where user_id = target and role <> 'owner';
  end if;
end;
$$;

create or replace function public.delete_user(target uuid)
returns void
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not public.is_owner() then raise exception 'Not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot delete your own account.'; end if;
  if exists (select 1 from public.admins where user_id = target and role = 'owner') then
    raise exception 'The owner account cannot be deleted.';
  end if;
  delete from auth.users where id = target;
end;
$$;

-- Only signed-in users may call these (each one re-checks that the caller is the owner).
revoke all on function public.is_owner() from public, anon;
revoke all on function public.list_users() from public, anon;
revoke all on function public.add_admin_by_email(text) from public, anon;
revoke all on function public.set_admin(uuid, boolean) from public, anon;
revoke all on function public.delete_user(uuid) from public, anon;
grant execute on function public.is_owner() to authenticated;
grant execute on function public.list_users() to authenticated;
grant execute on function public.add_admin_by_email(text) to authenticated;
grant execute on function public.set_admin(uuid, boolean) to authenticated;
grant execute on function public.delete_user(uuid) to authenticated;

-- 4. Vehicle photo storage ----------------------------------------------------
-- Public bucket (anyone can view photos); only admins can upload, replace or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vehicle-photos', 'vehicle-photos', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = true,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "Admins can view vehicle photos" on storage.objects;
create policy "Admins can view vehicle photos"
on storage.objects for select to authenticated
using (bucket_id = 'vehicle-photos'
       and exists (select 1 from public.admins where admins.user_id = auth.uid()));

drop policy if exists "Admins can upload vehicle photos" on storage.objects;
create policy "Admins can upload vehicle photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'vehicle-photos'
            and exists (select 1 from public.admins where admins.user_id = auth.uid()));

drop policy if exists "Admins can update vehicle photos" on storage.objects;
create policy "Admins can update vehicle photos"
on storage.objects for update to authenticated
using (bucket_id = 'vehicle-photos'
       and exists (select 1 from public.admins where admins.user_id = auth.uid()))
with check (bucket_id = 'vehicle-photos'
            and exists (select 1 from public.admins where admins.user_id = auth.uid()));

drop policy if exists "Admins can delete vehicle photos" on storage.objects;
create policy "Admins can delete vehicle photos"
on storage.objects for delete to authenticated
using (bucket_id = 'vehicle-photos'
       and exists (select 1 from public.admins where admins.user_id = auth.uid()));
