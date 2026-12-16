-- Demandes des clients (question, commande, réclamation, suggestion)
-- sous forme de conversation avec la boutique.
-- Toute écriture passe par des fonctions de la base : le navigateur ne
-- peut ni modifier un statut, ni écrire au nom de quelqu'un d'autre.

-- 1. Demandes
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  request_number integer generated always as identity (start with 101) unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.orders (id) on delete set null,
  type text not null
    check (type in ('question', 'order', 'complaint', 'suggestion')),
  subject text not null check (char_length(subject) between 3 and 120),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'resolved')),
  customer_name text not null default '' check (char_length(customer_name) <= 130),
  customer_email text not null default '' check (char_length(customer_email) <= 320),
  last_message_at timestamptz not null default now(),
  last_message_by text not null default 'customer'
    check (last_message_by in ('customer', 'admin')),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index support_requests_user_idx
  on public.support_requests (user_id, last_message_at desc);
create index support_requests_status_idx
  on public.support_requests (status, last_message_at desc);

-- 2. Messages
create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.support_requests (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  author_role text not null check (author_role in ('customer', 'admin')),
  body text not null check (char_length(body) between 1 and 2000),
  attachments text[] not null default '{}'
    check (cardinality(attachments) <= 3),
  created_at timestamptz not null default now()
);

create index support_messages_request_idx
  on public.support_messages (request_id, created_at);

-- 3. Lecture : le client voit ses demandes, l'admin voit tout
alter table public.support_requests enable row level security;
alter table public.support_messages enable row level security;

create policy "Lecture des demandes"
  on public.support_requests for select
  to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "Lecture des messages"
  on public.support_messages for select
  to authenticated
  using (
    exists (
      select 1 from public.support_requests r
      where r.id = request_id
        and (r.user_id = (select auth.uid()) or (select public.is_admin()))
    )
  );

revoke all on public.support_requests, public.support_messages from anon, authenticated;
grant select on public.support_requests, public.support_messages to authenticated;

-- 4. Photos jointes : stockage privé, <client>/<fichier>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'support-attachments',
  'support-attachments',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Client dépose ses photos de demande"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'support-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Client et admin lisent les photos de demande"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'support-attachments'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

-- 5. Notifications liées à une demande
alter table public.notifications
  add column support_request_id uuid
    references public.support_requests (id) on delete cascade;

-- 6. Vérification des photos envoyées avec un message
create function public.check_support_attachments(p_user uuid, p_paths text[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if coalesce(cardinality(p_paths), 0) > 3 then
    raise exception 'too_many_attachments';
  end if;

  foreach v_path in array coalesce(p_paths, '{}') loop
    if v_path is null
       or char_length(v_path) > 200
       or v_path not like p_user::text || '/%'
       or v_path like '%..%'
       or not exists (
         select 1 from storage.objects
         where bucket_id = 'support-attachments' and name = v_path
       ) then
      raise exception 'invalid_attachment';
    end if;
  end loop;
end;
$$;

revoke execute on function public.check_support_attachments(uuid, text[])
  from public, anon, authenticated;

-- 7. Le client crée une demande (avec son premier message)
create function public.create_support_request(
  p_type text,
  p_order_id uuid,
  p_subject text,
  p_body text,
  p_attachments text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_subject text := btrim(coalesce(p_subject, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_name text;
  v_email text;
  v_order_number integer;
  v_request public.support_requests;
  v_label text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if p_type is null or p_type not in ('question', 'order', 'complaint', 'suggestion') then
    raise exception 'invalid_type';
  end if;
  if char_length(v_subject) < 3 or char_length(v_subject) > 120 then
    raise exception 'invalid_subject';
  end if;
  if char_length(v_body) < 10 or char_length(v_body) > 2000 then
    raise exception 'invalid_body';
  end if;

  -- Commande et réclamation : une commande du client est obligatoire.
  if p_order_id is not null then
    select order_number into v_order_number
    from public.orders
    where id = p_order_id and user_id = v_user;
    if not found then
      raise exception 'invalid_order';
    end if;
  elsif p_type in ('order', 'complaint') then
    raise exception 'order_required';
  end if;

  perform public.check_support_attachments(v_user, p_attachments);

  -- Anti-abus : 5 demandes par jour au maximum
  if (
    select count(*) from public.support_requests
    where user_id = v_user and created_at > now() - interval '1 day'
  ) >= 5 then
    raise exception 'too_many_requests';
  end if;

  -- Nom et e-mail retenus au moment de la demande
  select nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), '')
  into v_name
  from public.profiles p where p.id = v_user;

  if v_name is null then
    select nullif(btrim(concat_ws(' ', o.first_name, o.last_name)), '')
    into v_name
    from public.orders o
    where o.user_id = v_user
    order by o.created_at desc
    limit 1;
  end if;

  select u.email into v_email from auth.users u where u.id = v_user;

  insert into public.support_requests (
    user_id, order_id, type, subject, customer_name, customer_email
  )
  values (
    v_user, p_order_id, p_type, v_subject,
    left(coalesce(v_name, ''), 130), left(coalesce(v_email, ''), 320)
  )
  returning * into v_request;

  insert into public.support_messages (request_id, author_id, author_role, body, attachments)
  values (v_request.id, v_user, 'customer', v_body, coalesce(p_attachments, '{}'));

  v_label := case p_type
    when 'question' then 'Question'
    when 'order' then 'Commande'
    when 'complaint' then 'Réclamation'
    else 'Suggestion'
  end;

  insert into public.notifications (user_id, support_request_id, audience, kind, title, body)
  select p.id, v_request.id, 'admin', 'admin_support_new',
         left(v_label || ' n° ' || v_request.request_number || ' · ' || v_subject, 120),
         left(
           coalesce(nullif(v_name, ''), v_email, 'Client')
             || case when v_order_number is not null
                  then ' · commande n° ' || v_order_number else '' end,
           300
         )
  from public.profiles p
  where p.role = 'admin';

  insert into public.notifications (user_id, support_request_id, audience, kind, title, body)
  values (
    v_user, v_request.id, 'customer', 'support_created',
    'Demande n° ' || v_request.request_number || ' envoyée',
    'Nous avons bien reçu votre message. Vous serez prévenu dès que nous répondons.'
  );

  return v_request.id;
end;
$$;

revoke execute on function public.create_support_request(text, uuid, text, text, text[])
  from public, anon;
grant execute on function public.create_support_request(text, uuid, text, text, text[])
  to authenticated;

-- 8. Nouveau message (client propriétaire ou admin)
create function public.add_support_message(
  p_request_id uuid,
  p_body text,
  p_attachments text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_admin boolean := (select public.is_admin());
  v_body text := btrim(coalesce(p_body, ''));
  v_request public.support_requests;
  v_role text;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if char_length(v_body) < 1 or char_length(v_body) > 2000 then
    raise exception 'invalid_body';
  end if;

  select * into v_request
  from public.support_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'request_not_found';
  end if;

  -- L'admin répond en tant que boutique, même sur une demande qu'il aurait créée.
  if v_admin then
    v_role := 'admin';
  elsif v_request.user_id = v_user then
    v_role := 'customer';
  else
    raise exception 'request_not_found';
  end if;

  -- Seul le client joint des photos.
  if v_role = 'admin' and coalesce(cardinality(p_attachments), 0) > 0 then
    raise exception 'invalid_attachment';
  end if;
  perform public.check_support_attachments(v_user, p_attachments);

  -- Anti-abus côté client : 30 messages par jour
  if v_role = 'customer' and (
    select count(*) from public.support_messages
    where author_id = v_user and created_at > now() - interval '1 day'
  ) >= 30 then
    raise exception 'too_many_messages';
  end if;

  insert into public.support_messages (request_id, author_id, author_role, body, attachments)
  values (p_request_id, v_user, v_role, v_body, coalesce(p_attachments, '{}'));

  update public.support_requests
  set last_message_at = now(),
      last_message_by = v_role,
      -- Réponse de la boutique : « en cours ». Message du client sur une
      -- demande résolue : elle se rouvre.
      status = case
        when v_role = 'admin' and status = 'new' then 'in_progress'
        when v_role = 'customer' and status = 'resolved' then 'in_progress'
        else status
      end,
      resolved_at = case
        when v_role = 'customer' and status = 'resolved' then null
        else resolved_at
      end
  where id = p_request_id;

  if v_role = 'admin' then
    insert into public.notifications (user_id, support_request_id, audience, kind, title, body)
    values (
      v_request.user_id, p_request_id, 'customer', 'support_reply',
      'Nouvelle réponse à votre demande n° ' || v_request.request_number,
      left(v_body, 300)
    );
  else
    insert into public.notifications (user_id, support_request_id, audience, kind, title, body)
    select p.id, p_request_id, 'admin', 'admin_support_message',
           left(
             case when v_request.status = 'resolved'
               then 'Demande n° ' || v_request.request_number || ' rouverte'
               else 'Nouveau message · demande n° ' || v_request.request_number
             end,
             120
           ),
           left(v_body, 300)
    from public.profiles p
    where p.role = 'admin';
  end if;
end;
$$;

revoke execute on function public.add_support_message(uuid, text, text[]) from public, anon;
grant execute on function public.add_support_message(uuid, text, text[]) to authenticated;

-- 9. L'admin change le statut (résolue, ou rouverte)
create function public.set_support_status(p_request_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.support_requests;
begin
  if not (select public.is_admin()) then
    raise exception 'not_admin';
  end if;
  if p_status is null or p_status not in ('in_progress', 'resolved') then
    raise exception 'invalid_status';
  end if;

  update public.support_requests
  set status = p_status,
      resolved_at = case when p_status = 'resolved' then now() else null end
  where id = p_request_id and status is distinct from p_status
  returning * into v_request;

  if not found then
    raise exception 'request_not_found';
  end if;

  if p_status = 'resolved' then
    insert into public.notifications (user_id, support_request_id, audience, kind, title, body)
    values (
      v_request.user_id, p_request_id, 'customer', 'support_resolved',
      'Demande n° ' || v_request.request_number || ' résolue ✅',
      'Merci pour votre message. Vous pouvez encore nous répondre si besoin.'
    );
  end if;
end;
$$;

revoke execute on function public.set_support_status(uuid, text) from public, anon;
grant execute on function public.set_support_status(uuid, text) to authenticated;
