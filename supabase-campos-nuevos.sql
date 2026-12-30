-- Agrega los campos del formulario y funciones nuevas. Conserva reservas existentes.
alter table public.reservas_vacaciones
  add column if not exists grado text,
  add column if not exists numero_escalafon text,
  add column if not exists unidad_cargo text,
  add column if not exists antiguedad_anios integer,
  add column if not exists dias_correspondientes integer;

create table if not exists public.cupos_temporales (
  token uuid primary key,
  mes text not null check (mes in ('Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre')),
  vence_en timestamptz not null
);
alter table public.cupos_temporales enable row level security;
revoke all on public.cupos_temporales from anon, authenticated;

create or replace function public.reservar_cupo_temporal(p_mes text,p_token uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare cantidad integer; vencimiento timestamptz;
begin
  if p_mes not in ('Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre') then raise exception 'Mes no válido.'; end if;
  perform pg_advisory_xact_lock(hashtext(p_mes));
  delete from public.cupos_temporales where vence_en <= now();
  select count(*) into cantidad from public.reservas_vacaciones where mes=p_mes;
  cantidad := cantidad + (select count(*) from public.cupos_temporales where mes=p_mes);
  if cantidad >= 7 then raise exception 'Ese mes ya está completo. Elige otro.'; end if;
  vencimiento := now() + interval '2 minutes';
  insert into public.cupos_temporales(token,mes,vence_en) values(p_token,p_mes,vencimiento)
    on conflict(token) do update set mes=excluded.mes,vence_en=excluded.vence_en;
  return vencimiento;
end; $$;
revoke all on function public.reservar_cupo_temporal(text,uuid) from public;
grant execute on function public.reservar_cupo_temporal(text,uuid) to anon,authenticated;

create or replace function public.liberar_cupo_temporal(p_token uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.cupos_temporales where token=p_token
$$;
revoke all on function public.liberar_cupo_temporal(uuid) from public;
grant execute on function public.liberar_cupo_temporal(uuid) to anon,authenticated;

create or replace function public.obtener_cupos_vacaciones()
returns table(mes text,cantidad bigint) language sql stable security definer set search_path = '' as $$
  select m.mes,
    (select count(*) from public.reservas_vacaciones r where r.mes=m.mes)
    + (select count(*) from public.cupos_temporales h where h.mes=m.mes and h.vence_en>now()) as cantidad
  from (values ('Enero'),('Febrero'),('Marzo'),('Abril'),('Mayo'),('Junio'),('Julio'),('Agosto'),('Septiembre'),('Octubre'),('Noviembre')) as m(mes)
  order by array_position(array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'],m.mes)
$$;
revoke all on function public.obtener_cupos_vacaciones() from public;
grant execute on function public.obtener_cupos_vacaciones() to anon,authenticated;

create or replace function public.confirmar_reserva_completa(
  p_nombre text, p_ci text, p_mes text, p_grado text,
  p_numero_escalafon text, p_unidad_cargo text,
  p_antiguedad_anios integer, p_dias_correspondientes integer, p_token uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare cantidad integer;
begin
  if nullif(trim(p_nombre), '') is null or nullif(trim(p_ci), '') is null
     or nullif(trim(p_grado), '') is null or nullif(trim(p_numero_escalafon), '') is null
     or nullif(trim(p_unidad_cargo), '') is null then
    raise exception 'Completa todos los campos obligatorios.';
  end if;
  if p_antiguedad_anios is null or p_antiguedad_anios < 0 or p_dias_correspondientes is null or p_dias_correspondientes < 1 then
    raise exception 'Antigüedad o días correspondientes no válidos.';
  end if;
  if p_mes not in ('Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre') then
    raise exception 'Mes no válido.';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_mes));
  delete from public.cupos_temporales where vence_en <= now();
  if not exists(select 1 from public.cupos_temporales where token=p_token and mes=p_mes and vence_en>now()) then
    raise exception 'El cupo temporal venció. Selecciona el mes otra vez.';
  end if;
  if exists(select 1 from public.reservas_vacaciones where ci = trim(p_ci)) then
    raise exception 'Ese CI ya tiene una reserva.';
  end if;
  select count(*) into cantidad from public.reservas_vacaciones where mes = p_mes;
  if cantidad >= 7 then raise exception 'Ese mes ya está completo.'; end if;
  insert into public.reservas_vacaciones(nombre,ci,mes,grado,numero_escalafon,unidad_cargo,antiguedad_anios,dias_correspondientes)
  values(trim(p_nombre),trim(p_ci),p_mes,trim(p_grado),trim(p_numero_escalafon),trim(p_unidad_cargo),p_antiguedad_anios,p_dias_correspondientes);
  delete from public.cupos_temporales where token=p_token;
  return 'Reserva confirmada.';
end;
$$;
revoke all on function public.confirmar_reserva_completa(text,text,text,text,text,text,integer,integer,uuid) from public;
grant execute on function public.confirmar_reserva_completa(text,text,text,text,text,text,integer,integer,uuid) to anon, authenticated;

drop function if exists public.admin_listar_reservas();
create function public.admin_listar_reservas()
returns table(id bigint,nombre text,ci text,mes text,creado_en timestamptz,grado text,numero_escalafon text,unidad_cargo text,antiguedad_anios integer,dias_correspondientes integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists(select 1 from public.admin_users a where a.user_id=auth.uid()) then
    raise exception 'No tienes permiso para ver las reservas.' using errcode='42501';
  end if;
  return query select r.id,r.nombre,r.ci,r.mes,r.creado_en,r.grado,r.numero_escalafon,r.unidad_cargo,r.antiguedad_anios,r.dias_correspondientes
    from public.reservas_vacaciones r
    order by array_position(array['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre'],r.mes),r.creado_en;
end;
$$;
revoke all on function public.admin_listar_reservas() from public;
grant execute on function public.admin_listar_reservas() to authenticated;
