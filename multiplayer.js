// Multiplayer v1 — ver os outros jogadores no mesmo planeta.
// Presença: canal privado do Supabase Realtime "lumi:planeta:<id>" (só quem está logado entra; regra no banco).
// No canal vai só posição (relativa à tela), palco do DJ e a versão do visual. Nome, @usuário e roupa vêm do servidor
// (lumi_publicos), nunca do que o outro jogador manda no canal. Quem sai, fecha ou cai some sozinho.
// A roupa de cada um é a "aparência salva" (Salvar roupa) gravada na conta (lumi_visual_v4_salvar).
// Durante a dança coletiva, cada jogador da sala dança com a roupa dele no mesmo relógio do servidor (balada.js).
(() => {
  const $ = id => document.getElementById(id);
  const MAX = 30; // jogadores desenhados por tela (desempenho no celular)
  let canal = null, canalPlaneta = null, eu = null, entrando = false, raf = 0, versaoVisual = 0;
  const remotos = new Map(); // id -> { el, hero, tag, sh, meta, de, para, t0, dur, alt, x, y, figKey, quadro }
  const perfis = new Map();  // id -> { nome, usuario, visual, em_ms }
  const pedindo = new Set();

  const tela = () => { const b = $('pg-mundo').getBoundingClientRect(); return [Math.max(1, b.width), Math.max(1, b.height)]; };
  function minhaPos() { const M = window.MUNDO; if (!M) return null; const [wx, my] = M.pos, [W, H] = tela(); return { x: wx / W, y: my / H }; }
  function meuPalco() { const C = window.LumiCenarioBalada, d = window.LUMI_DANCA && LUMI_DANCA._estado().est; return !!(C && d && d.sou_dj && C.presencaDJ().palco && window.MUNDO && MUNDO.planeta === 'balada'); }
  function visualAtual() {
    const ids = window.__arm && __arm.danca ? __arm.danca() : null; let pose = 'neutra';
    try { pose = (JSON.parse(localStorage.getItem('armario-aparencia-salva') || '{}').basePose) || 'neutra'; } catch (e) {}
    return { itens: ids || [], pose };
  }

  // ---------- meu estado no canal
  let ultimoEnvio = '';
  function enviar(extra) {
    if (!canal || canal.state !== 'joined') return;
    const p = minhaPos(); if (!p) return;
    const meta = { x: +p.x.toFixed(4), y: +p.y.toFixed(4), palco: meuPalco(), v: versaoVisual, ...extra };
    const k = JSON.stringify(meta); if (k === ultimoEnvio && !extra) return; ultimoEnvio = k;
    canal.track(meta).catch(() => {});
  }
  addEventListener('lumi-mover', e => { const [W, H] = tela(); const d = e.detail; enviar({ x: +(d.x / W).toFixed(4), y: +(d.y / H).toFixed(4), dur: Math.round(d.dur), alt: Math.round(d.alt / H * 1000) / 1000, pulo: Date.now() }); });
  async function salvarVisual() {
    if (!window.LUMI_VISUAL || !window.LUMI_SB || !LUMI_SB()) return;
    try { const r = await LUMI_VISUAL.salvar(visualAtual()); versaoVisual = r.em_ms || Date.now(); if (eu) perfis.delete(eu); enviar(); } catch (e) { console.warn('[multiplayer] visual', e.message); }
  }

  // ---------- entrar / sair do canal do planeta
  async function entrar(planeta) {
    const sb = window.LUMI_SB && LUMI_SB(); if (!sb || entrando) return;
    entrando = true;
    try {
      await sair();
      const { data } = await sb.auth.getSession(); const s = data && data.session; if (!s) return;
      eu = s.user.id;
      if (sb.realtime && sb.realtime.setAuth) await sb.realtime.setAuth(s.access_token);
      const c = sb.channel('lumi:planeta:' + planeta, { config: { private: true, presence: { key: eu } } });
      c.on('presence', { event: 'sync' }, () => sincronizar(c));
      canal = c; canalPlaneta = planeta;
      c.subscribe(st => { if (st === 'SUBSCRIBED' && canal === c) { ultimoEnvio = ''; enviar(); } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && canal === c) console.warn('[multiplayer] canal', st); });
    } catch (e) { console.warn('[multiplayer]', e.message); }
    finally { entrando = false; }
  }
  async function sair() {
    const c = canal; canal = null; canalPlaneta = null;
    for (const r of remotos.values()) r.el.remove(); remotos.clear(); contador(1);
    if (c) { try { await c.untrack(); } catch (e) {} try { await window.LUMI_SB()?.removeChannel(c); } catch (e) {} }
  }

  // ---------- quem está na sala
  function sincronizar(c) {
    if (c !== canal) return;
    const st = c.presenceState(), vistos = new Set();
    let n = 0;
    for (const [id, metas] of Object.entries(st)) {
      n++; if (id === eu) continue;
      const meta = metas[metas.length - 1]; if (!meta || typeof meta.x !== 'number') continue;
      vistos.add(id); atualizarRemoto(id, meta);
    }
    for (const [id, r] of remotos) if (!vistos.has(id)) { r.el.remove(); remotos.delete(id); }
    contador(Math.max(1, n));
    buscarPerfis();
    if (remotos.size && !raf) raf = requestAnimationFrame(loop);
  }
  function contador(n) { const e = $('mOn'); if (e) e.textContent = String(n); }
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  function atualizarRemoto(id, meta) {
    let r = remotos.get(id);
    if (!r) {
      if (remotos.size >= MAX) return;
      const el = document.createElement('div'); el.className = 'mstage mremoto'; el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<div class="mshadow"></div><div class="mhero"></div><div class="mtag on"></div>';
      const [sh, hero, tag] = el.children; sh.style.opacity = .75; sh.style.transform = 'translateX(-50%) scale(1)'; hero.style.opacity = 1;
      const st = $('mStage'); st.parentNode.insertBefore(el, st); // eu fico na frente
      r = { el, hero, tag, sh, meta: null, x: lim(meta.x, -50, 50), y: lim(meta.y, 0, .5), de: null, para: null, figKey: '', quadro: -1 };
      remotos.set(id, r); tagNome(id);
    }
    const antes = r.meta; r.meta = meta;
    const px = lim(meta.x, -50, 50), py = lim(meta.y, 0, .5);
    if (!antes || antes.x !== meta.x || antes.y !== meta.y) {
      // pulo em arco até o destino, começando de onde ele está na minha tela (sem depender do relógio dele)
      r.de = { x: r.x, y: r.y }; r.para = { x: px, y: py }; r.t0 = performance.now();
      r.dur = lim(meta.dur || 500, 150, 1500); r.alt = lim(meta.alt || .06, 0, .2);
    }
    r.el.style.visibility = meta.palco ? 'hidden' : ''; // DJ atrás da mesa: aparece só no palco
    if (antes && antes.v !== meta.v) perfis.delete(id);
    r.figKey = '';
  }
  async function buscarPerfis() {
    const falta = [...remotos.keys()].filter(id => !perfis.has(id) && !pedindo.has(id)); if (!falta.length || !window.LUMI_VISUAL) return;
    falta.forEach(id => pedindo.add(id));
    try { const lista = await LUMI_VISUAL.publicos(falta); for (const p of lista || []) perfis.set(p.id, p); for (const id of falta) if (!perfis.has(id)) perfis.set(id, { nome: 'Jogador' }); }
    catch (e) { console.warn('[multiplayer] perfis', e.message); }
    finally { falta.forEach(id => pedindo.delete(id)); for (const id of falta) { tagNome(id); const r = remotos.get(id); if (r) r.figKey = ''; } }
  }
  function tagNome(id) { const r = remotos.get(id), p = perfis.get(id); if (r) r.tag.textContent = p ? (p.nome || (p.usuario ? '@' + p.usuario : 'Jogador')) : '…'; } // texto, nunca HTML

  // ---------- desenho (posição a cada quadro; figura só quando muda)
  function loop(ms) {
    raf = 0; if (!remotos.size || $('pg-mundo').hidden || document.hidden) return;
    const M = window.MUNDO; if (!M) return;
    const [W, H] = tela(), cam = M.pos[2];
    for (const [id, r] of remotos) {
      let hop = 0;
      if (r.para) {
        const k = Math.min(1, (ms - r.t0) / r.dur);
        r.x = r.de.x + (r.para.x - r.de.x) * k; r.y = r.de.y + (r.para.y - r.de.y) * k; hop = 4 * k * (1 - k) * r.alt * H;
        if (k >= 1) r.para = null;
      }
      r.el.style.translate = `${(r.x * W - cam).toFixed(1)}px ${(r.y * H).toFixed(1)}px`;
      r.hero.style.transform = hop ? `translateY(${(-hop).toFixed(1)}px)` : '';
      figura(id, r);
    }
    raf = requestAnimationFrame(loop);
  }
  function figura(id, r) {
    const p = perfis.get(id); if (!p || !window.__arm) return;
    const ids = p.visual && Array.isArray(p.visual.itens) ? p.visual.itens : [];
    const q = window.LUMI_DANCA && LUMI_DANCA.quadroDe ? LUMI_DANCA.quadroDe(ids) : null;
    if (q) { if (r.figKey !== 'danca' || r.quadro !== q.idx) { r.hero.innerHTML = q.svg; r.figKey = 'danca'; r.quadro = q.idx; } return; }
    const k = 'parado:' + JSON.stringify(p.visual || null);
    if (r.figKey === k) return;
    r.figKey = k; r.quadro = -1;
    r.hero.innerHTML = __arm.figuraV4 ? __arm.figuraV4(p.visual, p.nome) : __arm.figura([], p.nome);
  }

  // ---------- liga/desliga com login, planeta e aba
  let ultimo = '';
  setInterval(() => {
    const sb = window.LUMI_SB && LUMI_SB(), M = window.MUNDO, p = M && M.planeta;
    const k = (sb ? 'on' : 'off') + ':' + p;
    if (k !== ultimo) { ultimo = k; if (sb && p) entrar(p); else sair(); return; }
    if (canal) { enviar(); if (remotos.size && !raf) raf = requestAnimationFrame(loop); }
  }, 1000);
  addEventListener('lumi:conectado', () => { ultimo = ''; salvarVisual(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && remotos.size && !raf) raf = requestAnimationFrame(loop); });
  addEventListener('resize', () => { ultimoEnvio = ''; });
  window.LUMI_MP = { salvarVisual, _estado: () => ({ planeta: canalPlaneta, conectado: !!(canal && canal.state === 'joined'), eu, remotos: [...remotos].map(([id, r]) => ({ id, nome: r.tag.textContent, x: +r.x.toFixed(3), y: +r.y.toFixed(3), visivel: r.el.style.visibility !== 'hidden', fig: r.figKey.slice(0, 12), quadro: r.quadro })) }) };
})();
