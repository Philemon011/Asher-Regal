-- Commande sans compte : les invités ont une session anonyme Supabase.
-- Les règles existantes (chacun ne voit que ses données) s'appliquent à eux.

-- 1. Commandes : invité ou non, e-mail facultatif
alter table public.orders
  add column is_guest boolean not null default false,
  add column contact_email text not null default ''
    check (char_length(contact_email) <= 320);

-- Le statut « invité » vient du jeton de connexion, jamais du navigateur.
create function public.orders_mark_guest()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.is_guest := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
  return new;
end;
$$;

create trigger orders_mark_guest
  before insert on public.orders
  for each row execute function public.orders_mark_guest();

-- E-mail facultatif, ajouté juste après la création de la commande.
create function public.set_order_contact_email(p_order_id uuid, p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 320 then
    raise exception 'invalid_email';
  end if;

  update public.orders
  set contact_email = v_email
  where id = p_order_id
    and user_id = (select auth.uid())
    and created_at > now() - interval '1 hour';

  if not found then
    raise exception 'order_not_found';
  end if;
end;
$$;

revoke execute on function public.set_order_contact_email(uuid, text) from public, anon;
grant execute on function public.set_order_contact_email(uuid, text) to authenticated;

-- 2. Demandes : un invité laisse un nom et un téléphone pour être recontacté
alter table public.support_requests
  add column contact_phone text not null default ''
    check (char_length(contact_phone) <= 20);

create function public.set_support_contact(
  p_request_id uuid,
  p_name text,
  p_phone text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
begin
  if (select auth.uid()) is null then
    raise exception 'not_authenticated';
  end if;
  if char_length(v_name) not between 2 and 120
     or regexp_replace(v_phone, '[^0-9]', '', 'g') !~ '^[0-9]{8,15}$'
     or v_phone !~ '^\+?[0-9 ]{8,20}$' then
    raise exception 'invalid_contact';
  end if;

  update public.support_requests
  set customer_name = v_name,
      contact_phone = v_phone
  where id = p_request_id
    and user_id = (select auth.uid())
    and created_at > now() - interval '1 hour';

  if not found then
    raise exception 'request_not_found';
  end if;
end;
$$;

revoke execute on function public.set_support_contact(uuid, text, text) from public, anon;
grant execute on function public.set_support_contact(uuid, text, text) to authenticated;

-- 3. Liste des clients de l'admin : sans les sessions invitées
create or replace function public.admin_customers(
  p_search text default '',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  email text,
  first_name text,
  last_name text,
  phone text,
  role public.app_role,
  created_at timestamptz,
  orders_count bigint,
  spent bigint,
  last_order_at timestamptz,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_search text := left(trim(coalesce(p_search, '')), 60);
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_pattern text;
begin
  if not (select public.is_admin()) then
    raise exception 'not_admin' using errcode = '42501';
  end if;

  -- Les caractères spéciaux de recherche (%, _, \) sont neutralisés.
  v_pattern := '%'
    || replace(replace(replace(v_search, '\', '\\'), '%', '\%'), '_', '\_')
    || '%';

  return query
  select
    p.id,
    u.email::text,
    p.first_name,
    p.last_name,
    p.phone,
    p.role,
    p.created_at,
    coalesce(o.orders_count, 0)::bigint,
    coalesce(o.spent, 0)::bigint,
    o.last_order_at,
    count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  left join lateral (
    select
      count(*) filter (where ord.status <> 'cancelled') as orders_count,
      sum(ord.total) filter (
        where ord.status in ('paid', 'preparing', 'ready', 'delivered')
      ) as spent,
      max(ord.created_at) as last_order_at
    from public.orders ord
    where ord.user_id = p.id
  ) o on true
  where not coalesce(u.is_anonymous, false)
    and (v_search = ''
     or u.email ilike v_pattern escape '\'
     or p.first_name ilike v_pattern escape '\'
     or p.last_name ilike v_pattern escape '\'
     or p.phone ilike v_pattern escape '\'
     or (coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, ''))
        ilike v_pattern escape '\')
  order by p.created_at desc
  limit v_limit offset v_offset;
end;
$$;
