-- Autoridade sobe sozinha: ao recalcular, pedras iguais suficientes viram a pedra seguinte, em cadeia
-- (3 Bronze → 1 Prata, 3 Prata → 1 Ouro, 4 Ouro → 1 Ouro grande, 5 Ouro grande → 1 Rubi). Os pontos não mudam:
-- só junta quando combinar_qtd × valor = valor da pedra seguinte. O botão Combinar continua funcionando.
-- Aplicada no Supabase em 15/12/2026 (teste desfeito antes: 3 bronze→prata, 70 pts→ouro, 2 bronze fica, 900 pts→rubi; grátis do dia sem mudança).
create or replace function lumi_recalcular_nivel(p_uid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare novo text; antigo text; ord_novo int; ord_antigo int; pts int; de lumi_niveis; para lumi_niveis; tem int; k int;
begin
  select nivel_id into antigo from lumi_jogadores where user_id = p_uid for update;
  if not found then return; end if;
  for de in select * from lumi_niveis where ativo and combinar_qtd is not null order by ordem loop
    select * into para from lumi_niveis where ativo and ordem > de.ordem order by ordem limit 1;
    continue when para.id is null or de.combinar_qtd * de.valor <> para.valor;
    select qtd into tem from lumi_inventario where jogador_id = p_uid and nivel_id = de.id for update;
    k := coalesce(tem, 0) / de.combinar_qtd;
    if k > 0 then
      update lumi_inventario set qtd = qtd - k * de.combinar_qtd where jogador_id = p_uid and nivel_id = de.id;
      perform lumi_dar_pedras(p_uid, para.id, k, 'combinacao',
        'Subiu sozinho: ' || k * de.combinar_qtd || ' ' || de.nome || ' viraram ' || k || ' ' || para.nome);
    end if;
  end loop;
  select n.id, n.ordem into novo, ord_novo from lumi_inventario i join lumi_niveis n on n.id = i.nivel_id
    where i.jogador_id = p_uid and i.qtd > 0 order by n.ordem desc limit 1;
  select coalesce(sum(i.qtd * n.valor), 0) into pts from lumi_inventario i join lumi_niveis n on n.id = i.nivel_id where i.jogador_id = p_uid;
  select ordem into ord_antigo from lumi_niveis where id = antigo;
  update lumi_jogadores set pontos = pts, nivel_id = novo,
    nivel_desde = case when novo is distinct from antigo then now() else nivel_desde end where user_id = p_uid;
  if novo is not null and coalesce(ord_novo, 0) > coalesce(ord_antigo, 0) then
    insert into lumi_autoridade_historico (jogador_id, tipo, nivel_id, detalhe)
      values (p_uid, 'promocao', novo, 'Autoridade subiu para ' || (select nome from lumi_niveis where id = novo));
  end if;
end $$;
-- aplica a regra nova em quem já tem pedras acumuladas
select lumi_recalcular_nivel(user_id) from lumi_jogadores;
