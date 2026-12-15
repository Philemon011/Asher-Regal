-- Paiement par Mobile Money (Moov ou MTN) avec capture d'écran.
--
-- 1. Le client envoie le montant sur un numéro Momo de la boutique.
-- 2. Il dépose sa capture d'écran sur la page de sa commande.
-- 3. L'admin vérifie sur son téléphone que l'argent est arrivé, puis confirme
--    (la commande passe à « Payée ») ou refuse la capture (le client en renvoie une).
-- Sans capture dans les 24 h, la commande est annulée automatiquement.

-- 1. Numéros Momo dans les réglages (vide = numéro non affiché)
alter table public.shop_settings
  add column momo_moov_number text not null default ''
    check (char_length(momo_moov_number) <= 25),
  add column momo_mtn_number text not null default ''
    check (char_length(momo_mtn_number) <= 25),
  add column momo_account_name text not null default ''
    check (char_length(momo_account_name) <= 60);

update public.shop_settings
set momo_moov_number = '+229 01 60 58 59 50',
    momo_mtn_number = '+229 53 87 70 04'
where id;

grant update (momo_moov_number, momo_mtn_number, momo_account_name)
  on public.shop_settings to authenticated;

-- Les clients connectés lisent uniquement les numéros (pas le reste des réglages)
create function public.get_payment_numbers()
returns table (moov text, mtn text, account_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.momo_moov_number, s.momo_mtn_number, s.momo_account_name
  from public.shop_settings s
  where s.id;
$$;

revoke execute on function public.get_payment_numbers() from public, anon;
grant execute on function public.get_payment_numbers() to authenticated;

-- 2. La commande retient l'état de la preuve de paiement
alter table public.orders
  add column payment_due_at timestamptz not null
    default (now() + interval '24 hours'),
  add column payment_proof_status text not null default 'none'
    check (payment_proof_status in ('none', 'submitted', 'rejected')),
  add column payment_proof_path text
    check (payment_proof_path is null or char_length(payment_proof_path) <= 200),
  add column payment_method text
    check (payment_method is null or payment_method in ('moov', 'mtn')),
  add column payment_proof_submitted_at timestamptz;

create index orders_payment_due_idx
  on public.orders (payment_due_at)
  where status = 'pending_payment';

-- 3. Stockage privé des captures : <client>/<commande>/<fichier>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Client dépose la capture de sa commande"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1
      from public.orders o
      where o.id::text = (storage.foldername(name))[2]
        and o.user_id = (select auth.uid())
        and o.status = 'pending_payment'
        and o.payment_proof_status <> 'submitted'
    )
  );

create policy "Client et admin lisent les captures"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_admin())
    )
  );

-- 4. Le client déclare sa capture (après l'avoir déposée)
create function public.submit_payment_proof(
  p_order_id uuid,
  p_path text,
  p_method text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_order public.orders%rowtype;
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  if p_method is null or p_method not in ('moov', 'mtn') then
    raise exception 'invalid_method';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and user_id = v_user
  for update;

  if not found then
    raise exception 'order_not_found';
  end if;
  if v_order.status <> 'pending_payment' then
    raise exception 'not_pending';
  end if;
  if v_order.payment_proof_status = 'submitted' then
    raise exception 'already_submitted';
  end if;
  if v_order.payment_due_at < now() then
    raise exception 'payment_expired';
  end if;

  -- Le fichier doit être dans le dossier du client et de cette commande, et exister.
  if p_path is null
     or p_path not like v_user::text || '/' || p_order_id::text || '/%'
     or p_path like '%..%'
     or not exists (
       select 1 from storage.objects
       where bucket_id = 'payment-proofs' and name = p_path
     ) then
    raise exception 'invalid_proof';
  end if;

  update public.orders
  set payment_proof_status = 'submitted',
      payment_proof_path = p_path,
      payment_method = p_method,
      payment_proof_submitted_at = now()
  where id = p_order_id;
end;
$$;

revoke execute on function public.submit_payment_proof(uuid, text, text) from public, anon;
grant execute on function public.submit_payment_proof(uuid, text, text) to authenticated;

-- 5. L'admin refuse une capture : le client a de nouveau 24 h pour en envoyer une autre
create function public.reject_payment_proof(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select public.is_admin()) then
    raise exception 'not_admin';
  end if;

  update public.orders
  set payment_proof_status = 'rejected',
      payment_due_at = greatest(payment_due_at, now() + interval '24 hours')
  where id = p_order_id
    and status = 'pending_payment'
    and payment_proof_status = 'submitted';

  if not found then
    raise exception 'not_reviewable';
  end if;
end;
$$;

revoke execute on function public.reject_payment_proof(uuid) from public, anon;
grant execute on function public.reject_payment_proof(uuid) to authenticated;

-- 6. « Payée » : l'admin peut maintenant le confirmer, mais seulement
--    si le client a envoyé une capture.
create or replace function public.enforce_order_status_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  if not (
    (old.status = 'pending_payment' and new.status in ('paid', 'cancelled'))
    or (old.status = 'paid' and new.status in ('preparing', 'cancelled'))
    or (old.status = 'preparing' and new.status in ('ready', 'cancelled'))
    or (old.status = 'ready' and new.status in ('delivered', 'cancelled'))
  ) then
    raise exception 'invalid_status_transition';
  end if;

  -- Depuis le site, seul un admin confirme un paiement, et seulement
  -- après réception de la capture du client.
  if new.status = 'paid'
     and coalesce((select auth.jwt() ->> 'role'), '') = 'authenticated'
     and (
       not (select public.is_admin())
       or old.payment_proof_status <> 'submitted'
     ) then
    raise exception 'payment_required';
  end if;

  if new.status = 'paid' then
    new.paid_at = now();
  end if;

  return new;
end;
$$;

-- 7. Annulation automatique des commandes sans capture après le délai
create function public.cancel_expired_orders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.orders
  set status = 'cancelled'
  where status = 'pending_payment'
    and payment_proof_status <> 'submitted'
    and payment_due_at < now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.cancel_expired_orders() from public, anon, authenticated;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'annuler-commandes-impayees',
  '*/15 * * * *',
  $$select public.cancel_expired_orders()$$
);
