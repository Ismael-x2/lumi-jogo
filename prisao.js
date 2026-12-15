// Lumi — autoridades, prisão e missões (servidor: Supabase, funções lumi_*)
// Todas as regras (quem pode prender, pena máxima por cargo, redução por missão, fim da pena) ficam no servidor.
(() => {
  const SUPA_URL = 'https://yvifxwdbyhhndfwqdlpq.supabase.co';
  const SUPA_KEY = 'sb_publishable_ScbanC-vPPDWtCvU6EKrtw_-T73vey2';
  const $ = id => document.getElementById(id);
  const BRT = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  const BRTD = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const msg = (t, k = 'top') => window.MUNDO && MUNDO.salaMsg ? MUNDO.salaMsg('Prisão', t, k) : null;
  const dur = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + 'h ' : '') + String(m).padStart(h ? 2 : 1, '0') + 'min ' + String(x).padStart(2, '0') + 's'; };

  let sb = null, eu = null, preso = null, offset = 0, tick = 0, poll = 0;
  const agora = () => Date.now() + offset;

  // bloqueio de viagem enquanto preso (usado por mundo.js e pelo NEXUS)
  window.LUMI_BLOQUEIO = id => preso && id !== 'prisao' ? `Você está preso até ${BRT.format(new Date(preso.fim))} (Brasília). Faça missões para sair antes.` : null;

  async function rpc(fn, args) {
    const { data, error } = await sb.rpc(fn, args || {});
    if (error) throw new Error(error.message.replace(/^.*?:\s*/, '') || 'Erro no servidor.');
    return data;
  }

  // ---------- painel do preso (no planeta)
  function hudPreso() {
    const h = $('pzHud');
    if (!preso) { h.hidden = true; clearInterval(tick); return; }
    h.hidden = false;
    const restante = (new Date(preso.fim) - agora()) / 1000;
    const total = preso.minutos * 60;
    $('pzTempo').textContent = dur(restante);
    $('pzFim').textContent = BRT.format(new Date(preso.fim));
    $('pzMotivoTxt').textContent = preso.motivo;
    $('pzBar').style.width = Math.min(100, 100 * (1 - restante / total)) + '%';
    $('pzRed').textContent = `Missões: −${Math.floor(preso.reducao_seg / 60)} de ${Math.floor(preso.reducao_max_seg / 60)} min possíveis`;
    const lis = preso.missoes.map(m => {
      const ini = m.iniciada_em ? new Date(m.iniciada_em).getTime() : 0;
      const falta = ini ? (ini + m.tempo_min_seg * 1000 - agora()) / 1000 : 0;
      let acao;
      if (m.concluida_em) acao = '<span class="pz-ok">Feita</span>';
      else if (!ini) acao = `<button class="mbtn pri" data-ini="${esc(m.id)}">Começar</button>`;
      else if (falta > 0) acao = `<span class="pz-run">${dur(falta)}</span>`;
      else acao = `<button class="mbtn pri" data-fim="${esc(m.id)}">Concluir</button>`;
      return `<li><div><strong>${esc(m.nome)}</strong> <em>−${m.reducao_min} min</em><small>${esc(m.descricao)}</small></div>${acao}</li>`;
    }).join('');
    if ($('pzMis').dataset.v !== lis) { $('pzMis').innerHTML = lis; $('pzMis').dataset.v = lis; }
    if (restante <= 0) atualizar();
  }

  async function atualizar() {
    if (!sb) return;
    try {
      const d = await rpc('lumi_minha_prisao');
      if (d && d.agora) offset = new Date(d.agora).getTime() - Date.now();
      const antes = preso;
      preso = d && d.id ? d : null;
      if (preso && !antes) {
        msg(`Você foi preso: ${preso.motivo}. Pena até ${BRT.format(new Date(preso.fim))} (Brasília).`);
        if (window.MUNDO && MUNDO.planeta !== 'prisao') { window.LUMI_FORCAR = true; await MUNDO.teletransportar('prisao'); window.LUMI_FORCAR = false; }
      }
      if (!preso && antes) msg('Pena cumprida. Você está livre para viajar.', 'eu');
      clearInterval(tick); if (preso) tick = setInterval(hudPreso, 1000);
      hudPreso();
    } catch (e) { console.warn('[prisão]', e.message); }
  }

  $('pzMis').addEventListener('click', async e => {
    const b = e.target.closest('button[data-ini],button[data-fim]'); if (!b || b.disabled) return;
    b.disabled = true;
    try {
      const d = b.dataset.ini ? await rpc('lumi_iniciar_missao', { p_missao: b.dataset.ini }) : await rpc('lumi_concluir_missao', { p_missao: b.dataset.fim });
      if (d && d.livre) { preso = null; msg('Missão concluída e pena encerrada. Você está livre!', 'eu'); hudPreso(); return; }
      if (b.dataset.fim) msg('Missão concluída. Tempo de prisão reduzido.', 'eu');
      if (d && d.id) { preso = d; $('pzMis').dataset.v = ''; hudPreso(); }
    } catch (err) { msg(err.message); b.disabled = false; }
  });

  // ---------- painel da autoridade
  let painel = null;
  async function abrirPainel() {
    const dlg = $('pzDlg');
    $('pzErro').textContent = '';
    try { painel = await rpc('lumi_painel'); } catch (e) { $('pzErro').textContent = e.message; dlg.showModal(); return; }
    const me = painel.eu;
    try { mostrarProgresso(await rpc('lumi_minha_autoridade')); } catch (e) { $('gmEu').textContent = e.message; }
    $('pzCargo').textContent = me.pode_prender ? (me.pena_max_min ? `Pode prender por até ${me.pena_max_min} min quem tem autoridade abaixo da sua.` : 'Pode prender sem limite de tempo quem tem autoridade abaixo da sua.') : 'Seu nível ainda não pode prender ninguém.';
    $('pzPrenderBox').hidden = !me.pode_prender;
    $('gmCompra').hidden = !me.dono; $('gmDonoEv').hidden = !me.dono; $('gmDonoRec').hidden = !me.dono; $('gmDonoTirar').hidden = !me.dono; $('gmDonoCol').hidden = !me.dono;
    if (me.dono) carregarItensColecao();
    const alvos = (painel.jogadores || []).filter(j => j.nivel < me.nivel);
    $('pzAlvo').innerHTML = alvos.length ? alvos.map(j => `<option value="${esc(j.id)}" ${j.preso ? 'disabled' : ''}>${esc(j.nome)} (${esc(j.cargo)})${j.preso ? ' — preso' : ''}</option>`).join('') : '<option value="">Nenhum jogador abaixo do seu cargo</option>';
    $('pzMin').max = me.pena_max_min || 100000;
    $('pzPrender').disabled = !me.pode_prender || !alvos.length;
    const ps = painel.prisoes || [];
    $('pzLista').innerHTML = ps.length ? ps.map(p => `<li><div><strong>${esc(p.preso)}</strong> até ${esc(BRTD.format(new Date(p.fim)))}<small>${esc(p.motivo)} · por ${esc(p.autoridade || '—')}</small></div><button class="mbtn" data-soltar="${esc(p.id)}">Soltar</button></li>`).join('') : '<li><small>Ninguém preso agora.</small></li>';
    const podeCargo = me.nivel >= 7;
    $('pzCargos').hidden = !podeCargo;
    if (podeCargo) {
      $('pzCAlvo').innerHTML = alvos.map(j => `<option value="${esc(j.id)}">${esc(j.nome)} (${esc(j.cargo)})</option>`).join('');
      $('pzCNovo').innerHTML = (painel.cargos || []).filter(c => c.nivel < me.nivel).map(c => `<option value="${esc(c.id)}">${esc(c.nome)}${c.pena_max_min ? ' — até ' + c.pena_max_min + ' min' : ''}</option>`).join('');
    }
    if (!dlg.open) dlg.showModal();
  }
  function mostrarProgresso(a) {
    const niv = a.niveis || [], at = niv.find(n => n.id === a.nivel) || null, px = a.proximo;
    const N = n => n && { nome: n.nome, gema: n.gema_arquivo, cor: n.cor, raridade: n.raridade };
    window.LUMI_NIVEL = N(at);
    window.LUMI_NIVEIS = niv; window.LUMI_AUT = { titulo: a.autoridade.titulo, nivelId: a.nivel, proximo: px, pontos: a.pontos, inventario: a.inventario || {}, pontas: a.credito || 0 };
    window.dispatchEvent(new Event('lumi:autoridade'));
    const alvo = px ? niv.find(n => n.id === px.id) : null;
    const base = at ? at.pontos_min : 0, topo = alvo ? alvo.pontos_min : base || 1;
    const pct = alvo ? Math.min(100, 100 * (a.pontos - base) / Math.max(1, topo - base)) : 100;
    let falta = 'Nível máximo alcançado.';
    if (px) {
      const parts = [];
      if (px.faltam_pontos > 0) parts.push(`faltam ${px.faltam_pontos} pontos`);
      if (px.liberado_em && new Date(px.liberado_em) > new Date(a.agora)) parts.push(`libera em ${BRTD.format(new Date(px.liberado_em))}`);
      falta = `Próximo: ${px.nome}` + (parts.length ? ' — ' + parts.join(' e ') : ' — sobe no próximo acesso');
    }
    $('gmEu').innerHTML = `<div class="gm-ico">${icone(N(at), 56) || '<span class="gm-txt" style="background:var(--line)">—</span>'}</div><div style="flex:1;min-width:0"><strong>${esc(at ? at.nome : 'Sem nível')}</strong><small>${a.pontos} pontos · ${esc(a.autoridade.titulo)}</small><div class="gm-bar"><i style="width:${pct}%"></i></div><small>${esc(falta)}</small></div>`;
    $('gmLista').innerHTML = niv.map(n => `<li class="${n.id === a.nivel ? 'on' : ''}"><div class="gm-ico">${icone(N(n), 40)}</div><div><strong>${esc(n.nome)}</strong> <span class="gm-rar" style="color:${esc(n.cor)}">${esc(n.raridade)}</span><small>${n.pontos_min} pontos${n.dias_no_anterior ? ' · ' + n.dias_no_anterior + ' dias no nível anterior' : ''}</small></div><small>prende até<br><b>${n.pena_max_min ? n.pena_max_min + ' min' : 'sem limite'}</b></small></li>`).join('');
    $('gmHist').innerHTML = a.historico.length ? a.historico.map(h => { const n = niv.find(x => x.id === h.nivel); return `<li>${n ? '<span class="gm-ico" style="width:22px;height:22px;display:inline-grid;vertical-align:middle;margin-right:4px">' + icone(N(n), 22) + '</span>' : ''}${esc(h.detalhe)}${h.tipo === 'uso' ? ` <b>−${h.qtd}</b>` : h.qtd ? ` <b>+${h.qtd}</b>` : ''}<small>${esc(BRTD.format(new Date(h.quando)))}</small></li>`; }).join('') : '<li><small>Nada ainda.</small></li>';
    // inventário + combinação
    const inv = a.inventario || {};
    $('gmInv').innerHTML = niv.map((n, i) => {
      const tem = inv[n.id] || 0, prox = niv[i + 1], q = n.combinar_qtd;
      const comb = q && prox ? `<div class="gm-mini"><i style="width:${Math.min(100, 100 * tem / q)}%"></i></div><span class="cb">${Math.min(tem, q)}/${q} → 1 ${esc(prox.nome)} (sobe sozinho)</span>${tem >= q ? `<button data-comb="${esc(n.id)}" data-txt="Usar ${q} ${esc(n.nome)} → 1 ${esc(prox.nome)}">Combinar</button>` : ''}` : '<span class="cb">Pedra máxima</span>';
      const pt = n.id === 'bronze' ? (a.credito || 0) % 5 : 0;
      return `<div class="gm-cel ${tem || pt ? '' : 'vazia'}" style="--c:${esc(n.cor)}">${tem ? `<b class="qt">${tem}</b>` : ''}<div class="gm-ico">${tem || !pt ? icone(N(n), 52) : lumiEstrelaParcial(pt, 52, true)}</div>${pt ? `<span class="cb">${tem ? lumiEstrelaParcial(pt, 18, true) + ' ' : ''}${pt}/5 pontos de bronze (5 = 1 estrela)</span>` : ''}<span class="nm">${esc(n.nome)}</span><span class="rr" style="color:${esc(n.cor)}">${esc(n.raridade)}</span>${comb}</div>`;
    }).join('');
    const teto = niv.find(n => n.id === a.recompensa_max) || niv[2];
    const cq = (a.conquistas || []).map(c => { const n = niv.find(x => x.id === c.nivel); return `<li>${c.feita ? '✅' : '⬜'} <b>${esc(c.nome)}</b> — ${c.qtd} ${esc(n ? n.nome : c.nivel)}<small>${esc(c.descricao)}</small></li>`; }).join('');
    $('gmComo').innerHTML = `<ul class="gm-como">
      <li><b>Compra</b> — o valor pago vira pedras na hora, das maiores para as menores.<small>O Dono lança depois do pagamento. Cada pagamento só vale uma vez.${a.credito ? ` Você tem ${a.credito} de 5 pontas na próxima estrela de bronze.` : ''}</small></li>
      <li><b>Sobe sozinho</b> — juntou pedras iguais suficientes, elas viram a pedra seguinte na hora e a sua autoridade sobe: 3 Bronze → 1 Prata, 3 Prata → 1 Ouro, 4 Ouro → 1 Ouro grande, 5 Ouro grande → 1 Rubi.<small>Os pontos não mudam; só a pedra.</small></li>
      <li><b>Eventos, desafios e atividades especiais</b> — digite o código abaixo. Cada código vale uma vez por jogador.</li>
      <li><b>Recompensas oficiais</b> — dadas pelo Dono.</li>
      <li><b>Limite</b> — pedras grátis (conquistas, eventos e recompensas) vão até <b>${esc(teto ? teto.nome : 'Ouro')}</b>, no máximo ${a.gratis_limite} pontos por dia. Hoje: ${a.gratis_hoje}/${a.gratis_limite}.<small>Rubi e acima vêm por compra ou juntando pedras.</small></li>
      ${cq}</ul>`;
    const ops = niv.filter(n => n.ordem <= (teto ? teto.ordem : 3)).map(n => `<option value="${esc(n.id)}">${esc(n.nome)} (${n.valor} pts)</option>`).join('');
    $('gmEvPedra').innerHTML = ops; $('gmRPedra').innerHTML = ops;
    verNovidades(a, niv);
  }
  // ---------- animações: pedra nova e evolução de autoridade
  function imgPedra(n) {
    if (n.src) return n.src;
    const mt = window.LUMI_METAL && LUMI_METAL[{ Bronze: 'bronze', Prata: 'prata', Ouro: 'ouro', 'Ouro grande': 'ouro_grande', Rubi: 'rubi' }[n.nome]];
    if (mt) return mt;
    if (n.gema) return 'assets/gemas/' + n.gema;
    const sg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="g" cx=".35" cy=".3"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="${n.cor}"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs><circle cx="50" cy="50" r="44" fill="${n.cor}"/><circle cx="50" cy="50" r="44" fill="url(#g)"/><circle cx="50" cy="50" r="34" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3"/><text x="50" y="60" text-anchor="middle" font-family="Rubik,sans-serif" font-weight="700" font-size="26" fill="#1a1422">${n.nome.slice(0, 2).toUpperCase()}</text></svg>`;
    return 'data:image/svg+xml,' + encodeURIComponent(sg);
  }
  const filaFx = [];
  function animar(n, titulo, sub, evolui) { filaFx.push([n, titulo, sub, evolui]); if (filaFx.length === 1) proximoFx(); }
  function proximoFx() {
    const it = filaFx[0], fx = $('gmFx'); if (!it) { if (fx.open) fx.close(); return; }
    const [n, t, sub, ev] = it;
    fx.style.setProperty('--c', n.cor || '#a98bff'); fx.classList.toggle('evolui', !!ev);
    $('gmFxImg').src = imgPedra(n); $('gmFxImg').alt = n.nome; $('gmFxTit').textContent = t; $('gmFxSub').textContent = sub;
    fx.querySelectorAll('i.fag').forEach(e => e.remove());
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) for (let k = 0; k < (ev ? 36 : 18); k++) {
      const f = document.createElement('i'); f.className = 'fag'; const ang = Math.random() * 6.283, d = 120 + Math.random() * 200;
      f.style.cssText = `left:50%;top:45%;--dx:${Math.cos(ang) * d}px;--dy:${Math.sin(ang) * d}px;animation-delay:${Math.random() * .4}s`; fx.append(f);
    }
    if (!fx.open) fx.showModal();
  }
  $('gmFx').onclick = () => { filaFx.shift(); proximoFx(); };
  $('gmFx').addEventListener('cancel', e => { e.preventDefault(); filaFx.shift(); proximoFx(); });
  function verNovidades(a, niv) {
    const k = 'lumi-inv-visto:' + (eu && eu.user_id || ''); let antes = null;
    try { antes = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    const inv = a.inventario || {}, agora = { inv, nivel: a.nivel };
    try { localStorage.setItem(k, JSON.stringify(agora)); } catch (e) {}
    if (!antes) return; // primeira vez neste aparelho: não anima o que já existia
    const ordemDe = id => (niv.find(n => n.id === id) || {}).ordem || 0;
    if (ordemDe(a.nivel) > ordemDe(antes.nivel)) { const n = niv.find(x => x.id === a.nivel); animar({ nome: n.nome, gema: n.gema_arquivo, cor: n.cor }, 'Autoridade: ' + n.nome + '!', 'Sua autoridade evoluiu. Agora você prende por até ' + (n.pena_max_min ? n.pena_max_min + ' min' : 'sem limite') + '.', true); return; }
    const novas = niv.filter(n => (inv[n.id] || 0) > ((antes.inv || {})[n.id] || 0));
    if (novas.length) { const n = novas[novas.length - 1], q = inv[n.id] - ((antes.inv || {})[n.id] || 0); animar({ nome: n.nome, gema: n.gema_arquivo, cor: n.cor }, '+' + q + ' ' + n.nome, 'Nova pedra no seu inventário.', false); }
  }
  async function recarregarAut() { try { mostrarProgresso(await rpc('lumi_minha_autoridade')); } catch (e) { $('pzErro').textContent = e.message; } }
  $('gmInv').addEventListener('click', async e => {
    const b = e.target.closest('button[data-comb]'); if (!b || b.disabled) return;
    if (!b.classList.contains('conf')) { // 1º toque mostra o custo; 2º confirma
      document.querySelectorAll('#gmInv button.conf').forEach(x => { x.classList.remove('conf'); x.textContent = 'Combinar'; });
      b.classList.add('conf'); b.textContent = 'Confirmar: ' + b.dataset.txt; return;
    }
    b.disabled = true; $('pzErro').textContent = '';
    try { await rpc('lumi_combinar', { p_nivel: b.dataset.comb }); await recarregarAut(); }
    catch (err) { $('pzErro').textContent = err.message; b.disabled = false; }
  });
  $('gmCod').onsubmit = async e => {
    e.preventDefault(); const v = $('gmCodIn').value.trim(); if (!v) return; $('pzErro').textContent = '';
    try { const r = await rpc('lumi_resgatar_evento', { p_codigo: v }); $('gmCodIn').value = ''; await recarregarAut();
      if (r && r.item) { animar({ nome: r.item.nome, src: r.item.imagem ? LUMI_COLECAO.url(r.item.imagem) : null, cor: '#f2b136' }, 'Novo item: ' + r.item.nome, 'Foi para a sua Coleção no perfil.', false); recarregarPerfilServidor(); }
    } catch (err) { $('pzErro').textContent = err.message; }
  };
  $('gmEvOk').onclick = async () => {
    $('pzErro').textContent = ''; $('gmCRes').textContent = '';
    try {
      const r = await rpc('lumi_criar_evento', { p_codigo: $('gmEvCod').value, p_nome: $('gmEvNome').value, p_nivel: $('gmEvPedra').value, p_qtd: +$('gmEvQtd').value, p_horas: +$('gmEvHoras').value, p_max: $('gmEvMax').value ? +$('gmEvMax').value : null });
      if ($('gmEvItem').value) await rpc('lumi_evento_item', { p_codigo: r.codigo, p_item: $('gmEvItem').value });
      $('gmCRes').textContent = `Código ${r.codigo} criado${$('gmEvItem').value ? ' com item de coleção' : ''}, vale até ${BRTD.format(new Date(r.fim))}.`; $('gmEvCod').value = ''; $('gmEvNome').value = '';
    } catch (err) { $('pzErro').textContent = err.message; }
  };
  $('gmROk').onclick = async () => {
    $('pzErro').textContent = ''; $('gmCRes').textContent = '';
    try { const r = await rpc('lumi_dar_recompensa', { p_usuario: $('gmRUser').value, p_nivel: $('gmRPedra').value, p_qtd: +$('gmRQtd').value, p_motivo: $('gmRMot').value }); $('gmCRes').textContent = `Recompensa entregue a @${r.usuario}.`; $('gmRMot').value = ''; }
    catch (err) { $('pzErro').textContent = err.message; }
  };
  $('gmTOk').onclick = async () => {
    $('pzErro').textContent = ''; $('gmCRes').textContent = '';
    try { const r = await rpc('lumi_tirar_pontos', { p_usuario: $('gmTUser').value, p_qtd: +$('gmTQtd').value, p_motivo: $('gmTMot').value }); $('gmCRes').textContent = `@${r.usuario} ficou com ${r.pontos} ponto(s): ${(r.pedras || []).map(p => p.qtd + ' ' + p.nome).join(', ') || 'nenhuma pedra'}${r.pontas ? ` + ${r.pontas} ponta(s)` : ''} — autoridade ${r.autoridade.titulo}.`; $('gmTMot').value = ''; }
    catch (err) { $('pzErro').textContent = err.message; }
  };
  function icone(n, px) {
    if (!n) return '';
    const mt = window.LUMI_METAL && LUMI_METAL[{ Bronze: 'bronze', Prata: 'prata', Ouro: 'ouro', 'Ouro grande': 'ouro_grande', Rubi: 'rubi' }[n.nome]];
    if (mt) return `<img src="${mt}" alt="${esc(n.nome)}" width="${px}" height="${px}">`;
    return n.gema ? `<img src="assets/gemas/128/${esc(n.gema)}" alt="${esc(n.nome)}" width="${px}" height="${px}">` : `<span class="gm-txt" style="background:${esc(n.cor || '#ccc')}">${esc(n.nome.slice(0, 2).toUpperCase())}</span>`;
  }
  $('gmCOk').onclick = async () => {
    const b = $('gmCOk'); b.disabled = true; $('gmCRes').textContent = ''; $('pzErro').textContent = '';
    try {
      const v = parseFloat(String($('gmCValor').value).replace(',', '.'));
      const r = await rpc('lumi_creditar_compra', { p_usuario: $('gmCUser').value, p_valor_reais: v, p_referencia: $('gmCRef').value });
      $('gmCRes').textContent = `@${r.usuario}: ${(r.pedras || []).map(p => p.qtd + ' ' + p.nome).join(', ') || 'nenhuma pedra'}${r.credito ? ` (+${r.credito} de crédito)` : ''} — autoridade ${r.autoridade.titulo}.`;
      $('gmCValor').value = ''; $('gmCRef').value = '';
    } catch (e) { $('pzErro').textContent = e.message; } finally { b.disabled = false; }
  };
  $('pzPrender').onclick = async () => {
    const b = $('pzPrender'); b.disabled = true; $('pzErro').textContent = '';
    try {
      await rpc('lumi_prender', { p_alvo: $('pzAlvo').value, p_minutos: Math.round(+$('pzMin').value), p_motivo: $('pzMotivo').value });
      $('pzMotivo').value = ''; await abrirPainel();
    } catch (e) { $('pzErro').textContent = e.message; b.disabled = false; }
  };
  $('pzLista').addEventListener('click', async e => {
    const b = e.target.closest('[data-soltar]'); if (!b) return; b.disabled = true;
    try { await rpc('lumi_soltar', { p_prisao: b.dataset.soltar }); await abrirPainel(); } catch (err) { $('pzErro').textContent = err.message; b.disabled = false; }
  });
  $('pzCSalvar').onclick = async () => {
    $('pzErro').textContent = '';
    try { await rpc('lumi_definir_cargo', { p_alvo: $('pzCAlvo').value, p_cargo: $('pzCNovo').value }); await abrirPainel(); } catch (e) { $('pzErro').textContent = e.message; }
  };
  $('pzFechar').onclick = () => $('pzDlg').close();
  $('drAut').onclick = () => { document.body.classList.remove('menu-open'); abrirPainel(); };

  // ---------- banner e foto de perfil guardados na conta (Supabase Storage, pasta do próprio jogador)
  async function reduzirImagem(f, max) {
    if (!/^image\/(jpeg|png|webp|heic)/.test(f.type) || f.size < 600e3) return f;
    try {
      const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86)); return b && b.size < f.size ? new File([b], 'img.jpg', { type: 'image/jpeg' }) : f;
    } catch (e) { return f; }
  }
  const atuais = { banner: null, foto: null };
  // coleção: itens ganhos em eventos (imagens no bucket lumi-colecao; só o Dono envia)
  window.LUMI_COLECAO = { url: path => `${SUPA_URL}/storage/v1/object/public/lumi-colecao/${path.split('/').map(encodeURIComponent).join('/')}` };
  async function carregarItensColecao() {
    try { const l = await rpc('lumi_colecao_itens_lista'); $('gmEvItem').innerHTML = '<option value="">Nenhum</option>' + l.map(i => `<option value="${esc(i.id)}">${esc(i.nome)} (${esc(i.raridade)})</option>`).join(''); } catch (e) {}
  }
  async function recarregarPerfilServidor() {
    try { const d = await rpc('lumi_eu'); window.dispatchEvent(new CustomEvent('lumi:perfil', { detail: { nome: d.nome, usuario: d.usuario || '', recado: d.recado || '', banner: d.banner, banner_video: d.banner_video, foto: d.foto, colecao: d.colecao || [] } })); } catch (e) {}
  }
  $('gmColOk').onclick = async () => {
    const b = $('gmColOk'); $('pzErro').textContent = ''; $('gmCRes').textContent = '';
    const nome = $('gmColNome').value.trim(); if (nome.length < 2) { $('pzErro').textContent = 'Dê um nome ao item.'; return; }
    const id = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) + '_' + Date.now().toString(36).slice(-4);
    b.disabled = true;
    try {
      let img = null; const f = $('gmColImg').files[0];
      if (f) { if (f.size > 5e6) throw new Error('Imagem grande demais (máx. 5 MB).'); img = `itens/${id}.${(f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')}`;
        const up = await sb.storage.from('lumi-colecao').upload(img, f, { contentType: f.type, cacheControl: '31536000', upsert: true }); if (up.error) throw new Error(up.error.message); }
      await rpc('lumi_criar_item_colecao', { p_id: id, p_nome: nome, p_descricao: $('gmColDesc').value, p_raridade: $('gmColRar').value, p_imagem: img });
      $('gmCRes').textContent = `Item "${nome}" criado. Escolha ele ao criar um evento.`; $('gmColNome').value = ''; $('gmColDesc').value = ''; $('gmColImg').value = '';
      carregarItensColecao();
    } catch (e) { $('pzErro').textContent = e.message; } finally { b.disabled = false; }
  };

  // baú do tesouro: tempo e prêmio no servidor (um ciclo por jogador)
  window.LUMI_BONECO = { logado: () => !!(sb && eu), estado: (p, s) => rpc('lumi_boneco_estado', { p_planeta: p, p_slot: s }), salvar: (p, s, e) => rpc('lumi_boneco_salvar', { p_planeta: p, p_slot: s, p_estado: e }) };
  // u.c (moeda comprada): saldo e pacotes vêm do servidor; o Pix é criado pela função lumi-uc-pix e o crédito só pelo webhook
  window.LUMI_UC = {
    logado: () => !!(sb && eu),
    saldo: () => rpc('lumi_uc_saldo'),
    // confere a order no Mercado Pago pelo servidor (credita se paga) e devolve o status; se falhar, lê só o banco
    async status(id) {
      try { const { data, error } = await sb.functions.invoke('lumi-uc-pix', { body: { conferir: id } }); if (!error && data && data.status) return data; } catch (e) {}
      return rpc('lumi_uc_recarga_status', { p_id: id });
    },
    async pix(pacoteId) {
      const { data, error } = await sb.functions.invoke('lumi-uc-pix', { body: { pacote_id: pacoteId } });
      if (error) { let m = 'Não deu para gerar o Pix agora.'; try { const j = await error.context.json(); if (j && j.erro) m = j.erro; } catch (e) {} throw new Error(m); }
      return data;
    },
  };
  // balada coletiva: estado público por planeta; ligar/desligar só dono ou DJ (o servidor confere)
  // multiplayer: cliente do Supabase (canais de presença) e visual do corpo novo salvo na conta
  window.LUMI_SB = () => (sb && eu ? sb : null);
  // evento Natal & Ano Novo: estado e resgate decididos no servidor (data em America/Sao_Paulo)
  window.LUMI_NATAL = {
    estado: () => { if (!sb || !eu) return Promise.reject(new Error('Entre na sua conta para participar do evento.')); return rpc('lumi_natal_estado'); },
    pegar: t => { if (!sb || !eu) return Promise.reject(new Error('Entre na sua conta para pegar os sininhos.')); return rpc('lumi_natal_pegar', { p_trilha: t }); },
  };
  window.LUMI_CHAT = {
    enviar: (p, t) => rpc('lumi_chat_enviar', { p_planeta: p, p_texto: t }),
    recentes: p => rpc('lumi_chat_recentes', { p_planeta: p }),
  };
  window.LUMI_VISUAL = {
    salvar: v => rpc('lumi_visual_v4_salvar', { p_visual: v }),
    publicos: ids => rpc('lumi_publicos', { p_ids: ids }),
  };
  window.LUMI_BALADA = {
    pronto: () => !!sb,
    estado: p => rpc('lumi_balada_estado', { p_planeta: p }),
    ligar: (p, r) => rpc('lumi_balada_ligar', { p_planeta: p, p_ritmo: r }),
    desligar: p => rpc('lumi_balada_desligar', { p_planeta: p }),
    dj: (p, u) => rpc('lumi_balada_dj', { p_planeta: p, p_usuario: u }),
    presenca: (p, palco, visual) => rpc('lumi_balada_presenca', { p_planeta: p, p_palco: !!palco, p_visual: visual || null }),
    sair: p => rpc('lumi_balada_sair', { p_planeta: p }),
    mesa: (p, acao, o = {}) => rpc('lumi_balada_mesa', { p_planeta: p, p_acao: acao, p_faixa: o.faixa ?? null, p_pos: o.pos ?? null, p_efeito: o.efeito ?? null, p_rev: o.rev ?? null }),
  };
  window.LUMI_NEVE = { logado: () => !!(sb && eu), estado: () => rpc('lumi_neve_estado'), coletar: () => rpc('lumi_neve_coletar'), jogar: () => rpc('lumi_neve_jogar') };
  window.LUMI_FONTE = { logado: () => !!(sb && eu), estado: p => rpc('lumi_fonte_estado', { p_planeta: p }), coletar: p => rpc('lumi_fonte_coletar', { p_planeta: p }) };
  window.LUMI_BAU = { logado: () => !!(sb && eu), estado: () => rpc('lumi_bau_estado'), coletar: () => rpc('lumi_bau_coletar') };
  // caça-níquel: sorteio e pote no servidor (fichas do jogo, sem dinheiro)
  window.LUMI_CASSINO = { logado: () => !!(sb && eu), girar: m => rpc('lumi_girar', { p_maquina: m || 1 }), estado: () => rpc('lumi_cassino_estado') };
  window.LUMI_MIDIA = {
    logado: () => !!(sb && eu),
    url: path => `${SUPA_URL}/storage/v1/object/public/lumi-perfil/${path.split('/').map(encodeURIComponent).join('/')}`,
    async enviar(tipo, arquivo) {
      if (!sb || !eu) throw new Error('Entre na sua conta.');
      const video = arquivo.type.startsWith('video/');
      const f = video ? arquivo : await reduzirImagem(arquivo, tipo === 'foto' ? 600 : 1920);
      const ext = (f.type.split('/')[1] || 'bin').replace('quicktime', 'mov').replace('jpeg', 'jpg');
      const path = `${eu.user_id}/${tipo}-${Date.now()}.${ext}`;
      const up = await sb.storage.from('lumi-perfil').upload(path, f, { contentType: f.type, cacheControl: '31536000', upsert: false });
      if (up.error) throw new Error(up.error.message);
      await rpc('lumi_salvar_midia', { p_tipo: tipo, p_path: path, p_video: video });
      const velho = atuais[tipo]; atuais[tipo] = path;
      if (velho && velho !== path) sb.storage.from('lumi-perfil').remove([velho]).catch(() => {});
      return { path, video };
    },
    async remover(tipo) {
      if (!sb || !eu) throw new Error('Entre na sua conta.');
      await rpc('lumi_salvar_midia', { p_tipo: tipo, p_path: null });
      const velho = atuais[tipo]; atuais[tipo] = null;
      if (velho) sb.storage.from('lumi-perfil').remove([velho]).catch(() => {});
    }
  };

  // ---------- conexão
  function perfilLocal() {
    let p = {}; try { p = JSON.parse(localStorage.getItem('lumi.perfil.v1') || '{}'); } catch (e) {}
    const nome = String(p.nome || ($('mTag') && $('mTag').textContent) || 'Jogador').trim().slice(0, 24) || 'Jogador';
    return { nome, user: String(p.user || '').replace(/^@/, '').toLowerCase() };
  }
  // chamado pelo Perfil ao salvar: o servidor garante que o @usuário é único
  window.LUMI_PERFIL = async usuario => { if (!sb) return null; return await rpc('lumi_perfil', { p_usuario: usuario }); };
  let ultimoSync = '';
  window.LUMI_SINCRONIZAR = (recado, visual) => {
    if (!sb || !eu) return; const k = JSON.stringify([recado || '', visual || []]); if (k === ultimoSync) return; ultimoSync = k;
    rpc('lumi_salvar_perfil', { p_recado: recado || '', p_visual: visual || [] }).catch(e => { ultimoSync = ''; console.warn('[perfil]', e.message); });
  };
  window.LUMI_SALVAR_PERFIL = async (nome, user) => {
    if (!sb) return null;
    const r = await rpc('lumi_entrar', { p_nome: nome, p_usuario: user });
    return r.usuario;
  };
  // ---------- login (e-mail + senha): uma conta por pessoa, a mesma em qualquer aparelho
  const LG_CSS = `.lg{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:20px;background:radial-gradient(ellipse at 50% 20%,#4b2b86,#120c1d 70%);font-family:Rubik,system-ui,sans-serif;color:#f3eefa}
  .lg[hidden]{display:none}.lg-card{width:min(92vw,360px);background:#1f1830ee;border:1px solid #ffffff26;border-radius:20px;padding:20px;box-shadow:0 20px 60px #0009}
  .lg h1{font:400 34px "Russo One",Rubik,sans-serif;margin:0 0 4px;text-align:center}.lg p{margin:0 0 14px;text-align:center;color:#c9bde0;font-size:14px}
  .lg-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:12px}.lg-tabs button{min-height:42px;border-radius:12px;border:1.5px solid #ffffff2e;background:transparent;color:inherit;font:600 15px Rubik,sans-serif;cursor:pointer}
  .lg-tabs button[aria-pressed=true]{background:#a98bff;border-color:#a98bff;color:#140d1f}
  .lg label{display:grid;gap:4px;margin:0 0 10px;font-size:13px;color:#c9bde0}.lg input{font:16px Rubik,sans-serif;padding:11px 12px;border-radius:12px;border:1.5px solid #ffffff2e;background:#120c1d;color:#fff}
  .lg .lg-ok{width:100%;min-height:48px;border:0;border-radius:14px;background:#a98bff;color:#140d1f;font:700 16px Rubik,sans-serif;cursor:pointer;margin-top:4px}.lg .lg-ok:disabled{opacity:.6}
  .lg .lg-vis{width:100%;min-height:44px;margin-top:8px;border:1.5px solid #ffffff3a;border-radius:14px;background:transparent;color:#e9e1f7;font:600 15px Rubik,sans-serif;cursor:pointer}
  .lg-err{color:#ff8a8f;min-height:1.2em;font-size:14px;margin:8px 0 0;text-align:center}.lg [data-cad][hidden]{display:none}`;
  function telaLogin() {
    let t = $('lgTela'); if (t) return t;
    const st = document.createElement('style'); st.textContent = LG_CSS; document.head.append(st);
    t = document.createElement('div'); t.id = 'lgTela'; t.className = 'lg'; t.hidden = true; t.setAttribute('role', 'dialog'); t.setAttribute('aria-modal', 'true'); t.setAttribute('aria-label', 'Entrar no Lumi');
    t.innerHTML = `<form class="lg-card" id="lgForm" novalidate><h1>Lumi</h1><p>Uma conta só, a mesma em qualquer celular.</p>
      <div class="lg-tabs"><button type="button" id="lgTabE" aria-pressed="true">Entrar</button><button type="button" id="lgTabC" aria-pressed="false">Criar conta</button></div>
      <label data-cad hidden>Nome no jogo<input id="lgNome" maxlength="24" autocomplete="nickname"></label>
      <label data-cad hidden>@usuário (único)<input id="lgUser" maxlength="24" autocapitalize="none" autocomplete="username" placeholder="ex.: konai"></label>
      <label>E-mail<input id="lgEmail" type="email" autocomplete="email" inputmode="email" autocapitalize="none" required></label>
      <label>Senha<input id="lgSenha" type="password" minlength="6" autocomplete="current-password" required></label>
      <button class="lg-ok" id="lgOk">Entrar</button><button type="button" class="lg-vis" id="lgVis">Entrar como visitante</button><button type="button" class="lg-vis" id="lgNovo">← Entrar sem senha (código secreto)</button><p class="lg-err" id="lgErr" role="alert"></p></form>`;
    document.body.append(t);
    let cad = false;
    const modo = c => { cad = c; $('lgTabE').setAttribute('aria-pressed', !c); $('lgTabC').setAttribute('aria-pressed', c); for (const el of t.querySelectorAll('[data-cad]')) el.hidden = !c; $('lgOk').textContent = c ? 'Criar conta' : 'Entrar'; $('lgSenha').autocomplete = c ? 'new-password' : 'current-password'; $('lgErr').textContent = ''; };
    // visitante: joga e edita sem conta (nada vai para o servidor); volta a pedir login quando tocar em "Entrar na conta"
    $('lgVis').onclick = () => { try { localStorage.setItem('lumi-visitante', '1'); } catch (e) {} t.hidden = true; modoVisitante(); };
    $('lgNovo').onclick = () => { t.hidden = true; abrirEntrada(); };
    $('lgTabE').onclick = () => modo(false); $('lgTabC').onclick = () => modo(true);
    $('lgForm').onsubmit = async e => {
      e.preventDefault(); const ok = $('lgOk'), err = $('lgErr'); err.textContent = '';
      const email = $('lgEmail').value.trim(), senha = $('lgSenha').value;
      if (!email || senha.length < 6) { err.textContent = 'Informe e-mail e senha (mínimo 6 caracteres).'; return; }
      ok.disabled = true;
      try {
        if (cad) {
          const nome = $('lgNome').value.trim(), user = $('lgUser').value.trim().replace(/^@/, '').toLowerCase();
          if (!nome) throw new Error('Escolha um nome no jogo.');
          if (!/^[a-z0-9_.]{3,24}$/.test(user)) throw new Error('O @usuário precisa ter de 3 a 24 letras, números, _ ou ponto.');
          const livre = await rpc('lumi_usuario_livre', { p_usuario: user });
          if (!livre) throw new Error(`O @${user} já é de outro jogador.`);
          const r = await sb.auth.signUp({ email, password: senha });
          if (r.error) throw new Error(/registered/i.test(r.error.message) ? 'Esse e-mail já tem conta. Toque em Entrar.' : r.error.message);
          if (!r.data.session) throw new Error('Conta criada, mas o servidor pede confirmação por e-mail. Confirme e depois toque em Entrar.');
          novo = { nome, user };
        } else {
          const r = await sb.auth.signInWithPassword({ email, password: senha });
          if (r.error) throw new Error(/invalid/i.test(r.error.message) ? 'E-mail ou senha errados.' : r.error.message);
        }
        t.hidden = true; try { localStorage.removeItem('lumi-visitante'); } catch (e) {} if ($('drEntrar')) $('drEntrar').hidden = true; await conectar();
      } catch (x) { err.textContent = x.message; } finally { ok.disabled = false; }
    };
    return t;
  }
  let novo = null;
  // tela de entrada nova (sem senha, entrada.js); o formulário de e-mail fica para as contas antigas
  function abrirEntrada() {
    if (!window.LumiEntrada) { telaLogin().hidden = false; return; }
    LumiEntrada.abrir({
      sb, url: SUPA_URL, chave: SUPA_KEY,
      aoEntrar: async () => { try { localStorage.removeItem('lumi-visitante'); } catch (e) {} if ($('drEntrar')) $('drEntrar').hidden = true; await conectar(); },
      aoEmail: () => { telaLogin().hidden = false; },
      aoVisitante: () => { try { localStorage.setItem('lumi-visitante', '1'); } catch (e) {} telaLogin(); modoVisitante(); },
    });
  }
  // conta antiga (e-mail) sem código: botão no menu para cadastrar o celular e ganhar o código
  async function botaoCodigo() {
    try {
      const info = await rpc('lumi_acesso_info'); let b = $('drCodigo');
      if (info && info.tem) { if (b) b.hidden = true; return; }
      if (!b && $('drSair')) { b = document.createElement('button'); b.id = 'drCodigo'; b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 14a4 4 0 1 1 3.9-5H21v3h-2v3h-3v-3h-5.1A4 4 0 0 1 7 14z"/></svg>Criar código de acesso'; $('drSair').before(b); }
      if (!b) return; b.hidden = false;
      b.onclick = async () => { document.body.classList.remove('menu-open'); const { data } = await sb.auth.getSession(); if (data.session && window.LumiEntrada) LumiEntrada.abrirVincular(data.session.access_token, { sb, url: SUPA_URL, chave: SUPA_KEY, aoVincular: botaoCodigo }); };
    } catch (e) {}
  }
  // pedido do proprietário (14/12/2026): por enquanto a tela de entrada não abre sozinha; o jogo começa como visitante
  // e a entrada fica no menu (Entrar). Para voltar a abrir sozinha, troque para true.
  const ENTRADA_AUTOMATICA = false;
  function modoVisitante() {
    $('drAut').hidden = true; if ($('drSair')) $('drSair').hidden = true;
    if ($('drEntrar')) { $('drEntrar').hidden = false; $('drEntrar').onclick = () => { try { localStorage.removeItem('lumi-visitante'); } catch (e) {} document.body.classList.remove('menu-open'); abrirEntrada(); }; }
  }

  async function conectar() {
    let d = await rpc('lumi_eu');
    if (!d) {
      const { data: { user } } = await sb.auth.getUser();
      const nome = (novo && novo.nome) || String(user && user.email || 'Jogador').split('@')[0].slice(0, 24);
      try { await rpc('lumi_entrar', { p_nome: nome, p_usuario: novo && novo.user }); }
      catch (e) { await rpc('lumi_entrar', { p_nome: nome }); setTimeout(() => alert(e.message + ' Escolha outro no Perfil.'), 600); }
      novo = null; d = await rpc('lumi_eu');
    }
    eu = { user_id: d.user_id, usuario: d.usuario }; atuais.banner = d.banner || null; atuais.foto = d.foto || null;
    window.dispatchEvent(new CustomEvent('lumi:perfil', { detail: { nome: d.nome, usuario: d.usuario || '', recado: d.recado || '', banner: d.banner, banner_video: d.banner_video, foto: d.foto, colecao: d.colecao || [] } }));
    const p = await rpc('lumi_painel');
    $('drAut').hidden = false;
    $('drAutCargo').textContent = p.eu.nome_cargo;
    try { mostrarProgresso(await rpc('lumi_minha_autoridade')); } catch (e) {}
    window.LUMI_EU = { id: d.user_id, cargo: p.eu };
    window.dispatchEvent(new Event('lumi:conectado'));
    try { const s = await rpc('lumi_uc_saldo'); if (window.LumiSaldo) LumiSaldo.definir(s.uc); } catch (e) {}
    if ($('drSair')) $('drSair').hidden = false;
    botaoCodigo();
    await atualizar();
    clearInterval(poll); poll = setInterval(atualizar, 20000);
  }

  async function iniciar() {
    if (!window.supabase) { $('drAut').hidden = true; return; }
    sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, storageKey: 'lumi-auth' } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && eu) atualizar(); });
    if ($('drSair')) $('drSair').onclick = async () => { await sb.auth.signOut(); location.reload(); };
    try {
      const { data: { session } } = await sb.auth.getSession();
      if (session && session.user && session.user.is_anonymous) await sb.auth.signOut();
      let vis = false; try { vis = localStorage.getItem('lumi-visitante') === '1'; } catch (e) {}
      if (!session || session.user.is_anonymous) { if (vis || !ENTRADA_AUTOMATICA) { telaLogin(); modoVisitante(); } else abrirEntrada(); return; }
      await conectar();
    } catch (e) { console.warn('[lumi] offline:', e.message); $('drAut').hidden = true; }
  }
  (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : setTimeout(iniciar, 0));
})();
