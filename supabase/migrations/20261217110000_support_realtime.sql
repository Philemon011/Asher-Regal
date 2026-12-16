-- Discussion en direct : les nouveaux messages et les changements de statut
-- sont diffusés aux navigateurs (toujours filtrés par les règles de lecture).
alter publication supabase_realtime add table public.support_messages;
alter publication supabase_realtime add table public.support_requests;
