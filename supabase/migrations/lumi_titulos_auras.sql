-- Títulos de autoridade e a aura fixa de cada um (pacote lumi_13_auras_hd_v2).
-- O título sai dos pontos de autoridade (pontos + pontas). A aura do título é automática e fixa; abaixo do Pai não há aura.
-- Auras compradas (futuras) vão no visual equipado; ao desequipar, volta a aura do título.
-- Aplicada no Supabase em 16/12/2026 (teste desfeito antes: 0/19/20/99/100/4500/5000/100M pontos conferidos).
create table if not exists lumi_titulos (
  id text primary key, ordem int not null unique, nome text not null, pontos_min bigint not null unique, aura_id text
);
insert into lumi_titulos (id, ordem, nome, pontos_min, aura_id) values
('novato',0,'Novato',0,NULL),
('profissional',1,'Profissional',20,NULL),
('intocavel',2,'Intocável',50,NULL),
('pai',3,'Pai',100,'aura_titulo_pai_001'),
('anjo_do_lumi',4,'Anjo do Lumi',500,'aura_titulo_anjo_do_galaxy_001'),
('deus_do_lumi',5,'Deus do Lumi',1000,'aura_titulo_deus_do_galaxy_001'),
('todo_poderoso',6,'Todo-poderoso',5000,'aura_titulo_todo_poderoso_001'),
('mister_universo',7,'Mister Universo',10000,'aura_titulo_mister_universo_001'),
('lenda_do_lumi',8,'Lenda do Lumi',50000,'aura_titulo_lenda_do_galaxy_001'),
('premie_do_lumi',9,'Premiê do Lumi',100000,'aura_titulo_premie_do_galaxy_001'),
('guardiao',10,'Guardião',500000,'aura_titulo_guardiao_001'),
('imperador',11,'Imperador',1000000,'aura_titulo_imperador_001'),
('soberano',12,'Soberano',5000000,'aura_titulo_soberano_001'),
('protetor',13,'Protetor',10000000,'aura_titulo_protetor_001'),
('imortal',14,'Imortal',50000000,'aura_titulo_imortal_001'),
('glorioso',15,'Glorioso',100000000,'aura_titulo_glorioso_001')
on conflict (id) do update set ordem = excluded.ordem, nome = excluded.nome, pontos_min = excluded.pontos_min, aura_id = excluded.aura_id;
alter table lumi_titulos enable row level security;
revoke all on lumi_titulos from anon, authenticated;

create or replace function lumi_titulo_de(p_pontos bigint)
returns lumi_titulos language sql stable security definer set search_path = public as $$
  select * from lumi_titulos where pontos_min <= greatest(coalesce(p_pontos, 0), 0) order by pontos_min desc limit 1
$$;
revoke all on function lumi_titulo_de(bigint) from public, anon, authenticated;

-- perfis públicos dos jogadores no planeta: + título e aura do título
create or replace function lumi_publicos(p_ids uuid[])
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.user_id, 'nome', j.nome, 'usuario', j.usuario, 'visual', j.visual_v4,
           'em_ms', floor(extract(epoch from j.visual_v4_em) * 1000),
           'titulo', t.nome, 'aura', t.aura_id)), '[]')
  from lumi_jogadores j left join lateral (select * from lumi_titulo_de(j.pontos::bigint + j.credito)) t on true
  where auth.uid() is not null and j.user_id = any (p_ids[1:50])
$$;
