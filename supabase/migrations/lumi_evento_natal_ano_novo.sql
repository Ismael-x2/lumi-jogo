-- Evento Natal & Ano Novo: trilha gratuita de sininhos (10 por dia, até 3 dias), tudo decidido no servidor.
-- Aplicada no Supabase em 15/12/2026 (teste desfeito antes: 9 casos ok).
-- Premium, entrega secreta, aventura e histórias NÃO estão implementadas (sem preço, prêmio ou conteúdo definidos).
create table if not exists lumi_evento_resgates (
  jogador_id uuid not null references auth.users(id) on delete cascade,
  evento text not null,
  trilha text not null check (trilha in ('free','premium')),
  dia date not null,                       -- data em America/Sao_Paulo
  qtd int not null check (qtd > 0),
  criado_em timestamptz not null default now(),
  primary key (jogador_id, evento, trilha, dia)  -- chave única por jogador/evento/trilha/dia
);
create table if not exists lumi_evento_saldo (
  jogador_id uuid not null references auth.users(id) on delete cascade,
  evento text not null,
  moeda text not null default 'sininhos',
  saldo int not null default 0 check (saldo >= 0),
  primary key (jogador_id, evento, moeda)
);
alter table lumi_evento_resgates enable row level security;
alter table lumi_evento_saldo enable row level security;
revoke all on lumi_evento_resgates, lumi_evento_saldo from anon, authenticated;

insert into lumi_config (chave, valor) values
  ('evento_natal_ano_novo', '{"ativo":true,"inicio":null,"fim":null,"diario":10,"dias":3,"moeda":"sininhos"}'::jsonb)
on conflict (chave) do nothing;

create or replace function lumi_natal_estado_de(p_uid uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'balance', coalesce((select saldo from lumi_evento_saldo where jogador_id = p_uid and evento = 'natal-ano-novo' and moeda = 'sininhos'), 0),
    'free', coalesce((select jsonb_agg(to_char(dia,'YYYY-MM-DD') order by dia) from lumi_evento_resgates where jogador_id = p_uid and evento = 'natal-ano-novo' and trilha = 'free'), '[]'::jsonb),
    'premium', coalesce((select jsonb_agg(to_char(dia,'YYYY-MM-DD') order by dia) from lumi_evento_resgates where jogador_id = p_uid and evento = 'natal-ano-novo' and trilha = 'premium'), '[]'::jsonb),
    'premiumActive', false,
    'secretClaimed', false,
    'hoje', to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD'),
    'virada_ms', floor(extract(epoch from (((now() at time zone 'America/Sao_Paulo')::date + 1)::timestamp at time zone 'America/Sao_Paulo')) * 1000),
    'agora_ms', floor(extract(epoch from now()) * 1000))
$$;
revoke all on function lumi_natal_estado_de(uuid) from public, anon, authenticated;

create or replace function lumi_natal_estado()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     or not exists (select 1 from lumi_jogadores where user_id = auth.uid()) then
    raise exception 'Entre na sua conta para participar do evento.';
  end if;
  return lumi_natal_estado_de(auth.uid());
end $$;

create or replace function lumi_natal_pegar(p_trilha text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cfg jsonb; hoje date; feitos int; qtd int;
begin
  if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, false)
     or not exists (select 1 from lumi_jogadores where user_id = auth.uid()) then
    raise exception 'Entre na sua conta para pegar os sininhos.';
  end if;
  if p_trilha is distinct from 'free' then raise exception 'A trilha premium ainda não está disponível.'; end if;
  select valor into cfg from lumi_config where chave = 'evento_natal_ano_novo';
  if cfg is null or not coalesce((cfg->>'ativo')::boolean, false) then raise exception 'O evento não está ativo.'; end if;
  hoje := (now() at time zone 'America/Sao_Paulo')::date;
  if cfg->>'inicio' is not null and hoje < (cfg->>'inicio')::date then raise exception 'O evento ainda não começou.'; end if;
  if cfg->>'fim' is not null and hoje > (cfg->>'fim')::date then raise exception 'O evento já terminou.'; end if;
  -- um resgate por vez por jogador (cliques repetidos e várias sessões)
  perform pg_advisory_xact_lock(hashtext('lumi_natal:' || auth.uid()::text));
  if exists (select 1 from lumi_evento_resgates where jogador_id = auth.uid() and evento = 'natal-ano-novo' and trilha = 'free' and dia = hoje) then
    raise exception 'Você já pegou os sininhos de hoje.';
  end if;
  select count(*) into feitos from lumi_evento_resgates where jogador_id = auth.uid() and evento = 'natal-ano-novo' and trilha = 'free';
  if feitos >= coalesce((cfg->>'dias')::int, 3) then raise exception 'Você já completou os 3 dias.'; end if;
  qtd := greatest(1, coalesce((cfg->>'diario')::int, 10));
  insert into lumi_evento_resgates (jogador_id, evento, trilha, dia, qtd) values (auth.uid(), 'natal-ano-novo', 'free', hoje, qtd);
  insert into lumi_evento_saldo (jogador_id, evento, moeda, saldo) values (auth.uid(), 'natal-ano-novo', 'sininhos', qtd)
    on conflict (jogador_id, evento, moeda) do update set saldo = lumi_evento_saldo.saldo + excluded.saldo;
  return lumi_natal_estado_de(auth.uid());
end $$;
revoke all on function lumi_natal_estado(), lumi_natal_pegar(text) from public, anon;
grant execute on function lumi_natal_estado(), lumi_natal_pegar(text) to authenticated;
