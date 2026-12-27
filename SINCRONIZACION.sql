-- Ejecutar UNA VEZ en el SQL Editor de un proyecto Supabase propio.
-- No concede acceso directo a la tabla. El código de vinculación tiene 256 bits.
-- El contenido se cifra con AES-GCM en los dispositivos.
create table if not exists public.mp_private_sync (
  room text primary key check (room ~ '^[0-9a-f]{64}$'),
  revision bigint not null default 1,
  payload jsonb not null
);
alter table public.mp_private_sync enable row level security;
revoke all on table public.mp_private_sync from public, anon, authenticated;
create or replace function public.mp_pull(p_room text)
returns jsonb language sql security definer set search_path = ''
as $$
  select coalesce((select jsonb_build_object('revision',revision,'payload',payload)
  from public.mp_private_sync where room=p_room),jsonb_build_object('revision',0,'payload',null));
$$;
create or replace function public.mp_push(p_room text,p_expected bigint,p_payload jsonb)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare rev bigint;
begin
  if p_room !~ '^[0-9a-f]{64}$' or p_expected < 0 or p_payload is null
     or octet_length(p_payload::text)>24000000 then
    raise exception 'Invalid sync request';
  end if;
  if p_expected=0 then
    insert into public.mp_private_sync(room,payload) values(p_room,p_payload)
    on conflict do nothing returning revision into rev;
  else
    update public.mp_private_sync set payload=p_payload,revision=revision+1
    where room=p_room and revision=p_expected returning revision into rev;
  end if;
  return coalesce(rev,-1);
end;
$$;
revoke all on function public.mp_pull(text) from public;
revoke all on function public.mp_push(text,bigint,jsonb) from public;
grant execute on function public.mp_pull(text) to anon,authenticated;
grant execute on function public.mp_push(text,bigint,jsonb) to anon,authenticated;
