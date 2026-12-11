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
    $('pzCargo').textContent = `${me.nome_cargo} — pena máxima: ${me.pena_max_min ? me.pena_max_min + ' min' : 'sem limite'}`;
    const alvos = (painel.jogadores || []).filter(j => j.nivel < me.nivel);
    $('pzAlvo').innerHTML = alvos.length ? alvos.map(j => `<option value="${esc(j.id)}" ${j.preso ? 'disabled' : ''}>${esc(j.nome)} (${esc(j.cargo)})${j.preso ? ' — preso' : ''}</option>`).join('') : '<option value="">Nenhum jogador abaixo do seu cargo</option>';
    $('pzMin').max = me.pena_max_min || 100000;
    $('pzPrender').disabled = !me.pode_prender || !alvos.length;
    const ps = painel.prisoes || [];
    $('pzLista').innerHTML = ps.length ? ps.map(p => `<li><div><strong>${esc(p.preso)}</strong> até ${esc(BRTD.format(new Date(p.fim)))}<small>${esc(p.motivo)} · por ${esc(p.autoridade || '—')}</small></div><button class="mbtn" data-soltar="${esc(p.id)}">Soltar</button></li>`).join('') : '<li><small>Ninguém preso agora.</small></li>';
    const podeCargo = me.nivel >= 3;
    $('pzCargos').hidden = !podeCargo;
    if (podeCargo) {
      $('pzCAlvo').innerHTML = alvos.map(j => `<option value="${esc(j.id)}">${esc(j.nome)} (${esc(j.cargo)})</option>`).join('');
      $('pzCNovo').innerHTML = (painel.cargos || []).filter(c => c.nivel < me.nivel).map(c => `<option value="${esc(c.id)}">${esc(c.nome)}${c.pena_max_min ? ' — até ' + c.pena_max_min + ' min' : ''}</option>`).join('');
    }
    if (!dlg.open) dlg.showModal();
  }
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
  async function iniciar() {
    if (!window.supabase) { $('drAut').hidden = true; return; }
    sb = window.supabase.createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: true, storageKey: 'lumi-auth' } });
    try {
      let { data: { session } } = await sb.auth.getSession();
      if (!session) {
        const r = await sb.auth.signInAnonymously();
        if (r.error) throw new Error('Login anônimo desativado no Supabase.');
      }
      const loc = perfilLocal();
      try { eu = await rpc('lumi_entrar', { p_nome: loc.nome, p_usuario: loc.user }); }
      catch (e) { eu = await rpc('lumi_entrar', { p_nome: loc.nome }); setTimeout(() => alert(e.message + ' Escolha outro no Perfil.'), 800); }
      if (eu.usuario) window.dispatchEvent(new CustomEvent('lumi:usuario', { detail: eu.usuario }));
      const p = await rpc('lumi_painel');
      $('drAut').hidden = p.eu.nivel < 1;
      $('drAutCargo').textContent = p.eu.nome_cargo;
      window.LUMI_EU = { id: eu.user_id, cargo: p.eu };
      window.dispatchEvent(new Event('lumi:conectado'));
      await atualizar();
      poll = setInterval(atualizar, 20000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
    } catch (e) { console.warn('[prisão] offline:', e.message); $('drAut').hidden = true; }
  }
  (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : setTimeout(iniciar, 0));
})();
