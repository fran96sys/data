-- Ejecuta este SQL en Supabase SQL Editor para habilitar el panel de administración.
-- Los nombres y CI solo se devuelven a usuarios cuyo UUID esté en admin_users.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;

create or replace function public.admin_listar_reservas()
returns table(id bigint, nombre text, ci text, mes text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.admin_users a where a.user_id = auth.uid()) then
    raise exception 'No tienes permiso para ver las reservas.' using errcode = '42501';
  end if;
  return query
    select r.id, r.nombre, r.ci, r.mes, r.creado_en
    from public.reservas_vacaciones r
    order by array_position(array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'],r.mes), r.creado_en;
end;
$$;
revoke all on function public.admin_listar_reservas() from public;
grant execute on function public.admin_listar_reservas() to authenticated;
