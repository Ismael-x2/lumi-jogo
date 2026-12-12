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
    $('gmCompra').hidden = !me.dono;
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
    window.LUMI_NIVEIS = niv; window.LUMI_AUT = { titulo: a.autoridade.titulo, nivelId: a.nivel, proximo: px, pontos: a.pontos };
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
    $('gmHist').innerHTML = a.historico.length ? a.historico.map(h => `<li>${esc(h.detalhe)}${h.pontos ? ` <b>+${h.pontos}</b>` : ''}<small>${esc(BRTD.format(new Date(h.quando)))}</small></li>`).join('') : '<li><small>Nada ainda.</small></li>';
  }
  function icone(n, px) {
    if (!n) return '';
    return n.gema ? `<img src="assets/gemas/128/${esc(n.gema)}" alt="${esc(n.nome)}" width="${px}" height="${px}">` : `<span class="gm-txt" style="background:${esc(n.cor || '#ccc')}">${esc(n.nome.slice(0, 2).toUpperCase())}</span>`;
  }
  $('gmCOk').onclick = async () => {
    const b = $('gmCOk'); b.disabled = true; $('gmCRes').textContent = ''; $('pzErro').textContent = '';
    try {
      const v = parseFloat(String($('gmCValor').value).replace(',', '.'));
      const r = await rpc('lumi_creditar_compra', { p_usuario: $('gmCUser').value, p_valor_reais: v, p_referencia: $('gmCRef').value });
      $('gmCRes').textContent = `@${r.usuario}: +${r.pontos_ganhos} pontos — nível ${r.autoridade.titulo}.`;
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
      <button class="lg-ok" id="lgOk">Entrar</button><button type="button" class="lg-vis" id="lgVis">Entrar como visitante</button><p class="lg-err" id="lgErr" role="alert"></p></form>`;
    document.body.append(t);
    let cad = false;
    const modo = c => { cad = c; $('lgTabE').setAttribute('aria-pressed', !c); $('lgTabC').setAttribute('aria-pressed', c); for (const el of t.querySelectorAll('[data-cad]')) el.hidden = !c; $('lgOk').textContent = c ? 'Criar conta' : 'Entrar'; $('lgSenha').autocomplete = c ? 'new-password' : 'current-password'; $('lgErr').textContent = ''; };
    // visitante: joga e edita sem conta (nada vai para o servidor); volta a pedir login quando tocar em "Entrar na conta"
    $('lgVis').onclick = () => { try { localStorage.setItem('lumi-visitante', '1'); } catch (e) {} t.hidden = true; modoVisitante(); };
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
  function modoVisitante() {
    $('drAut').hidden = true; if ($('drSair')) $('drSair').hidden = true;
    if ($('drEntrar')) { $('drEntrar').hidden = false; $('drEntrar').onclick = () => { try { localStorage.removeItem('lumi-visitante'); } catch (e) {} document.body.classList.remove('menu-open'); telaLogin().hidden = false; }; }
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
    eu = { user_id: d.user_id, usuario: d.usuario };
    window.dispatchEvent(new CustomEvent('lumi:perfil', { detail: { nome: d.nome, usuario: d.usuario || '', recado: d.recado || '' } }));
    const p = await rpc('lumi_painel');
    $('drAut').hidden = false;
    $('drAutCargo').textContent = p.eu.nome_cargo;
    try { mostrarProgresso(await rpc('lumi_minha_autoridade')); } catch (e) {}
    window.LUMI_EU = { id: d.user_id, cargo: p.eu };
    window.dispatchEvent(new Event('lumi:conectado'));
    if ($('drSair')) $('drSair').hidden = false;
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
      if (!session || session.user.is_anonymous) { if (vis) { telaLogin(); modoVisitante(); } else telaLogin().hidden = false; return; }
      await conectar();
    } catch (e) { console.warn('[lumi] offline:', e.message); $('drAut').hidden = true; }
  }
  (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : setTimeout(iniciar, 0));
})();
