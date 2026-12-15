-- Criação de personagem: 20 visuais iniciais (10 masculinos, 10 femininos) do pacote criacao_personagem_20_skins_v1.
-- Aplicada no Supabase em 15/12/2026 (teste desfeito antes: 11 casos ok).
-- São PNGs inteiros (pose neutra, não modulares). O jogador guarda baseId + starterPresetId; o visual com preset não leva roupas do Armário.
create table if not exists lumi_presets_iniciais (
  id text primary key check (id ~ '^inicial_(masculino|feminino)_[0-9]{2}$'),
  genero text not null check (genero in ('masculino','feminino')),
  base_id text not null,
  ativo boolean not null default true
);
insert into lumi_presets_iniciais (id, genero, base_id) values
('inicial_masculino_01','masculino','base_aprovada_v2'),
('inicial_masculino_02','masculino','base_aprovada_v2'),
('inicial_masculino_03','masculino','base_aprovada_v2'),
('inicial_masculino_04','masculino','base_aprovada_v2'),
('inicial_masculino_05','masculino','base_aprovada_v2'),
('inicial_masculino_06','masculino','base_aprovada_v2'),
('inicial_masculino_07','masculino','base_aprovada_v2'),
('inicial_masculino_08','masculino','base_aprovada_v2'),
('inicial_masculino_09','masculino','base_aprovada_v2'),
('inicial_masculino_10','masculino','base_aprovada_v2'),
('inicial_feminino_01','feminino','base_feminina_v1'),
('inicial_feminino_02','feminino','base_feminina_v1'),
('inicial_feminino_03','feminino','base_feminina_v1'),
('inicial_feminino_04','feminino','base_feminina_v1'),
('inicial_feminino_05','feminino','base_feminina_v1'),
('inicial_feminino_06','feminino','base_feminina_v1'),
('inicial_feminino_07','feminino','base_feminina_v1'),
('inicial_feminino_08','feminino','base_feminina_v1'),
('inicial_feminino_09','feminino','base_feminina_v1'),
('inicial_feminino_10','feminino','base_feminina_v1')

on conflict (id) do update set genero = excluded.genero, base_id = excluded.base_id;
alter table lumi_presets_iniciais enable row level security;
revoke all on lumi_presets_iniciais from anon, authenticated;

alter table lumi_jogadores add column if not exists base_id text;
alter table lumi_jogadores add column if not exists starter_preset_id text references lumi_presets_iniciais(id);

-- visual público: {itens, pose} (roupas modulares) OU {itens:[], pose:'neutra', preset} (visual inicial inteiro)
create or replace function lumi_visual_v4_limpo(p jsonb)
returns jsonb language plpgsql immutable as $$
declare ids jsonb; pr text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return null; end if;
  ids := coalesce(p->'itens', '[]');
  if jsonb_typeof(ids) <> 'array' or jsonb_array_length(ids) > 12 then return null; end if;
  if exists (select 1 from jsonb_array_elements(ids) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^(item|skin)_[a-z0-9_]{1,60}$') then return null; end if;
  if coalesce(p->>'pose', 'neutra') !~ '^[a-z0-9_]{1,40}$' then return null; end if;
  pr := p->>'preset';
  if pr is not null then
    -- o preset é o corpo inteiro: sem roupas modulares por cima e só na pose neutra
    if pr !~ '^inicial_(masculino|feminino)_[0-9]{2}$' or jsonb_array_length(ids) > 0 then return null; end if;
    return jsonb_build_object('itens', '[]'::jsonb, 'pose', 'neutra', 'preset', pr);
  end if;
  return jsonb_build_object('itens', ids, 'pose', coalesce(p->>'pose', 'neutra'));
end $$;

create or replace function lumi_visual_v4_salvar(p_visual jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb; j lumi_jogadores;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  select * into j from lumi_jogadores where user_id = auth.uid();
  v := lumi_visual_v4_limpo(p_visual);
  if p_visual is not null and v is null then raise exception 'Visual inválido.'; end if;
  -- o visual inicial não é compra: só vale o que o jogador escolheu ao criar
  if v ? 'preset' and v->>'preset' is distinct from j.starter_preset_id then raise exception 'Esse visual inicial não é seu.'; end if;
  -- corpo feminino: ainda não há roupas modulares; fica sempre no visual inicial escolhido (nunca no corpo masculino)
  if j.base_id = 'base_feminina_v1' then
    if v is not null and jsonb_array_length(v->'itens') > 0 then raise exception 'As roupas do Armário ainda não servem no corpo feminino.'; end if;
    v := case when j.starter_preset_id is null then null else jsonb_build_object('itens', '[]'::jsonb, 'pose', 'neutra', 'preset', j.starter_preset_id) end;
  end if;
  update lumi_jogadores set visual_v4 = v, visual_v4_em = now() where user_id = auth.uid();
  return jsonb_build_object('visual', v, 'em_ms', floor(extract(epoch from now()) * 1000));
end $$;
