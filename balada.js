// Balada coletiva (dance_party_v1) — por planeta. O dono do jogo (ou o DJ que ele escolheu) liga e desliga no servidor;
// todo mundo no planeta dança no MESMO relógio do servidor (quem entra depois pega a dança no ponto certo).
// Arte: pacote guardiao_azul_danca_v6_refinado (16 quadros, atlas sem perda em vestuario_v4/danca/).
// Corpo sem peças -> quadros base; conjunto Guardião completo -> quadros do conjunto; peças avulsas -> montagem por quadro
// (base -> máscaras -> peças, como o plano do pacote), feita uma vez por combinação. Enquanto carrega, fica a pose vestida parada.
// Com "reduzir movimento" ligado, não dança. Ao parar, volta à pose anterior.
(() => {
  const $ = id => document.getElementById(id);
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const RAIZ = 'vestuario_v4/danca/';
  let D = null, dadosP = null;            // módulo de dados (manifesto + mapa do atlas)
  let est = null, offset = 0, planeta = null, poll = 0, raf = 0, quadroAtual = -1;
  let svgAtual = null, chave = null, quadros = null, preparando = null;
  const atlas = {};

  function dados() { return dadosP || (dadosP = Promise.all([import('./' + RAIZ + 'danca_dados.mjs'), import('./' + RAIZ + 'integracao.mjs'), import('./' + RAIZ + 'dance_v6_referencia.mjs')]).then(([a, b, c]) => (D = { ...a, ...b, ...c }))); }
  function img(nome) { return atlas[nome] || (atlas[nome] = new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('atlas ' + nome)); i.src = RAIZ + nome + '.png'; })); }

  // camada SVG recortada do atlas (sem svg aninhado: herdaria o CSS de tamanho)
  let clip = 0;
  function camada(f) {
    const a = D.mapa[f]; if (!a) return '';
    const [nome, sx, sy, w, h, dx, dy] = a, [W, H] = D.atlasTam[nome], id = 'bl' + (++clip);
    return `<clipPath id="${id}"><rect x="${dx}" y="${dy}" width="${w}" height="${h}"/></clipPath><image href="${RAIZ}${nome}.png" x="${dx - sx}" y="${dy - sy}" width="${W}" height="${H}" clip-path="url(#${id})"/>`;
  }
  const sombra = '<ellipse cx="536" cy="1384" rx="230" ry="18" fill="var(--floor)" opacity=".55"/>';
  const svg = miolo => `<svg viewBox="0 0 1128 1394" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Seu personagem dançando">${sombra}${miolo}</svg>`;

  // peças avulsas: monta os 16 quadros uma vez (mesma ordem do plano do pacote) e guarda como imagens
  async function montar(ids) {
    const m = D.manifesto, ESC = 0.5, out = [];
    for (let q = 0; q < 16; q++) {
      const p = D.planFrame(m, { equippedIds: ids, frame: q }); if (!p) return null;
      const c = document.createElement('canvas'); c.width = Math.round(1128 * ESC); c.height = Math.round(1394 * ESC);
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      const desenha = async f => { const a = D.mapa[f]; if (!a) throw new Error('sem ' + f); const i = await img(a[0]); x.drawImage(i, a[1], a[2], a[3], a[4], a[5] * ESC, a[6] * ESC, a[3] * ESC, a[4] * ESC); };
      await desenha(p.base); x.globalCompositeOperation = 'destination-out'; for (const f of p.masks) await desenha(f);
      x.globalCompositeOperation = 'source-over'; for (const f of p.layers) await desenha(f);
      out.push(await new Promise(ok => c.toBlob(b => ok(URL.createObjectURL(b)))));
    }
    return out;
  }
  // quadros por combinação de peças (o seu personagem e os outros jogadores da sala), guardados e reaproveitados
  const cache = new Map(); // chave -> { q: quadros | null | undefined, p: Promise }
  const chaveDe = ids => JSON.stringify([...ids].sort());
  function prepIds(ids) {
    const k = chaveDe(ids); let c = cache.get(k); if (c) return c.p;
    c = { q: undefined }; cache.set(k, c);
    c.p = (async () => {
      await dados(); const m = D.manifesto;
      const plano0 = D.planFrame(m, { equippedIds: ids, frame: 0 }); if (!plano0) return null; // peça sem variante de dança: parado
      let q;
      if (!plano0.masks.length && !plano0.layers.length) { // corpo base ou conjunto completo: um quadro inteiro do atlas
        const fs = Array.from({ length: 16 }, (_, i) => D.planFrame(m, { equippedIds: ids, frame: i }).base);
        await Promise.all([...new Set(fs.map(f => D.mapa[f][0]))].map(img)); // só troca depois de carregar tudo
        q = fs.map(f => ({ svg: camada(f) }));
      } else {
        const urls = await montar(ids); if (!urls) return null;
        q = urls.map(u => ({ svg: `<image href="${u}" x="0" y="0" width="1128" height="1394"/>` })); q.blobs = urls;
      }
      return q;
    })().catch(e => { console.warn('[balada]', e.message); return null; }).then(q => { c.q = q; return q; });
    // limite de combinações guardadas (não solta a do seu personagem)
    if (cache.size > 12) for (const [k0, c0] of cache) { if (k0 === chave || k0 === k) continue; if (c0.q && c0.q.blobs) c0.q.blobs.forEach(u => URL.revokeObjectURL(u)); cache.delete(k0); break; }
    return c.p;
  }
  function soltar() { quadros = null; chave = null; }

  // prepara os quadros do visual salvo; null = não dança (fica parado vestido)
  async function preparar() {
    const ids = window.__arm && __arm.danca ? __arm.danca() : null;
    if (ids === null) return null;
    const k = chaveDe(ids); if (k === chave && quadros) return quadros;
    const q = await prepIds(ids); if (!q) return null;
    chave = k; quadros = q; return q;
  }
  // quadro atual da dança para outra combinação de peças (outros jogadores); null enquanto prepara ou sem dança
  function quadroDe(ids) {
    if (!est || !est.ativa || RM.matches || !Array.isArray(ids)) return null;
    const c = cache.get(chaveDe(ids)); if (!c) { prepIds(ids); return null; } if (!c.q) return null;
    const idx = D.frameIndex(Date.now() + offset, est.inicio_ms, est.ritmo, 16);
    return { idx, svg: svg(c.q[idx].svg) };
  }

  function heroi() { const h = $('mHero'); return h && !$('pg-mundo').hidden ? h : null; }
  function desenhar() {
    raf = 0;
    if (!est || !est.ativa || !quadros || RM.matches || (planeta === NOTURNA && est.sou_dj && (est.dj_palco || !est.local))) return parar();
    const agora = Date.now() + offset, idx = D.frameIndex(agora, est.inicio_ms, est.ritmo, 16);
    if (idx !== quadroAtual) { quadroAtual = idx; svgAtual = svg(quadros[idx].svg); const h = heroi(); if (h) h.innerHTML = svgAtual; }
    raf = requestAnimationFrame(desenhar);
  }
  function parar() {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (svgAtual !== null) { svgAtual = null; quadroAtual = -1; const h = heroi(); if (h && window.__arm) h.innerHTML = __arm.heroi(); } // volta à pose anterior
  }
  const NOTURNA = 'balada'; // na Balada Noturna o DJ fica atrás da mesa: não entra na dança coletiva
  async function aplicar() {
    if (!est || !est.ativa || RM.matches || (planeta === NOTURNA && est.sou_dj && (est.dj_palco || !est.local))) { parar(); return; }
    if (!preparando) preparando = preparar().catch(e => { console.warn('[balada]', e.message); return null; }).finally(() => { preparando = null; });
    const q = await preparando; if (!q) { parar(); return; }
    if (!raf) raf = requestAnimationFrame(desenhar);
  }

  // estado do servidor (planeta atual)
  async function atualizar() {
    if (localEst) return; // mesa no modo visitante: a festa local não é sobrescrita
    const B = window.LUMI_BALADA, M = window.MUNDO;
    if (!B || !B.pronto() || !M || $('pg-mundo').hidden) { est = null; parar(); ui(); return; }
    planeta = M.planeta; const p = planeta;
    try {
      const C = window.LumiCenarioBalada, dj = p === NOTURNA && est && (est.sou_dj || est.dono) && C; // DJ e dono mandam presença
      const t0 = Date.now(), r = dj ? await B.presenca(p, C.presencaDJ().palco, C.presencaDJ().visual) : await B.estado(p), t1 = Date.now();
      if (p !== (window.MUNDO && MUNDO.planeta)) return; // trocou de planeta no meio
      if (p === NOTURNA && (r.sou_dj || r.dono) && !(est && (est.sou_dj || est.dono))) return receber(p, r, r.agora_ms - (t0 + t1) / 2, true); // virou DJ: já manda presença
      receber(p, r, r.agora_ms - (t0 + t1) / 2);
    } catch (e) { est = null; ui(); aplicar(); }
  }
  let revisao = -1, revPlaneta = null;
  let localEst = null; // modo visitante da mesa (só na tela de quem está sem conta)
  function receber(p, r, off, deNovo) {
    if (localEst) return;
    if (revPlaneta === p && typeof r.revisao === 'number' && r.revisao < revisao && est && est.dj === r.dj) return;
    revPlaneta = p; revisao = typeof r.revisao === 'number' ? r.revisao : -1;
    offset = off; est = r; ultimoDj = p === NOTURNA && (r.sou_dj || r.dono);
    dispatchEvent(new CustomEvent('lumi-balada-estado', { detail: { planeta: p, est: r, offset } }));
    ui(); aplicar(); if (deNovo) atualizar();
  }
  let ultimoDj = false;
  // DJ saiu da Balada Noturna: pausa a música e encerra a dança (continua sendo o DJ reservado)
  function saiuDaNoturna() { if (ultimoDj && window.LUMI_BALADA && LUMI_BALADA.pronto()) LUMI_BALADA.sair(NOTURNA).catch(() => {}); ultimoDj = false; }
  function agendar() { clearInterval(poll); poll = setInterval(() => { if (!document.hidden) atualizar(); }, 5000); atualizar(); }

  // ---- controles: só aparecem para o dono ou o DJ; o aviso "Balada" aparece para todos quando está ligada
  const RIT = { suave: 'Suave', livre: 'Livre', eletronica: 'Eletrônica' };
  function montarUI() {
    if ($('balBtn')) return;
    const st = document.createElement('style');
    st.textContent = `.bal-btn{position:fixed;right:calc(68px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));z-index:39;height:48px;min-width:48px;padding:0 14px;border-radius:24px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font:700 14px/1 inherit;cursor:pointer;display:flex;align-items:center;gap:6px}
.bal-btn[aria-pressed=true]{background:linear-gradient(90deg,#7b2ff7,#f107a3);color:#fff;border-color:transparent}.bal-btn[hidden]{display:none}
.bal-tag{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom));z-index:38;padding:6px 14px;border-radius:99px;background:linear-gradient(90deg,#7b2ff7cc,#f107a3cc);color:#fff;font:700 13px/1.2 inherit;pointer-events:none}.bal-tag[hidden]{display:none}
.bal-dlg{border:1px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);width:min(92vw,360px);padding:18px}.bal-dlg::backdrop{background:#0a061299}
.bal-dlg h2{margin:0 0 10px;font-size:20px}.bal-rit{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0}.bal-rit button,.bal-dlg .bal-acao{min-height:44px;border-radius:12px;border:1.5px solid var(--line);background:var(--panel);color:var(--ink);font:600 14px/1 inherit;cursor:pointer}
.bal-rit button[aria-pressed=true]{border-color:var(--acc);background:var(--accbg)}.bal-dj{display:flex;gap:6px;margin-top:10px}.bal-dj input{flex:1;min-width:0;border:1px solid var(--line);border-radius:10px;padding:0 10px;background:var(--panel);color:var(--ink)}
.bal-msg{margin:8px 0 0;font-size:13px;color:var(--mute)}`;
    document.head.append(st);
    const b = document.createElement('button'); b.className = 'bal-btn'; b.id = 'balBtn'; b.hidden = true; b.type = 'button';
    b.setAttribute('aria-label', 'Controlar a balada'); b.innerHTML = '🎧 <span>Balada</span>';
    const t = document.createElement('div'); t.className = 'bal-tag'; t.id = 'balTag'; t.hidden = true; t.setAttribute('role', 'status');
    const d = document.createElement('dialog'); d.className = 'bal-dlg'; d.id = 'balDlg';
    d.innerHTML = `<form method="dialog"><h2>Balada do planeta</h2><p class="bal-msg" id="balSit"></p>
<div class="bal-rit" role="group" aria-label="Ritmo">${Object.entries(RIT).map(([k, v]) => `<button type="button" data-rit="${k}">${v}</button>`).join('')}</div>
<button type="button" class="bal-acao" id="balParar" style="width:100%">Parar a balada</button>
<div id="balDono" hidden><div class="bal-dj"><input id="balDjIn" placeholder="@usuário do DJ (vazio = sem DJ)" aria-label="DJ do planeta"><button type="button" class="bal-acao" id="balDjOk" style="padding:0 12px">Definir DJ</button></div></div>
<p class="bal-msg" id="balErro" role="alert"></p><div style="display:flex;justify-content:flex-end;margin-top:10px"><button class="bal-acao" style="padding:0 16px">Fechar</button></div></form>`;
    document.body.append(b, t, d);
    b.onclick = () => { $('balErro').textContent = ''; uiDlg(); d.showModal(); };
    const acao = async f => { $('balErro').textContent = ''; try { const t0 = Date.now(), r = await f(); receber(planeta, r, r.agora_ms - (t0 + Date.now()) / 2); uiDlg(); } catch (e) { $('balErro').textContent = e.message; } };
    d.querySelector('.bal-rit').onclick = e => { const k = e.target.closest('[data-rit]'); if (k) acao(() => LUMI_BALADA.ligar(planeta, k.dataset.rit)); };
    $('balParar').onclick = () => acao(() => LUMI_BALADA.desligar(planeta));
    $('balDjOk').onclick = () => acao(() => LUMI_BALADA.dj(planeta, $('balDjIn').value));
  }
  function uiDlg() {
    if (!est) return;
    $('balSit').textContent = est.ativa ? `Ligada · ritmo ${RIT[est.ritmo] || est.ritmo}${est.dj ? ' · DJ @' + est.dj : ''}` : `Desligada${est.dj ? ' · DJ @' + est.dj : ''}. Escolha um ritmo para começar.`;
    for (const x of document.querySelectorAll('[data-rit]')) x.setAttribute('aria-pressed', String(!!est.ativa && est.ritmo === x.dataset.rit));
    $('balParar').disabled = !est.ativa; $('balDono').hidden = !est.dono;
  }
  function ui() {
    montarUI();
    const no = !$('pg-mundo').hidden && est && planeta !== NOTURNA;
    $('balBtn').hidden = !(no && est.pode); $('balBtn').setAttribute('aria-pressed', String(!!(no && est.ativa)));
    $('balTag').hidden = !(no && est.ativa); if (no && est.ativa) $('balTag').textContent = `🎶 Balada · ${RIT[est.ritmo] || ''}${est.dj ? ' · DJ @' + est.dj : ''}`;
    if ($('balDlg').open) uiDlg();
  }

  // o mundo redesenha o personagem às vezes: enquanto dança, ele mostra o quadro atual
  function ligarHeroi() {
    if (!window.__arm || __arm.__balada) return false;
    const orig = __arm.heroi; __arm.heroi = function () { return svgAtual || orig.apply(this, arguments); }; __arm.__balada = true; return true;
  }
  function iniciar() {
    if (!ligarHeroi()) { setTimeout(iniciar, 300); return; }
    montarUI(); agendar();
    addEventListener('lumi:conectado', atualizar);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
    RM.addEventListener?.('change', aplicar);
    // troca de planeta / de tela: reconsulta logo
    let ultimo = null; setInterval(() => { const p = window.MUNDO && MUNDO.planeta, vis = !$('pg-mundo').hidden; const k = vis + ':' + p; if (k !== ultimo) { ultimo = k; if (!vis || p !== NOTURNA) saiuDaNoturna(); if (!vis) { est = null; parar(); ui(); dispatchEvent(new CustomEvent('lumi-balada-estado', { detail: { planeta: null } })); } else { est = null; revPlaneta = null; parar(); atualizar(); } } }, 700);
    // mudou o visual salvo: refaz os quadros na próxima vez
    addEventListener('storage', e => { if (e.key === 'armario-aparencia-salva') { soltar(); aplicar(); } });
  }
  addEventListener('pagehide', saiuDaNoturna);
  function local(e) { localEst = e; if (e) { if (window.MUNDO) planeta = MUNDO.planeta; est = e; ui(); aplicar(); } else { est = null; parar(); atualizar(); } }
  window.LUMI_DANCA = { quadroDe, local, _estado: () => ({ est, dancando: !!svgAtual, quadro: quadroAtual, chave }), refazer: () => { soltar(); aplicar(); } };
  (document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : setTimeout(iniciar, 0));
})();
