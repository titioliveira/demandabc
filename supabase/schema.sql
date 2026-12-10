-- Execute uma vez no SQL Editor do projeto Supabase.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  is_resident boolean not null,
  years_in_city smallint check (years_in_city between 0 and 120),
  neighborhood text not null check (char_length(neighborhood) between 2 and 80),
  birth_year smallint not null check (birth_year between 1900 and 2100),
  biological_sex text check (biological_sex in ('M', 'F')),
  privacy_notice_version text not null,
  privacy_consent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint resident_years_consistent check (
    (is_resident and years_in_city is not null) or
    (not is_resident and years_in_city is null)
  )
);

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m jsonb := new.raw_user_meta_data;
 born smallint := (m->>'birth_year')::smallint;
begin
  if m->>'privacy_notice_version' is distinct from '2026-12-v1' then
    raise exception 'Privacy notice consent required';
  end if;
  if born < 1900 or born > extract(year from now())::smallint then
    raise exception 'Invalid birth year';
  end if;
  insert into public.profiles (id, full_name, is_resident, years_in_city, neighborhood, birth_year, biological_sex, privacy_notice_version, privacy_consent_at)
  values (
    new.id,
    trim(m->>'full_name'),
    coalesce((m->>'is_resident')::boolean, false),
    nullif(m->>'years_in_city', '')::smallint,
    trim(m->>'neighborhood'),
    born,
    nullif(m->>'biological_sex', ''),
    m->>'privacy_notice_version',
    now()
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create table if not exists public.demands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (char_length(category) between 2 and 50),
  neighborhood text not null check (char_length(neighborhood) between 2 and 80),
  description text not null check (char_length(description) between 8 and 500),
  created_at timestamptz not null default now()
);
create index if not exists demands_created_at_idx on public.demands(created_at desc);
create table if not exists public.demand_supports (
  demand_id uuid not null references public.demands(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (demand_id, user_id)
);

create table if not exists public.classifieds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 70),
  category text not null check (char_length(category) between 2 and 40),
  neighborhood text not null check (char_length(neighborhood) between 2 and 80),
  description text not null check (char_length(description) between 5 and 350),
  contact text not null check (char_length(contact) between 5 and 120),
  price numeric(12,2) check (price is null or price >= 0),
  price_type text not null default 'negociavel' check (price_type in ('preco', 'mensal', 'hora', 'gratuito', 'negociavel')),
  details jsonb not null default '{}'::jsonb,
  photo_urls text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.classifieds add column if not exists price numeric(12,2);
alter table public.classifieds add column if not exists price_type text not null default 'negociavel';
alter table public.classifieds add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.classifieds add column if not exists photo_urls text[] not null default '{}';
create index if not exists classifieds_created_at_idx on public.classifieds(created_at desc);
create index if not exists classifieds_category_created_idx on public.classifieds(category, created_at desc);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 90),
  category text not null check (char_length(category) between 2 and 40),
  event_date timestamptz not null,
  venue text not null check (char_length(venue) between 2 and 100),
  description text not null default '' check (char_length(description) <= 350),
  created_at timestamptz not null default now()
);
create index if not exists events_date_idx on public.events(event_date);

create table if not exists public.poll_votes (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  choice text not null check (choice in ('Prefeitura', 'Câmara de Vereadores', 'A própria população', 'Todos juntos')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.demands enable row level security;
alter table public.demand_supports enable row level security;
alter table public.classifieds enable row level security;
alter table public.events enable row level security;
alter table public.poll_votes enable row level security;

drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles for select to authenticated using (id = (select auth.uid()));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists demands_insert_self on public.demands;
create policy demands_insert_self on public.demands for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists classifieds_insert_self on public.classifieds;
create policy classifieds_insert_self on public.classifieds for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists events_insert_self on public.events;
create policy events_insert_self on public.events for insert to authenticated with check (user_id = (select auth.uid()));

create or replace view public.public_demands with (security_invoker = false) as
  select d.id, d.category, d.neighborhood, d.description, d.created_at,
    d.user_id = auth.uid() as is_mine,
    count(s.user_id)::bigint as support_total,
    coalesce(bool_or(s.user_id = auth.uid()) filter (where s.user_id is not null), false) as supported_by_me
  from public.demands d left join public.demand_supports s on s.demand_id = d.id
  group by d.id;
create or replace view public.public_classifieds with (security_invoker = false) as
  select id, title, category, neighborhood, description, contact, price, price_type, details, photo_urls, created_at, user_id = auth.uid() as is_mine from public.classifieds;
create or replace view public.public_events with (security_invoker = false) as
  select id, title, category, event_date, venue, description, created_at, user_id = auth.uid() as is_mine from public.events;

grant select on public.public_demands, public.public_classifieds, public.public_events to anon, authenticated;
revoke all on public.profiles, public.demands, public.demand_supports, public.classifieds, public.events, public.poll_votes from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, is_resident, years_in_city, neighborhood, birth_year, biological_sex) on public.profiles to authenticated;
grant insert (user_id, category, neighborhood, description) on public.demands to authenticated;
grant insert (user_id, title, category, neighborhood, description, contact, price, price_type, details, photo_urls) on public.classifieds to authenticated;
grant insert (user_id, title, category, event_date, venue, description) on public.events to authenticated;

create or replace function public.cast_community_vote(p_choice text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_choice not in ('Prefeitura', 'Câmara de Vereadores', 'A própria população', 'Todos juntos') then
    raise exception 'Invalid choice';
  end if;
  insert into public.poll_votes(user_id, choice) values (auth.uid(), p_choice)
  on conflict (user_id) do nothing;
  return found;
end;
$$;

create or replace function public.community_vote_results()
returns table(choice text, votes bigint)
language sql stable security definer set search_path = '' as $$
  select choices.choice, count(v.user_id)::bigint
  from unnest(array['Prefeitura', 'Câmara de Vereadores', 'A própria população', 'Todos juntos']::text[]) as choices(choice)
  left join public.poll_votes v on v.choice = choices.choice
  group by choices.choice;
$$;

create or replace function public.toggle_demand_support(p_demand_id uuid)
returns table(supported boolean, total bigint)
language plpgsql security definer set search_path = '' as $$
declare was_removed boolean;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if not exists (select 1 from public.demands d where d.id = p_demand_id) then raise exception 'Demand not found'; end if;
  delete from public.demand_supports where demand_id = p_demand_id and user_id = auth.uid();
  was_removed := found;
  if not was_removed then
    insert into public.demand_supports(demand_id, user_id) values (p_demand_id, auth.uid()) on conflict do nothing;
  end if;
  return query select not was_removed, count(*)::bigint from public.demand_supports where demand_id = p_demand_id;
end;
$$;

create or replace function public.has_voted_community_poll()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.poll_votes where user_id = auth.uid());
$$;

create or replace function public.delete_own_demand(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.demands where id = p_id and user_id = auth.uid();
  return found;
end;
$$;
create or replace function public.delete_own_classified(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.classifieds where id = p_id and user_id = auth.uid();
  return found;
end;
$$;
create or replace function public.delete_own_event(p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.events where id = p_id and user_id = auth.uid();
  return found;
end;
$$;

create or replace function public.delete_my_account()
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return false; end if;
  delete from auth.users where id = auth.uid();
  return found;
end;
$$;

revoke all on function public.cast_community_vote(text) from public, anon;
revoke all on function public.toggle_demand_support(uuid) from public, anon;
revoke all on function public.community_vote_results() from public;
revoke all on function public.has_voted_community_poll() from public, anon;
revoke all on function public.delete_own_demand(uuid), public.delete_own_classified(uuid), public.delete_own_event(uuid) from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.cast_community_vote(text), public.toggle_demand_support(uuid) to authenticated;
grant execute on function public.community_vote_results() to anon, authenticated;
grant execute on function public.has_voted_community_poll(), public.delete_own_demand(uuid), public.delete_own_classified(uuid), public.delete_own_event(uuid) to authenticated;

-- Imagens públicas de anúncios; cada conta só envia/exclui arquivos em sua pasta.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists listing_photos_public_read on storage.objects;
create policy listing_photos_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'listing-photos');
drop policy if exists listing_photos_owner_insert on storage.objects;
create policy listing_photos_owner_insert on storage.objects for insert to authenticated with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists listing_photos_owner_delete on storage.objects;
create policy listing_photos_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
grant execute on function public.delete_my_account() to authenticated;


