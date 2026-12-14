-- 009: auditoria automatica e somente leitura da integridade operacional.
create table if not exists public.execucoes_auditoria (
  id bigint generated always as identity primary key,
  origem text not null default 'manual' check (origem in ('manual','automatica')),
  status text not null check (status in ('ok','alerta','erro')),
  total_verificacoes integer not null default 0,
  total_alertas integer not null default 0,
  resultado jsonb not null default '[]'::jsonb,
  executado_em timestamptz not null default now()
);
alter table public.execucoes_auditoria enable row level security;
drop policy if exists execucoes_auditoria_admin_read on public.execucoes_auditoria;
create policy execucoes_auditoria_admin_read on public.execucoes_auditoria
  for select to authenticated using (public.is_admin());
revoke all on public.execucoes_auditoria from anon, authenticated;
grant select on public.execucoes_auditoria to authenticated;

create or replace function public._executar_auditoria_integridade(p_origem text default 'manual')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_resultado jsonb := '[]'::jsonb;
  v_total integer := 0;
  v_alertas integer := 0;
  v_id bigint;
  v_count bigint;
begin
  -- Verificação 1: saldo fora dos limites cadastrados.
  select count(*) into v_count
  from public.lotes
  where saldo_bags < 0 or saldo_bags > quantidade_original;
  v_total := v_total + 1;
  v_alertas := v_alertas + case when v_count > 0 then 1 else 0 end;
  v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
    'codigo','saldo_fora_limites','titulo','Saldo fora dos limites',
    'quantidade',v_count,'severidade',case when v_count > 0 then 'erro' else 'ok' end,
    'detalhe','Lotes com saldo negativo ou maior que a quantidade original.'
  ));

  -- Verificação 2: saldo calculado a partir dos carregamentos ainda ativos.
  select count(*) into v_count
  from public.lotes l
  where l.saldo_bags <> l.quantidade_original - coalesce((
    select sum(i.quantidade)
    from public.itens_carregamento i
    join public.carregamentos c on c.id = i.carregamento_id
    where i.lote_id = l.id and c.status = 'ativo'
  ),0);
  v_total := v_total + 1;
  v_alertas := v_alertas + case when v_count > 0 then 1 else 0 end;
  v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
    'codigo','saldo_divergente','titulo','Saldo diferente dos carregamentos ativos',
    'quantidade',v_count,'severidade',case when v_count > 0 then 'alerta' else 'ok' end,
    'detalhe','Compara saldo atual com quantidade original menos bags em carregamentos ativos. Ajustes manuais ou histórico anterior podem gerar alertas que exigem conferência.'
  ));

  -- Verificação 3: carregamentos ativos sem itens.
  select count(*) into v_count
  from public.carregamentos c
  where c.status = 'ativo' and not exists (
    select 1 from public.itens_carregamento i where i.carregamento_id = c.id
  );
  v_total := v_total + 1;
  v_alertas := v_alertas + case when v_count > 0 then 1 else 0 end;
  v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
    'codigo','carregamento_sem_itens','titulo','Carregamentos ativos sem itens',
    'quantidade',v_count,'severidade',case when v_count > 0 then 'erro' else 'ok' end,
    'detalhe','Carregamentos ativos que não possuem nenhum lote associado.'
  ));

  -- Verificação 4: consistência matemática do peso registrado em cada item.
  select count(*) into v_count
  from public.itens_carregamento i
  where abs(coalesce(i.peso_total_kg,0) -
    ((i.quantidade * i.peso_por_bag_snapshot) + coalesce(i.sobra_kg,0))) > 0.01;
  v_total := v_total + 1;
  v_alertas := v_alertas + case when v_count > 0 then 1 else 0 end;
  v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
    'codigo','peso_inconsistente','titulo','Peso dos itens inconsistente',
    'quantidade',v_count,'severidade',case when v_count > 0 then 'erro' else 'ok' end,
    'detalhe','Compara peso total com bags multiplicadas pelo peso por bag, somadas às sobras.'
  ));

  insert into public.execucoes_auditoria(origem,status,total_verificacoes,total_alertas,resultado)
  values (case when p_origem = 'automatica' then 'automatica' else 'manual' end,
    case when v_alertas > 0 then 'alerta' else 'ok' end,
    v_total,v_alertas,v_resultado)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.auditar_integridade_agora()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Somente administradores podem executar a auditoria';
  end if;
  return public._executar_auditoria_integridade('manual');
end;
$$;
revoke all on function public._executar_auditoria_integridade(text) from public, anon, authenticated;
revoke all on function public.auditar_integridade_agora() from public, anon;
grant execute on function public.auditar_integridade_agora() to authenticated;

-- Agenda a execução automática de hora em hora. A função interna não é exposta
-- aos usuários autenticados; somente o agendador do banco a executa.
create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'auditoria-integridade-horaria';
    perform cron.schedule(
      'auditoria-integridade-horaria',
      '0 * * * *',
      $job$select public._executar_auditoria_integridade('automatica');$job$
    );
  end if;
end $$;
notify pgrst, 'reload schema';
