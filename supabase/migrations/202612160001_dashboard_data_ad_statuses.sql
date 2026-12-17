-- Statut des ads dans le dashboard (2026-12-16).
--
-- La page Ads Performance affiche une colonne « Statut » (En cours / Arrêt). Le
-- statut vient de Meta : un workflow n8n écrit chaque jour l'effective_status
-- de chaque ad dans dim_ads.status. get_dashboard_data renvoie en plus
-- « ads » : { id de l'ad: statut }, sans les autres colonnes de dim_ads.
-- Mêmes droits et même contrôle d'accès qu'avant. Le dashboard fonctionne
-- aussi sans cette migration : la colonne affiche alors « — ».
--
-- À exécuter dans le SQL Editor de Supabase.

begin;

create or replace function public.get_dashboard_data(schema_name text)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
declare
  events jsonb;
  spend jsonb;
  ads jsonb;
begin
  if not exists (
    select 1
      from master.clients c
      join master.client_users cu on cu.client_id = c.id
     where cu.supabase_user_id = auth.uid()
       and c.schema_name = $1
  ) then
    raise exception 'Tenant schema is not authorized' using errcode = '42501';
  end if;

  execute format(
    'select coalesce(jsonb_agg(
        to_jsonb(e) - ''raw_data_json'' - ''form_answers_json'' - ''source_id''
                    - ''date_setting'' - ''date_closing'' - ''show_no_show'' - ''created_at''
        order by e.event_at asc nulls last, e.lead_id asc nulls last, e.event_type asc, e.id asc
      ), ''[]''::jsonb)
       from %I.fact_lead_events as e
      where e.event_type in (''lead_created'', ''setting_updated'', ''closing_updated'')',
    $1
  ) into events;

  execute format(
    'select coalesce(jsonb_agg(to_jsonb(t) - ''created_at'' order by t.spend_date desc, t.id), ''[]''::jsonb)
       from %I.fact_daily_spend as t',
    $1
  ) into spend;

  execute format(
    'select coalesce(jsonb_object_agg(a.id, a.status), ''{}''::jsonb)
       from %I.dim_ads as a
      where a.status is not null and a.status <> ''''',
    $1
  ) into ads;

  return jsonb_build_object('events', events, 'spend', spend, 'ads', ads);
end;
$$;

revoke all on function public.get_dashboard_data(text) from public, anon;
grant execute on function public.get_dashboard_data(text) to authenticated, service_role;

notify pgrst, 'reload schema';

commit;
