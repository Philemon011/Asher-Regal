-- Notifications : une cloche avec compteur, pour le client et pour l'admin.
-- Elles sont créées UNIQUEMENT par la base (déclencheurs et tâches planifiées) :
-- aucune ne peut être oubliée ni fabriquée depuis le navigateur.

-- 1. Table
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id uuid references public.orders (id) on delete cascade,
  audience text not null check (audience in ('customer', 'admin')),
  kind text not null check (char_length(kind) <= 40),
  title text not null check (char_length(title) <= 120),
  body text not null default '' check (char_length(body) <= 300),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_idx
  on public.notifications (user_id, audience, created_at desc);

create index notifications_unread_idx
  on public.notifications (user_id, audience)
  where read_at is null;

alter table public.notifications enable row level security;

create policy "Chacun lit ses notifications"
  on public.notifications for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "Chacun marque ses notifications comme lues"
  on public.notifications for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Temps réel : le compteur change sans recharger la page
alter publication supabase_realtime add table public.notifications;

-- 2. Outils d'écriture (réservés à la base)
create function public.format_fcfa(p_amount integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(to_char(p_amount, 'FM999,999,999,999'), ',', ' ') || ' FCFA';
$$;

create function public.format_shop_time(p_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(p_at at time zone 'Africa/Porto-Novo', 'DD/MM à HH24"h"MI');
$$;

create function public.notify_customer(
  p_order public.orders,
  p_kind text,
  p_title text,
  p_body text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, order_id, audience, kind, title, body)
  values (p_order.user_id, p_order.id, 'customer', p_kind, p_title, p_body);
$$;

create function public.notify_admins(
  p_order public.orders,
  p_kind text,
  p_title text,
  p_body text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, order_id, audience, kind, title, body)
  select p.id, p_order.id, 'admin', p_kind, p_title, p_body
  from public.profiles p
  where p.role = 'admin';
$$;

revoke execute on function public.notify_customer(public.orders, text, text, text)
  from public, anon, authenticated;
revoke execute on function public.notify_admins(public.orders, text, text, text)
  from public, anon, authenticated;

-- 3. Nouvelle commande.
--    Déclencheur différé (fin de transaction) : create_order calcule le total
--    APRÈS l'insertion, on relit donc la commande complète.
create function public.notify_order_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reception text;
begin
  select * into v_order from public.orders where id = new.id;
  if not found then
    return null;
  end if;

  perform public.notify_customer(
    v_order,
    'order_created',
    'Commande n° ' || v_order.order_number || ' enregistrée',
    'Envoyez ' || public.format_fcfa(v_order.total)
      || ' par Mobile Money avant le '
      || public.format_shop_time(v_order.payment_due_at)
      || ', puis la capture du dépôt.'
  );

  v_reception := case
    when v_order.fulfillment = 'pickup' then 'Retrait sur place'
    else 'Livraison ' || coalesce(v_order.delivery_zone_name, '')
  end;

  perform public.notify_admins(
    v_order,
    'admin_new_order',
    'Nouvelle commande n° ' || v_order.order_number,
    v_order.first_name || ' ' || v_order.last_name
      || ' · ' || public.format_fcfa(v_order.total)
      || ' · ' || v_reception
  );

  return null;
end;
$$;

revoke execute on function public.notify_order_created() from public, anon, authenticated;

create constraint trigger orders_notify_created
  after insert on public.orders
  deferrable initially deferred
  for each row execute function public.notify_order_created();

-- 4. Capture, paiement et étapes de la commande
create function public.notify_order_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_number text := 'n° ' || new.order_number;
  v_operator text := case new.payment_method
    when 'moov' then 'Moov Money'
    when 'mtn' then 'MTN MoMo'
    else 'Mobile Money'
  end;
begin
  -- Capture envoyée par le client
  if new.payment_proof_status = 'submitted'
     and old.payment_proof_status is distinct from 'submitted' then
    perform public.notify_customer(
      new,
      'proof_received',
      'Capture reçue',
      'Nous vérifions votre paiement de la commande ' || v_number
        || '. Vous serez prévenu dès que c''est fait.'
    );
    perform public.notify_admins(
      new,
      'admin_proof_submitted',
      'Paiement à vérifier · commande ' || v_number,
      v_operator || ' · ' || public.format_fcfa(new.total)
        || ' · ' || new.first_name || ' ' || new.last_name
    );
  end if;

  -- Capture refusée par l'admin
  if new.payment_proof_status = 'rejected'
     and old.payment_proof_status is distinct from 'rejected' then
    perform public.notify_customer(
      new,
      'proof_rejected',
      'Capture refusée',
      'Votre capture pour la commande ' || v_number
        || ' n''a pas pu être validée. Envoyez-en une nouvelle avant le '
        || public.format_shop_time(new.payment_due_at) || '.'
    );
  end if;

  -- Changement de statut
  if new.status is distinct from old.status then
    case new.status
      when 'paid' then
        perform public.notify_customer(
          new, 'order_paid',
          'Paiement confirmé ✅',
          'Merci ! Votre commande ' || v_number || ' va bientôt être préparée.'
        );
      when 'preparing' then
        perform public.notify_customer(
          new, 'order_preparing',
          'Commande en préparation 🧁',
          'Votre commande ' || v_number || ' est entre nos mains.'
        );
      when 'ready' then
        perform public.notify_customer(
          new, 'order_ready',
          'Votre commande est prête 🎉',
          case when new.fulfillment = 'pickup'
            then 'La commande ' || v_number || ' vous attend : vous pouvez venir la retirer.'
            else 'La commande ' || v_number || ' part bientôt en livraison.'
          end
        );
      when 'delivered' then
        perform public.notify_customer(
          new, 'order_delivered',
          case when new.fulfillment = 'pickup'
            then 'Commande retirée'
            else 'Commande livrée'
          end,
          'Bonne dégustation ! Merci pour votre commande ' || v_number || '.'
        );
      when 'cancelled' then
        -- Sans utilisateur connecté : c'est l'annulation automatique (délai dépassé).
        if (select auth.uid()) is null and old.status = 'pending_payment' then
          perform public.notify_customer(
            new, 'order_expired',
            'Commande annulée',
            'La commande ' || v_number
              || ' a été annulée : le délai de paiement de 24 h est dépassé.'
          );
          perform public.notify_admins(
            new, 'admin_order_expired',
            'Commande ' || v_number || ' annulée automatiquement',
            'Aucune capture reçue dans les 24 h · '
              || new.first_name || ' ' || new.last_name
          );
        else
          perform public.notify_customer(
            new, 'order_cancelled',
            'Commande annulée',
            'La commande ' || v_number
              || ' a été annulée. Contactez-nous pour toute question.'
          );
        end if;
      else
        null;
    end case;
  end if;

  return null;
end;
$$;

revoke execute on function public.notify_order_changed() from public, anon, authenticated;

create trigger orders_notify_changed
  after update of status, payment_proof_status on public.orders
  for each row execute function public.notify_order_changed();

-- 5. Rappel 2 h avant l'annulation automatique (une seule fois par délai)
alter table public.orders
  add column payment_reminder_sent_at timestamptz;

create function public.send_payment_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_count integer := 0;
begin
  for v_order in
    select *
    from public.orders
    where status = 'pending_payment'
      and payment_proof_status <> 'submitted'
      and payment_due_at > now()
      and payment_due_at <= now() + interval '2 hours'
      -- Un délai prolongé (capture refusée) donne droit à un nouveau rappel.
      and (
        payment_reminder_sent_at is null
        or payment_reminder_sent_at < payment_due_at - interval '3 hours'
      )
    for update skip locked
  loop
    perform public.notify_customer(
      v_order,
      'payment_reminder',
      'Plus que 2 h pour payer ⏰',
      'Sans capture avant le ' || public.format_shop_time(v_order.payment_due_at)
        || ', la commande n° ' || v_order.order_number || ' sera annulée.'
    );
    update public.orders
    set payment_reminder_sent_at = now()
    where id = v_order.id;
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke execute on function public.send_payment_reminders() from public, anon, authenticated;

select cron.schedule(
  'rappels-paiement',
  '*/15 * * * *',
  $$select public.send_payment_reminders()$$
);

-- 6. Nettoyage : notifications lues depuis plus de 60 jours
select cron.schedule(
  'nettoyage-notifications',
  '30 3 * * *',
  $$delete from public.notifications
    where read_at is not null and read_at < now() - interval '60 days'$$
);
