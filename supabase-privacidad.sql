-- Ejecuta este SQL en Supabase SQL Editor antes de publicar la página.
-- La tabla no debe ser legible por visitantes: contiene nombres y CI.
drop policy if exists "Ver reservas para mostrar cupos" on public.reservas_vacaciones;
revoke all on table public.reservas_vacaciones from anon, authenticated;

create or replace function public.obtener_cupos_vacaciones()
returns table(mes text, cantidad bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select m.mes, count(r.id)::bigint
  from (values ('Enero'),('Febrero'),('Marzo'),('Abril'),('Mayo'),('Junio'),('Julio'),('Agosto'),('Septiembre'),('Octubre'),('Noviembre')) as m(mes)
  left join public.reservas_vacaciones r on r.mes = m.mes
  group by m.mes
  order by min(array_position(array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'], m.mes))
$$;

revoke all on function public.obtener_cupos_vacaciones() from public;
grant execute on function public.obtener_cupos_vacaciones() to anon, authenticated;
