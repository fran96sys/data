-- Ejecutar una vez en SQL Editor. Conserva los registros existentes.
alter table public.reservas_vacaciones alter column mes drop not null;

create or replace function public.guardar_datos_personal(
  p_grado text, p_nombre text, p_ci text, p_numero_escalafon text,
  p_unidad_cargo text, p_antiguedad_anios integer, p_dias_correspondientes integer
)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if nullif(trim(p_grado),'') is null or nullif(trim(p_nombre),'') is null
     or nullif(trim(p_ci),'') is null or nullif(trim(p_numero_escalafon),'') is null
     or nullif(trim(p_unidad_cargo),'') is null then
    raise exception 'Completa todos los campos.';
  end if;
  if p_antiguedad_anios is null or p_antiguedad_anios not between 0 and 80
     or p_dias_correspondientes is null or p_dias_correspondientes not between 1 and 365 then
    raise exception 'Revisa los años de servicio y los días.';
  end if;
  insert into public.reservas_vacaciones(grado,nombre,ci,numero_escalafon,unidad_cargo,antiguedad_anios,dias_correspondientes,mes)
  values(trim(p_grado),trim(p_nombre),trim(p_ci),trim(p_numero_escalafon),trim(p_unidad_cargo),p_antiguedad_anios,p_dias_correspondientes,null);
  return 'Datos guardados.';
exception when unique_violation then
  raise exception 'Ese CI ya está registrado.';
end;
$$;
revoke all on function public.guardar_datos_personal(text,text,text,text,text,integer,integer) from public;
grant execute on function public.guardar_datos_personal(text,text,text,text,text,integer,integer) to anon, authenticated;
