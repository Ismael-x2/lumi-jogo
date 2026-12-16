'use strict';
// Planetas — nascimento (feixe de luz que desce e larga o personagem no chão) e teletransporte entre planetas.
// O personagem é o visual salvo no Armário (armario-aparencia-salva); sem visual salvo, nasce o personagem base.
// Cenários desenhados em SVG são provisórios, até chegarem as artes oficiais de cada planeta.
(function () {
  const $ = id => document.getElementById(id);
  const PLANETAS = [
    { id: 'lumi', nome: 'Lumi', sub: 'Planeta natal', ceu: ['#12062e', '#3d1782', '#b77cff'], chao: ['#4a2490', '#170833'], pc: '#b48cff', poeira: '#dccbff', lua: '#ffd6f4', deco: 'cristais' },
    { id: 'glacius', nome: 'Glacius', sub: 'Planeta de gelo', ceu: ['#041a2e', '#145a86', '#b9ecff'], chao: ['#e8f8ff', '#7fb3d4'], pc: '#8fe6ff', poeira: '#ffffff', lua: '#ffffff', deco: 'gelo' },
    { id: 'ignea', nome: 'Ígnea', sub: 'Planeta vulcânico', ceu: ['#140303', '#5c1206', '#ff7a2e'], chao: ['#3d1408', '#110402'], pc: '#ff8a3d', poeira: '#ffb787', lua: '#ffcf6a', deco: 'vulcoes' },
    { id: 'verdalia', nome: 'Verdália', sub: 'Floresta alienígena', ceu: ['#021a15', '#0b5040', '#78ffc6'], chao: ['#1f6e40', '#0a2b19'], pc: '#6dffb8', poeira: '#c2ffdf', lua: '#e9ffd2', deco: 'cogumelos' },
    { id: 'balada', nome: 'Balada Noturna', sub: 'Balada com DJ', ceu: ['#0d0420', '#3a0d5c', '#f05ad8'], chao: ['#2a0f45', '#0c0418'], pc: '#ff6ae6', poeira: '#ffc6f5', lua: '#ffd6f4', deco: 'balada' },
    { id: 'prisao', nome: 'Prisão', sub: 'Planeta prisão', ceu: ['#07090d', '#1c232c', '#5d4a3a'], chao: ['#3a3f46', '#15181c'], pc: '#ffb347', poeira: '#c9c2b6', lua: '#d9dde3', deco: 'prisao' },
    { id: 'abismo', nome: 'Abismo', sub: 'Mundo sombrio', ceu: ['#000000', '#0a0720', '#2b2163'], chao: ['#16132a', '#040309'], pc: '#4df0ff', poeira: '#a6f6ff', lua: '#9e8cff', deco: 'pilares' }
  ];
  const KEY = 'jogo-planeta';
  // props fixos no mundo: prop_cama_bimbo_amor_001 (3 estados alinhados; 'dois' entra quando houver multiplayer)
  const CAMA = { id: 'prop_cama_bimbo_amor_001', wx: 1.1, vazia: 'assets/cama_bimbo_amor/cama_bimbo_amor_base_001_800.webp', um: 'assets/cama_bimbo_amor/cama_bimbo_amor_1_ocupante_001_800.webp', dois: 'assets/cama_bimbo_amor/cama_bimbo_amor_2_ocupantes_001_800.webp' };
  // a cama aparece em todos os planetas, menos na Prisão
  // prop_caca_niquel_cinza_001: caça-níquel em todos os planetas, menos na Prisão (lado oposto da cama)
  // 3 máquinas lado a lado: 1 e 3 podem dar jackpot (alternando a vez no servidor); a 2 nunca dá jackpot
  const CACA_NIQUEL = { id: 'prop_caca_niquel_cinza_001', maquinas: [{ n: 1, wx: -1.0, jackpot: true }, { n: 2, wx: -1.55, jackpot: false }, { n: 3, wx: -2.1, jackpot: true }] };
  const cns = {};
  // prop_bau_tesouro_001: baú do tesouro em todos os planetas, menos na Prisão (depois da cama)
  const BAU = { id: 'prop_bau_tesouro_001', wx: 1.85 };
  let bau = null;
  // prop_fonte_desejos_001: Fonte dos Desejos em todos os planetas, menos na Prisão (depois do baú); ciclo por jogador e planeta
  const FONTE = { id: 'prop_fonte_desejos_001', wx: 2.6 };
  let fonte = null;
  // prop_morro_neve_001: Morro de Neve em todos os planetas, menos na Prisão (depois das 3 máquinas)
  const MORRO = { id: 'prop_morro_neve_001', wx: -2.75 };
  let morro = null;
  // boneco de teste para as bolas de neve (depois do Morro de Neve)
  const BONECO = { wx: -3.4 };
  // prop_boneco_neve_001: Boneco de Neve personalizável, só no planeta de inverno (LumiBonecoNeve.PLANETAS)
  const BONECO_NEVE = { id: 'prop_boneco_neve_001', wx: 3.35 };
  let bonecoNeve = null;
  let boneco = null;
  const PROPS = Object.fromEntries(PLANETAS.filter(p => p.id !== 'prisao').map(p => [p.id, [CAMA]]));
  const GY = 0.16; // altura do chão a partir de baixo (fração da tela)
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const T = ms => (RM.matches ? 1 : ms);
  let atual = null, busy = false, nasceu = false, W = 0, H = 0;
  try { atual = PLANETAS.find(p => p.id === localStorage.getItem(KEY)) || null; } catch (e) {}
  if (!atual) atual = PLANETAS[0];

  // ---------- cenário (desenhado em pixels da tela para o chão ficar sempre na mesma altura dos pés)
  function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  function deco(p, gy, s, r, ox) {
    let g = '';
    const j = (r() - .5) * .12 * W, at = (fx) => ox + j + fx * W;
    if (p.deco === 'cristais') {
      for (const [fx, h, w] of [[.08, 170, 46], [.15, 110, 34], [.83, 200, 52], [.92, 120, 36], [.3, 70, 24], [.7, 80, 26]]) {
        const x = at(fx), hh = h * s, ww = w * s;
        g += `<polygon points="${x - ww / 2},${gy} ${x - ww / 4},${gy - hh * .7} ${x},${gy - hh} ${x + ww / 4},${gy - hh * .7} ${x + ww / 2},${gy}" fill="url(#mCr)" opacity=".9"/>`;
        g += `<polygon points="${x},${gy - hh} ${x + ww / 4},${gy - hh * .7} ${x + ww / 2},${gy} ${x},${gy}" fill="#fff" opacity=".18"/>`;
      }
    } else if (p.deco === 'gelo') {
      for (const [fx, h] of [[.06, 160], [.13, 90], [.88, 190], [.95, 110], [.27, 60], [.74, 70]]) {
        const x = at(fx), hh = h * s, ww = hh * .32;
        g += `<polygon points="${x - ww},${gy} ${x},${gy - hh} ${x + ww},${gy}" fill="#dff6ff" stroke="#9fd6f2" stroke-width="${2 * s}"/>`;
        g += `<polygon points="${x},${gy - hh} ${x + ww},${gy} ${x + ww * .2},${gy}" fill="#8fc7e6" opacity=".7"/>`;
      }
    } else if (p.deco === 'vulcoes') {
      for (const [fx, h, w] of [[.12, 230, 300], [.86, 280, 360]]) {
        const x = at(fx), hh = h * s, ww = w * s;
        g += `<path d="M${x - ww / 2} ${gy} L${x - ww * .1} ${gy - hh} L${x + ww * .1} ${gy - hh} L${x + ww / 2} ${gy} Z" fill="#2a0c05"/>`;
        g += `<path d="M${x - ww * .1} ${gy - hh} Q${x} ${gy - hh * .55} ${x - ww * .04} ${gy - hh * .2}" stroke="#ff6a1a" stroke-width="${6 * s}" fill="none" opacity=".9"/>`;
        g += `<ellipse cx="${x}" cy="${gy - hh}" rx="${ww * .1}" ry="${8 * s}" fill="#ff9a3d"/>`;
        g += `<ellipse cx="${x}" cy="${gy - hh - 40 * s}" rx="${70 * s}" ry="${40 * s}" fill="#3a1a14" opacity=".55" filter="url(#mBl)"/>`;
      }
      for (let i = 0; i < 7; i++) { const x = ox + r() * W, y = gy + (10 + r() * 50) * s; g += `<path d="M${x} ${y} l${30 * s} ${8 * s} l${25 * s} ${-6 * s}" stroke="#ff6a1a" stroke-width="${3 * s}" fill="none" opacity=".75"/>`; }
    } else if (p.deco === 'cogumelos') {
      for (const [fx, h, c] of [[.07, 210, '#ff5fa2'], [.17, 120, '#7dfcd0'], [.84, 240, '#b680ff'], [.93, 130, '#ff5fa2'], [.29, 70, '#ffd36e'], [.72, 80, '#7dfcd0']]) {
        const x = at(fx), hh = h * s, rr = hh * .38;
        g += `<rect x="${x - rr * .14}" y="${gy - hh}" width="${rr * .28}" height="${hh}" rx="${rr * .1}" fill="#e9f7e4"/>`;
        g += `<path d="M${x - rr} ${gy - hh + rr * .2} Q${x} ${gy - hh - rr * 1.1} ${x + rr} ${gy - hh + rr * .2} Z" fill="${c}"/>`;
        g += `<circle cx="${x - rr * .35}" cy="${gy - hh - rr * .25}" r="${rr * .12}" fill="#fff" opacity=".8"/><circle cx="${x + rr * .3}" cy="${gy - hh - rr * .1}" r="${rr * .09}" fill="#fff" opacity=".8"/>`;
      }
    } else if (p.deco === 'prisao') {
      // muralha com grades e arame farpado ao longo de toda a faixa
      const mh = 120 * s, top = gy - mh;
      g += `<rect x="${ox}" y="${top}" width="${W}" height="${mh}" fill="#2a2f36"/>`;
      for (let x = ox + 6 * s; x < ox + W; x += 16 * s) g += `<rect x="${x}" y="${top}" width="${4 * s}" height="${mh}" fill="#545b64"/>`;
      g += `<rect x="${ox}" y="${top}" width="${W}" height="${7 * s}" fill="#6b737d"/><rect x="${ox}" y="${top + mh * .55}" width="${W}" height="${5 * s}" fill="#4a5058"/>`;
      let z = `M${ox} ${top - 10 * s}`; for (let x = ox; x <= ox + W; x += 12 * s) z += ` L${x + 6 * s} ${top - 18 * s} L${x + 12 * s} ${top - 10 * s}`;
      g += `<path d="${z}" fill="none" stroke="#8a919a" stroke-width="${2 * s}"/>`;
      // bloco de celas com janelas gradeadas
      const bx = at(.42), bw = 260 * s, bh = 190 * s;
      g += `<rect x="${bx - bw / 2}" y="${gy - bh}" width="${bw}" height="${bh}" fill="#30353c" stroke="#1d2126" stroke-width="${3 * s}"/>`;
      for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) {
        const wx = bx - bw / 2 + 22 * s + i * 60 * s, wy = gy - bh + 28 * s + k * 70 * s;
        g += `<rect x="${wx}" y="${wy}" width="${36 * s}" height="${40 * s}" fill="${r() < .35 ? '#ffcf7a' : '#11151a'}" opacity=".95"/>`;
        for (let b = 1; b < 4; b++) g += `<rect x="${wx + b * 9 * s - 1.5 * s}" y="${wy}" width="${3 * s}" height="${40 * s}" fill="#7d858f"/>`;
      }
      g += `<text x="${bx}" y="${gy - bh - 10 * s}" text-anchor="middle" font-size="${22 * s}" font-weight="800" fill="#ffb347" font-family="system-ui,sans-serif" letter-spacing="${3 * s}">BLOCO ${Math.abs(Math.round(ox / Math.max(1, W))) % 9 + 1}</text>`;
      // torres de vigia com holofote
      for (const fx of [.1, .86]) {
        const x = at(fx), th = 300 * s, cw = 70 * s;
        g += `<rect x="${x - 10 * s}" y="${gy - th}" width="${20 * s}" height="${th}" fill="#23282e"/>`;
        g += `<path d="M${x - 30 * s} ${gy} L${x - 8 * s} ${gy - th} M${x + 30 * s} ${gy} L${x + 8 * s} ${gy - th}" stroke="#23282e" stroke-width="${6 * s}"/>`;
        g += `<rect x="${x - cw / 2}" y="${gy - th - 50 * s}" width="${cw}" height="${50 * s}" fill="#353b42" stroke="#1a1d21" stroke-width="${3 * s}"/>`;
        g += `<rect x="${x - cw / 2 - 8 * s}" y="${gy - th - 62 * s}" width="${cw + 16 * s}" height="${14 * s}" fill="#1f2328"/>`;
        g += `<rect x="${x - cw / 2 + 8 * s}" y="${gy - th - 40 * s}" width="${cw - 16 * s}" height="${18 * s}" fill="#ffcf7a" opacity=".85"/>`;
        const dir = fx < .5 ? 1 : -1;
        g += `<path d="M${x} ${gy - th - 30 * s} L${x + dir * 420 * s} ${gy} L${x + dir * 250 * s} ${gy} Z" fill="#ffe2a8" opacity=".14" filter="url(#mBl)"/>`;
        g += `<circle cx="${x}" cy="${gy - th - 30 * s}" r="${7 * s}" fill="#fff4d6" filter="url(#mGl)"/>`;
      }
    } else if (p.deco === 'pilares') {
      for (const [fx, h] of [[.08, 260], [.16, 150], [.85, 300], [.94, 170]]) {
        const x = at(fx), hh = h * s, ww = 34 * s;
        g += `<rect x="${x - ww / 2}" y="${gy - hh}" width="${ww}" height="${hh}" fill="#100d22" stroke="#2c2560" stroke-width="${2 * s}"/>`;
        g += `<rect x="${x - ww / 2 + 6 * s}" y="${gy - hh * .85}" width="${4 * s}" height="${hh * .6}" fill="#4df0ff" opacity=".8" filter="url(#mGl)"/>`;
      }
    }
    return g;
  }
  function cenario(p) {
    const box = $('pg-mundo').getBoundingClientRect(); W = Math.max(1, box.width); H = Math.max(1, box.height);
    const s = Math.min(W, H) / 700, gy = H * (1 - GY), r = rnd(p.id.length * 7919 + 13);
    MUNDO_S = { p, s, gy, tiles: '', stiles: '' };
    const R = W * 2.2, lx = W * .78, ly = H * .2, lr = Math.min(W, H) * .12;
    // desempenho: o céu fica em 4 camadas SVG; só estrelas e cenário se movem com a câmera (translate na GPU),
    // sem repintar o céu inteiro (com filtros de desfoque) a cada quadro
    camadasCeu();
    for (const id of ['mSky', 'mStarsSvg', 'mFrenteSvg', 'mDecoSvg']) { $(id).setAttribute('viewBox', `0 0 ${W} ${H}`); $(id).setAttribute('preserveAspectRatio', 'none'); }
    $('mSky').innerHTML = `<defs>
      <linearGradient id="mCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ceu[0]}"/><stop offset=".62" stop-color="${p.ceu[1]}"/><stop offset="1" stop-color="${p.ceu[2]}"/></linearGradient>
    </defs><rect width="${W}" height="${H}" fill="url(#mCeu)"/>`;
    $('mStarsSvg').innerHTML = '<g id="mStars"></g>';
    $('mFrenteSvg').innerHTML = `<defs>
      <linearGradient id="mChao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.chao[0]}"/><stop offset="1" stop-color="${p.chao[1]}"/></linearGradient>
      <radialGradient id="mLua" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${p.lua}"/><stop offset="1" stop-color="${p.ceu[1]}"/></radialGradient>
    </defs>
    <circle cx="${lx}" cy="${ly}" r="${lr}" fill="url(#mLua)" opacity=".95"/>
    <ellipse cx="${lx}" cy="${ly}" rx="${lr * 1.8}" ry="${lr * .35}" fill="none" stroke="${p.lua}" stroke-width="${3 * s}" opacity=".55" transform="rotate(-18 ${lx} ${ly})"/>
    <ellipse cx="${W / 2}" cy="${gy - H * .015 + R}" rx="${R * 1.3}" ry="${R}" fill="url(#mChao)"/>
    <ellipse cx="${W / 2}" cy="${gy - H * .015 + R}" rx="${R * 1.3}" ry="${R}" fill="none" stroke="${p.pc}" stroke-width="${2 * s}" opacity=".5"/>`;
    $('mDecoSvg').innerHTML = `<defs>
      <linearGradient id="mCr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3dcff"/><stop offset="1" stop-color="${p.pc}"/></linearGradient>
      <filter id="mBl"><feGaussianBlur stdDeviation="${8 * s}"/></filter><filter id="mGl"><feGaussianBlur stdDeviation="${3 * s}"/></filter>
    </defs><g id="mDeco"></g>`;
    const pg = $('pg-mundo').style; pg.setProperty('--pc', p.pc); pg.setProperty('--dc', p.poeira); pg.setProperty('--gy', GY * 100 + '%');
    $('mName').textContent = p.nome; $('mSub').textContent = p.sub; salaTopico(p);
    desenharMundo();
  }
  // ---------- câmera e mundo quase infinito
  let MUNDO_S = null, CAM = 0, WX = 0, MY = 0;
  const LIM = 40000, PAR = .2;
  function estrelas(t) {
    const r = rnd((t + 5000) * 7919 + 17), gy = MUNDO_S.gy, s = MUNDO_S.s; let g = '';
    for (let i = 0; i < 70; i++) { const x = t * W + r() * W, y = r() * gy * .85, rr = (r() * 1.4 + .3) * Math.max(1, s * .8); g += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(2)}" fill="#fff" opacity="${(.3 + r() * .7).toFixed(2)}"/>`; }
    return g;
  }
  // desempenho: objetos do mundo andam com translate (GPU), sem recalcular o layout a cada quadro da câmera
  const TRANSLATE = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('translate', '1px 0');
  function posX(el, x) { if (TRANSLATE) { if (el.style.left !== '0px') el.style.left = '0px'; el.style.translate = x.toFixed(1) + 'px 0'; } else el.style.left = x + 'px'; }
  function camadasCeu() {
    if ($('mDecoSvg')) return;
    let ant = $('mSky');
    for (const id of ['mStarsSvg', 'mFrenteSvg', 'mDecoSvg']) {
      const v = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); v.id = id; v.setAttribute('class', 'msky'); v.setAttribute('aria-hidden', 'true');
      v.style.cssText = 'overflow:visible;pointer-events:none' + (id === 'mFrenteSvg' ? '' : ';will-change:translate'); ant.after(v); ant = v;
    }
  }
  function desenharMundo() {
    if (!MUNDO_S) return;
    const { p, s, gy } = MUNDO_S;
    const t0 = Math.floor(CAM / W) - 1, t1 = t0 + 3, key = t0 + ':' + p.id;
    if (MUNDO_S.tiles !== key) { MUNDO_S.tiles = key; let g = ''; for (let t = t0; t <= t1; t++) g += deco(p, gy, s, rnd((t + 5000) * 104729 + p.id.length), t * W); $('mDeco').innerHTML = g; }
    const cs = CAM * PAR, u0 = Math.floor(cs / W) - 1, sk = u0 + ':' + p.id;
    if (MUNDO_S.stiles !== sk) { MUNDO_S.stiles = sk; let g = ''; for (let t = u0; t <= u0 + 3; t++) g += estrelas(t); $('mStars').innerHTML = g; }
    if (TRANSLATE) { $('mDecoSvg').style.translate = (-CAM).toFixed(1) + 'px 0'; $('mStarsSvg').style.translate = (-cs).toFixed(1) + 'px 0'; }
    else { $('mDeco').setAttribute('transform', `translate(${-CAM},0)`); $('mStars').setAttribute('transform', `translate(${-cs},0)`); }
    // desempenho: as variáveis da câmera vão só no personagem e na poeira (no #pg-mundo inteiro recalculava o estilo de tudo a cada quadro)
    for (const id of ['mStage', 'mDust']) { const st = $(id).style; if (TRANSLATE) st.translate = (WX - CAM).toFixed(1) + 'px ' + MY.toFixed(1) + 'px'; else { st.setProperty('--mx', (WX - CAM) + 'px'); st.setProperty('--my', MY + 'px'); } }
    // portal, feixe e marca no chão acompanham o personagem quando a tela é arrastada
    if (TRANSLATE) for (const id of ['mPortal', 'mBeam', 'mLand']) { const e = $(id); if (e) e.style.translate = (WX - CAM).toFixed(1) + 'px 0'; }
    const cama = (PROPS[atual.id] || [])[0], el = $('mCama');
    el.hidden = !cama; if (cama) posX(el, W / 2 + cama.wx * W - CAM);
    const temCN = atual.id !== 'prisao';
    if (window.LumiFlocos) LumiFlocos.planeta(atual.id); // neve caindo no planeta de neve
    if (window.LumiCenarioGlacius) LumiCenarioGlacius.planeta(atual.id); // cenário animado do planeta de inverno
    if (window.LumiCenarioVerdalia) LumiCenarioVerdalia.planeta(atual.id); // cenário animado da floresta (Verdália)
    if (window.LumiCenarioBalada) LumiCenarioBalada.planeta(atual.id); // Balada Noturna: palco, mesa de DJ, efeitos e som sincronizado
    const ebo = $('mBoneco');
    if (ebo) { if (temCN && !boneco && window.LumiNeve && LumiNeve.boneco) boneco = LumiNeve.boneco(ebo); if (boneco) boneco.garantir(); ebo.hidden = !temCN || !boneco; if (temCN) posX(ebo, W / 2 + BONECO.wx * W - CAM); }
    const emo = $('mMorro');
    if (emo) { if (temCN && !morro && window.LumiNeve) morro = LumiNeve.criar(emo); emo.hidden = !temCN || !morro; if (temCN) posX(emo, W / 2 + MORRO.wx * W - CAM); }
    const ebn = $('mBonecoNeve');
    if (ebn) { if (!bonecoNeve && window.LumiBonecoNeve) bonecoNeve = LumiBonecoNeve.criar(ebn); const tem = !!bonecoNeve && bonecoNeve.planeta(atual.id); ebn.hidden = !tem; if (tem) posX(ebn, W / 2 + BONECO_NEVE.wx * W - CAM); }
    const efo = $('mFonte');
    if (efo) { if (temCN && !fonte && window.LumiFonte) fonte = LumiFonte.criar(efo, { planeta: atual.id }); if (fonte && temCN) fonte.trocarPlaneta(atual.id); efo.hidden = !temCN || !fonte; if (temCN) posX(efo, W / 2 + FONTE.wx * W - CAM); }
    const ebau = $('mBau');
    if (ebau) { if (temCN && !bau && window.LumiBau) bau = LumiBau.criar(ebau); ebau.hidden = !temCN || !bau; if (temCN) posX(ebau, W / 2 + BAU.wx * W - CAM); }
    for (const m of CACA_NIQUEL.maquinas) {
      const ecn = $('mCN' + m.n); if (!ecn) continue;
      if (temCN && !cns[m.n] && window.LumiCacaNiquel) cns[m.n] = LumiCacaNiquel.criar(ecn, { maquina: m.n, jackpot: m.jackpot });
      ecn.hidden = !temCN || !cns[m.n]; if (temCN) posX(ecn, W / 2 + m.wx * W - CAM);
    }
  }
  function irCamera(alvo, ms) {
    return new Promise(res => {
      const c0 = CAM, d = alvo - c0, dur = T(ms), ini = performance.now(); if (Math.abs(d) < 1) { CAM = alvo; desenharMundo(); res(); return; }
      let t0 = null; const f = t => { if (ultimoMov > ini) { res(); return; } // você arrastou: a câmera para de se mover sozinha
        if (t0 === null) t0 = t; const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        CAM = c0 + d * e; desenharMundo(); if (k < 1) requestAnimationFrame(f); else res(); };
      requestAnimationFrame(f);
    });
  }

  // ---------- personagem com o visual salvo
  function heroi() {
    $('mHero').innerHTML = window.__arm ? window.__arm.heroi() : '';
    if (window.LUMI_AURA) LUMI_AURA.aplicar($('mHero'), LUMI_AURA.minha()); // aura fixa do título
  }

  // ---------- efeitos
  function particulas(desce) {
    const b = $('mBeam'); b.classList.toggle('down', desce);
    if (!b.children.length) for (let i = 0; i < 28; i++) { const e = document.createElement('i'); b.append(e); }
    for (const e of b.children) { e.style.left = (30 + Math.random() * 40) + '%'; e.style.setProperty('--d', (1.1 + Math.random() * 1.2).toFixed(2) + 's'); e.style.setProperty('--w', (-Math.random() * 2).toFixed(2) + 's'); }
  }
  const anim = (el, k, o) => (el.getAnimations().forEach(x => x.cancel()), el).animate(k, { fill: 'forwards', easing: 'ease-in-out', ...o, duration: T(o.duration) }).finished;
  async function abrirFeixe(desce) {
    particulas(desce);
    await anim($('mPortal'), [{ opacity: 0, transform: 'translateX(-50%) scale(0)' }, { opacity: 1, transform: 'translateX(-50%) scale(1.15)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)' }], { duration: 650 });
    await anim($('mBeam'), [{ opacity: 0, transform: 'translateX(-50%) scaleY(0)' }, { opacity: .95, transform: 'translateX(-50%) scaleY(1)' }], { duration: 450, easing: 'ease-out' });
    anim($('mLand'), [{ opacity: 0, transform: 'translateX(-50%) scale(.2)' }, { opacity: .7, transform: 'translateX(-50%) scale(1)' }], { duration: 400 });
  }
  async function fecharFeixe() {
    anim($('mLand'), [{ opacity: .7, transform: 'translateX(-50%) scale(1)' }, { opacity: 0, transform: 'translateX(-50%) scale(1.3)' }], { duration: 500 });
    $('mBeam').style.transformOrigin = 'top';
    await anim($('mBeam'), [{ opacity: .95, transform: 'translateX(-50%) scaleY(1)' }, { opacity: 0, transform: 'translateX(-50%) scaleY(0)' }], { duration: 450, easing: 'ease-in' });
    await anim($('mPortal'), [{ opacity: 1, transform: 'translateX(-50%) scale(1)' }, { opacity: 0, transform: 'translateX(-50%) scale(0)' }], { duration: 400, easing: 'ease-in' });
  }
  function poeira() {
    if (RM.matches) return;
    const d = $('mDust'); d.innerHTML = '';
    const sz = $('mStage').getBoundingClientRect().width;
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('b'); d.append(b);
      const lado = i % 2 ? 1 : -1, dx = lado * (sz * (.2 + Math.random() * .45)), dy = -(8 + Math.random() * 34), r = .6 + Math.random();
      b.animate([{ opacity: .9, transform: `translate(-8px,-8px) scale(${r * .5})` }, { opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${r * 2.2})` }], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
    }
  }
  function alto() { return -($('pg-mundo').getBoundingClientRect().height * .66); }
  // nascimento: abdução ao contrário — o feixe desce e larga o personagem no chão
  async function nascer() {
    nascendo = true; try { // durante o nascimento a tela continua livre para arrastar
    setPos(CAM, 0);
    heroi();
    $('mTag').classList.remove('on');
    const h = $('mHero'), sh = $('mShadow');
    h.getAnimations().forEach(a => a.cancel()); sh.getAnimations().forEach(a => a.cancel());
    h.style.opacity = 0;
    // espera o cenário do planeta carregar antes do feixe descer (no máximo 3 s)
    await Promise.race([window.LumiCenarioGlacius && LumiCenarioGlacius.pronto ? LumiCenarioGlacius.pronto(atual.id) : null, new Promise(r => setTimeout(r, 3000))]);
    await abrirFeixe(true);
    const y = alto();
    anim(sh, [{ opacity: 0, transform: 'translateX(-50%) scale(.15)' }, { opacity: .75, transform: 'translateX(-50%) scale(1)' }], { duration: 1900, easing: 'cubic-bezier(.3,.1,.25,1)' });
    await anim(h, [
      { opacity: 0, transform: `translateY(${y}px)`, filter: 'brightness(3) saturate(.3) blur(2px)' },
      { opacity: .85, transform: `translateY(${y * .55}px)`, filter: 'brightness(2) saturate(.6) blur(.5px)', offset: .35 },
      { opacity: 1, transform: 'translateY(-6px)', filter: 'brightness(1.3) saturate(1) blur(0)', offset: .9 },
      { opacity: 1, transform: 'translateY(0)', filter: 'brightness(1) saturate(1) blur(0)' }
    ], { duration: 1900, easing: 'cubic-bezier(.3,.1,.25,1)' });
    poeira();
    $('mTag').classList.add('on');
    anim($('mFlash'), [{ opacity: 0 }, { opacity: .18 }, { opacity: 0 }], { duration: 260 });
    await fecharFeixe();
    $('mLive').textContent = `Você nasceu em ${atual.nome}.`;
    } finally { nascendo = false; }
  }
  // partida: o feixe puxa o personagem para cima
  async function partir() {
    const h = $('mHero'), sh = $('mShadow');
    $('mTag').classList.remove('on');
    await abrirFeixe(false);
    const y = alto();
    anim(sh, [{ opacity: .75, transform: 'translateX(-50%) scale(1)' }, { opacity: 0, transform: 'translateX(-50%) scale(.15)' }], { duration: 1500, easing: 'ease-in' });
    await anim(h, [
      { opacity: 1, transform: 'translateY(0)', filter: 'brightness(1)' },
      { opacity: 1, transform: 'translateY(-14px)', filter: 'brightness(1.6)', offset: .15 },
      { opacity: 0, transform: `translateY(${y}px)`, filter: 'brightness(3) saturate(.3) blur(2px)' }
    ], { duration: 1500, easing: 'cubic-bezier(.55,0,.75,.4)' });
    await fecharFeixe();
  }
  // salto entre planetas: estrelas esticando em direção ao centro
  function dobra(cor, ms, trocar) {
    return new Promise(res => {
      const c = $('mWarp'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
      c.width = W * dpr; c.height = H * dpr; x.scale(dpr, dpr);
      if (RM.matches) { trocar(); res(); return; }
      const N = 260, st = Array.from({ length: N }, () => ({ a: Math.random() * Math.PI * 2, d: Math.random() * .2, v: .4 + Math.random() * 1.2 }));
      let t0 = null, trocou = false;
      c.style.opacity = 1;
      const f = t => {
        if (t0 === null) t0 = t;
        const k = Math.min(1, (t - t0) / ms), acel = Math.sin(k * Math.PI);
        x.fillStyle = `rgba(4,2,12,${.35 + .4 * (1 - acel)})`; x.fillRect(0, 0, W, H);
        const cx = W / 2, cy = H * .42, R = Math.hypot(W, H) * .6;
        x.lineCap = 'round';
        for (const s of st) {
          s.d += s.v * .012 * (.3 + 3 * acel); if (s.d > 1) s.d = Math.random() * .05;
          const r1 = s.d * R, r0 = Math.max(0, r1 - R * .25 * acel * s.v);
          x.strokeStyle = Math.random() < .7 ? '#fff' : cor; x.globalAlpha = Math.min(1, s.d * 3); x.lineWidth = 1 + s.d * 2.5;
          x.beginPath(); x.moveTo(cx + Math.cos(s.a) * r0, cy + Math.sin(s.a) * r0); x.lineTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1); x.stroke();
        }
        x.globalAlpha = 1;
        if (k > .5 && !trocou) { trocou = true; trocar(); }
        if (k < 1) requestAnimationFrame(f);
        else { c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.then(() => { c.style.opacity = 0; c.getAnimations().forEach(a => a.cancel()); res(); }); }
      };
      requestAnimationFrame(f);
    });
  }
  async function teletransportar(dest) {
    const bloq = window.LUMI_BLOQUEIO && window.LUMI_BLOQUEIO(dest && dest.id);
    if (bloq) { salaMsg('Prisão', bloq, 'top'); return; }
    if (deitado) await levantar();
    if (busy || dest.id === atual.id) return;
    trava(true); fecharLista();
    try {
      await partir();
      await dobra(dest.pc, 1500, () => { atual = dest; try { localStorage.setItem(KEY, dest.id); } catch (e) {} cenario(dest); });
      await nascer();
    } finally { trava(false); }
  }
  async function renascer() { if (deitado) await levantar(); if (busy) return; trava(true); try { cenario(atual); await nascer(); } finally { trava(false); } }
  function trava(on) { busy = on; }

  // ---------- lista de planetas
  function icone(p) {
    return `<svg viewBox="0 0 80 80" aria-hidden="true"><defs><radialGradient id="ic${p.id}" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${p.pc}"/><stop offset="1" stop-color="${p.chao[1]}"/></radialGradient></defs>
      <circle cx="40" cy="40" r="24" fill="url(#ic${p.id})"/><ellipse cx="40" cy="40" rx="36" ry="9" fill="none" stroke="${p.pc}" stroke-width="2.5" opacity=".8" transform="rotate(-20 40 40)"/></svg>`;
  }
  function abrirLista() {
    $('mPList').innerHTML = PLANETAS.map(p => `<button class="mpl" data-p="${p.id}" aria-current="${p.id === atual.id}">${icone(p)}<strong>${p.nome}</strong><span>${p.id === atual.id ? 'Você está aqui' : p.sub}</span></button>`).join('');
    for (const b of $('mPList').children) b.onclick = () => { const d = PLANETAS.find(p => p.id === b.dataset.p); if (d.id === atual.id) { fecharLista(); return; } teletransportar(d); };
    $('mPick').classList.add('on'); ($('mPList').querySelector('[aria-current=false]') || $('mPickX')).focus({ preventScroll: true });
  }
  function fecharLista() { $('mPick').classList.remove('on'); }
  $('mPickX').onclick = fecharLista;
  // ---------- NEXUS (ui_nexus_portal_planetas_001): seletor no rodapé, aberto pelo nome do planeta; portal v2 e roda ficam de reserva
  const NX = { ignea: ['card_ignea', '#ff7848'], glacius: ['card_glaciar', '#65caff'], verdalia: ['card_verdantia', '#91e49d'], abismo: ['card_abissal', '#ce83ff'], lumi: ['card_lunar', '#9aaaff'], prisao: ['card_base', '#ffb347'], balada: ['card_base', '#ff6ae6'] };
  const TIPO = { lumi: 'Natal', glacius: 'Congelado', ignea: 'Vulcânico', verdalia: 'Natureza', prisao: 'Prisão', abismo: 'Sombrio', balada: 'Balada' };
  let nexus = null;
  function efeitoAvatar(on) {
    // o arco de teletransporte em volta do personagem foi retirado; a viagem usa só o feixe e o salto de estrelas
    $('mHero').querySelector('.nx-fx')?.remove();
  }
  function iniciarNexus() {
    if (nexus || typeof window.createNexus !== 'function') return !!nexus;
    nexus = window.createNexus({
      host: pg, trigger: $('mNomeBtn'), assetBase: 'nexus/assets/',
      planets: PLANETAS.map(p => ({ id: p.id, nome: p.nome, tipo: TIPO[p.id] || p.sub, cor: (NX[p.id] || [0, p.pc])[1], imagem: 'nexus/assets/' + (NX[p.id] || ['card_base'])[0] + '.png', bloqueado: false })),
      getCurrentId: () => atual.id,
      onTeleport: async id => { const bl = window.LUMI_BLOQUEIO && window.LUMI_BLOQUEIO(id); if (bl) throw new Error(bl); const d = PLANETAS.find(p => p.id === id); if (!d || busy) throw new Error('Destino inválido.'); await teletransportar(d); if (atual.id !== id) throw new Error('A viagem não foi concluída.'); return true; },
      onTravelState: (fase) => {
        const ui = pg.querySelector('.nexus');
        if (fase === 'departure') { efeitoAvatar(true); if (ui) { ui.style.transition = 'opacity .3s'; ui.style.opacity = '0'; ui.style.pointerEvents = 'none'; } }
        else { efeitoAvatar(false); if (ui) { ui.style.opacity = ''; ui.style.pointerEvents = ''; } }
      }
    });
    return true;
  }
  queueMicrotask(() => { if (!iniciarNexus()) $('mNomeBtn').onclick = () => { if (!busy) abrirPortal(); }; });

  // ---------- portal de planetas (ui_portal_planetas_001 v2) ligado aos planetas reais; a roda antiga fica como reserva
  const CARD = { ignea: 'assets/card_vulcao.png', glacius: 'assets/card_gelo.png', verdalia: 'assets/card_floresta.png', lumi: 'assets/card_cosmico.png' };
  function destinos() {
    return PLANETAS.map(p => ({ id: p.id, nome: p.nome, tipo: p.id === atual.id ? 'Você está aqui' : p.sub, destino_id: p.id, bloqueado: p.id === atual.id,
      imagem: CARD[p.id] || 'data:image/svg+xml,' + encodeURIComponent(miniatura(p).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" ')) }));
  }
  function fecharPortal() { const o = $('mPortalUI'); if (!o) return; o.classList.remove('on'); setTimeout(() => { if (!o.classList.contains('on')) o.hidden = true; }, RM.matches ? 0 : 300); $('mNomeBtn').focus({ preventScroll: true }); }
  function prepararPortal(w) {
    const P = w.PortalPlanetas; if (!P) return false;
    P.setDestinos(destinos()); P.selecionar(atual.id);
    P.onTeleport(async id => { const d = PLANETAS.find(p => p.id === id); if (!d || d.id === atual.id || busy) throw new Error('destino inválido'); fecharPortal(); await teletransportar(d); });
    return true;
  }
  function abrirPortal() {
    fecharLista(); let o = $('mPortalUI');
    if (!o) {
      o = document.createElement('div'); o.id = 'mPortalUI'; o.className = 'mportalui'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Portal interplanetário');
      o.innerHTML = '<iframe src="portal/index.html" title="Portal interplanetário"></iframe>'; pg.append(o);
      const f = o.firstChild;
      f.addEventListener('load', () => {
        const w = f.contentWindow; prepararPortal(w);
        w.addEventListener('portal:fechar', fecharPortal);
        w.addEventListener('keydown', e => { if (e.key === 'Escape') fecharPortal(); });
        o.classList.add('on'); f.focus();
      });
    } else { prepararPortal(o.firstChild.contentWindow); }
    o.hidden = false; requestAnimationFrame(() => { if (o.firstChild.contentWindow?.PortalPlanetas) o.classList.add('on'); });
  }

  // ---------- roda seletora de planetas (abre embaixo do personagem)
  function miniatura(p) {
    const r = rnd(p.id.length * 131 + 7), G = 118, id = 'mn' + p.id; let d = '', st = '';
    for (let i = 0; i < 22; i++) st += `<circle cx="${(r() * 120).toFixed(1)}" cy="${(r() * 95).toFixed(1)}" r="${(r() * .9 + .3).toFixed(2)}" fill="#fff" opacity="${(.4 + r() * .6).toFixed(2)}"/>`;
    const tri = (x, h, w, c) => `<polygon points="${x - w},${G} ${x},${G - h} ${x + w},${G}" fill="${c}"/>`;
    if (p.deco === 'cristais') d = tri(18, 34, 8, '#e9d3ff') + tri(30, 20, 6, '#c9a6ff') + tri(98, 40, 9, '#e9d3ff') + tri(108, 22, 6, '#b98cff');
    else if (p.deco === 'gelo') d = tri(16, 30, 9, '#e8f8ff') + tri(104, 38, 11, '#dff6ff') + tri(90, 18, 6, '#bfe6ff');
    else if (p.deco === 'vulcoes') d = `<path d="M2 ${G} L22 ${G - 40} L32 ${G - 40} L54 ${G}Z M70 ${G} L94 ${G - 50} L104 ${G - 50} L124 ${G}Z" fill="#2a0c05"/><path d="M24 ${G - 40} L30 ${G - 40} M96 ${G - 50} L102 ${G - 50}" stroke="#ff8a3d" stroke-width="4"/>`;
    else if (p.deco === 'cogumelos') d = [[18, 36, '#ff5fa2'], [100, 44, '#b680ff'], [86, 22, '#7dfcd0']].map(([x, h, c]) => `<rect x="${x - 2}" y="${G - h}" width="4" height="${h}" fill="#e9f7e4"/><path d="M${x - 12} ${G - h + 3} Q${x} ${G - h - 16} ${x + 12} ${G - h + 3}Z" fill="${c}"/>`).join('');
    else if (p.deco === 'pilares') d = [[16, 50], [30, 30], [100, 56]].map(([x, h]) => `<rect x="${x - 5}" y="${G - h}" width="10" height="${h}" fill="#100d22" stroke="#2c2560"/><rect x="${x - 3}" y="${G - h + 6}" width="2" height="${h * .6}" fill="#4df0ff"/>`).join('');
    else if (p.deco === 'prisao') { d = `<rect x="0" y="${G - 22}" width="120" height="22" fill="#2a2f36"/>`; for (let x = 2; x < 120; x += 5) d += `<rect x="${x}" y="${G - 22}" width="1.6" height="22" fill="#6b737d"/>`; d += `<rect x="14" y="${G - 58}" width="5" height="58" fill="#23282e"/><rect x="8" y="${G - 68}" width="17" height="11" fill="#353b42"/><path d="M16 ${G - 62} L52 ${G} L36 ${G}Z" fill="#ffe2a8" opacity=".2"/><rect x="58" y="${G - 40}" width="40" height="40" fill="#30353c"/><rect x="64" y="${G - 32}" width="8" height="9" fill="#ffcf7a"/><rect x="82" y="${G - 32}" width="8" height="9" fill="#11151a"/>`; }
    return `<svg viewBox="0 0 120 160" aria-hidden="true"><defs><linearGradient id="${id}c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.ceu[0]}"/><stop offset=".6" stop-color="${p.ceu[1]}"/><stop offset="1" stop-color="${p.ceu[2]}"/></linearGradient>
      <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.chao[0]}"/><stop offset="1" stop-color="${p.chao[1]}"/></linearGradient>
      <radialGradient id="${id}l" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="${p.lua}"/><stop offset="1" stop-color="${p.ceu[1]}"/></radialGradient></defs>
      <rect width="120" height="160" fill="url(#${id}c)"/>${st}<circle cx="86" cy="34" r="15" fill="url(#${id}l)"/>
      <ellipse cx="86" cy="34" rx="27" ry="5" fill="none" stroke="${p.lua}" stroke-width="1.5" opacity=".6" transform="rotate(-18 86 34)"/>
      ${d}<ellipse cx="60" cy="${G + 190}" rx="230" ry="192" fill="url(#${id}g)"/><ellipse cx="60" cy="${G + 190}" rx="230" ry="192" fill="none" stroke="${p.pc}" opacity=".6"/></svg>`;
  }
  let rsel = 0, rArr = null, rMov = 0;
  function layoutRoda() {
    const b = pg.getBoundingClientRect(), Wd = b.width, Hd = b.height;
    const pes = $('mStage').getBoundingClientRect().bottom - b.top, livre = Math.max(110, Hd - pes - 10);
    const chs = Math.min(200, livre * .92), ch = chs / 1.28, cw = ch / 1.33;      // card central cabe abaixo dos pés
    const R = Math.min(Wd * .72, 340), cy = pes + 6 + chs / 2;
    const px = Wd / 2, py = cy + R;                                              // centro do arco abaixo da tela
    const el = $('mRoda').style;
    el.setProperty('--rd', (R * 2 * 1.32) + 'px'); el.setProperty('--rt', (py - R * 1.32) + 'px');
    el.setProperty('--cw', cw + 'px'); el.setProperty('--ch', ch + 'px');
    el.setProperty('--it', ($('mSala').getBoundingClientRect().bottom - b.top + 14) + 'px'); el.setProperty('--fy', pes + 'px');
    const passo = 27, n = PLANETAS.length;
    [...$('mRodaCards').children].forEach((c, i) => {
      let k = i - rsel; if (k > n / 2) k -= n; if (k < -n / 2) k += n;
      const a = k * passo * Math.PI / 180, x = px + Math.sin(a) * R, y = py - Math.cos(a) * R;
      c.style.left = x + 'px'; c.style.top = y + 'px';
      c.style.transform = `rotate(${k * passo}deg) scale(${k === 0 ? 1.28 : .92})`;
      c.style.opacity = Math.abs(k) > 3 ? 0 : (k === 0 ? 1 : .85);
      c.style.zIndex = 10 - Math.abs(k); c.classList.toggle('c', k === 0);
      c.tabIndex = Math.abs(k) > 3 ? -1 : 0;
    });
    const p = PLANETAS[rsel];
    $('mRodaNome').textContent = p.nome; $('mRodaSub').textContent = p.id === atual.id ? 'Você está aqui' : p.sub;
  }
  function selRoda(i, entrar) {
    rsel = (i + PLANETAS.length) % PLANETAS.length; $('mEntrar').hidden = !entrar || PLANETAS[rsel].id === atual.id; layoutRoda();
    if (!$('mEntrar').hidden) $('mEntrar').focus({ preventScroll: true });
  }
  function abrirRoda() {
    fecharLista();
    if (!$('mRodaCards').children.length) {
      $('mRodaCards').innerHTML = PLANETAS.map((p, i) => `<button class="mrc" data-i="${i}" aria-label="${p.nome}">${miniatura(p)}</button>`).join('');
      for (const c of $('mRodaCards').children) c.onclick = e => { e.stopPropagation(); if (performance.now() - rMov < 300) return; const i = +c.dataset.i; selRoda(i, i === rsel); };
    }
    rsel = Math.max(0, PLANETAS.findIndex(p => p.id === atual.id)); $('mEntrar').hidden = true;
    const r = $('mRoda'); r.hidden = false; layoutRoda(); requestAnimationFrame(() => r.classList.add('on'));
  }
  function fecharRoda() { const r = $('mRoda'); r.classList.remove('on'); setTimeout(() => { if (!r.classList.contains('on')) r.hidden = true; }, RM.matches ? 0 : 350); }
  $('mRodaX').onclick = e => { e.stopPropagation(); fecharRoda(); };
  $('mEntrar').onclick = e => { e.stopPropagation(); const d = PLANETAS[rsel]; fecharRoda(); teletransportar(d); };
  $('mRoda').addEventListener('pointerdown', e => { e.stopPropagation(); rArr = { x: e.clientX, i: rsel, mov: false }; });
  $('mRoda').addEventListener('pointermove', e => { if (!rArr) return; const dx = e.clientX - rArr.x; if (Math.abs(dx) > 30) { rArr.mov = true; rMov = performance.now(); const k = Math.round(-dx / 70); if ((rArr.i + k + PLANETAS.length) % PLANETAS.length !== rsel) selRoda(rArr.i + k, false); } });
  $('mRoda').addEventListener('pointerup', e => { e.stopPropagation(); const a = rArr; rArr = null; if (a && !a.mov && e.target === $('mRoda')) fecharRoda(); });
  addEventListener('keydown', e => { if ($('mRoda').hidden) return; if (e.key === 'Escape') fecharRoda(); if (e.key === 'ArrowLeft') selRoda(rsel - 1, false); if (e.key === 'ArrowRight') selRoda(rsel + 1, false); });
  addEventListener('resize', () => { if (!$('mRoda').hidden) layoutRoda(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && $('mPick').classList.contains('on')) fecharLista(); });

  // ---------- deslocamento: toque duplo em qualquer ponto livre da tela → pulo em arco até o ponto (mesma escala, sem espelhar)
  let tap0 = null, arr = null, inercia = 0, ultimoMov = 0, cnEspera = 0, pulando = false, nascendo = false;
  const pg = $('pg-mundo');
  function setPos(x, y) { WX = x; MY = y; desenharMundo(); }
  function alvo(cx, cy) {
    const b = pg.getBoundingClientRect(), sw = $('mStage').getBoundingClientRect().width;
    const chao = b.height * (1 - GY), fundo = b.height * .97;
    const y = cy - b.top, x = cx - b.left;
    // toque acima do chão (céu, meio da tela): pula para o mesmo ponto na horizontal, na linha do chão
    const fx = Math.min(b.width - sw * .35, Math.max(sw * .35, x)), fy = Math.min(fundo, Math.max(chao, y));
    return { wx: CAM + fx - b.width / 2, dy: fy - chao, px: fx, py: fy };
  }
  function marca(px, py) {
    const m = document.createElement('div'); m.className = 'mtap'; m.style.left = px + 'px'; m.style.top = py + 'px'; pg.append(m);
    m.animate([{ opacity: .9, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: T(600), easing: 'ease-out' }).finished.then(() => m.remove());
  }
  async function pular(t) {
    if (busy) return;
    const ddx = t.wx - WX, ddy = t.dy - MY, dist = Math.hypot(ddx, ddy);
    if (dist < 6) return;
    trava(true); pulando = true; const ini = performance.now(); marca(t.px, t.py);
    const st = $('mStage'), h = $('mHero'), sh = $('mShadow');
    const dur = T(Math.min(900, 380 + dist * .9)), alt = Math.min(160, 50 + dist * .25);
    dispatchEvent(new CustomEvent('lumi-mover', { detail: { x: t.wx, y: t.dy, dur, alt } })); // os outros jogadores veem o pulo
    const N = 16, kS = [], kH = [], kSh = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N, arco = 4 * k * (1 - k);
      kS.push({ transform: `translateX(-50%) translate(${ddx * k}px,${ddy * k}px)` });
      kH.push({ transform: `translateY(${-alt * arco}px)`, opacity: 1, filter: 'none' });
      kSh.push({ transform: `translateX(-50%) scale(${1 - .45 * arco})`, opacity: .75 - .35 * arco });
    }
    try {
      await Promise.all([
        st.animate(kS, { duration: dur, easing: 'linear' }).finished,
        anim(h, kH, { duration: dur, easing: 'linear' }),
        anim(sh, kSh, { duration: dur, easing: 'linear' })
      ]);
      setPos(t.wx, t.dy);
      poeira();
      // câmera volta a deixar o personagem no meio da tela, a não ser que você tenha arrastado a tela durante o pulo
      if (ultimoMov < ini) await irCamera(WX, 650);
    } finally { pulando = false; trava(false); }
  }
  // itens interativos: toque duplo faz o personagem pular até o ponto tocado e usar o item ao chegar; toque simples só usa quando já está ao lado
  function perto(el) {
    const h = $('mStage').getBoundingClientRect(), r = el.getBoundingClientRect();
    return Math.max(0, r.left - h.right, h.left - r.right) < h.width * .2;
  }
  async function irAte(el, usar, tx, ty) {
    if (busy) { if (perto(el)) usar(); return; }
    await pular(alvo(tx, ty)); // já no ponto tocado: não pula, só usa
    if (el.isConnected && !el.hidden && perto(el)) usar();
  }
  const livre = e => !e.target.closest('button,input,.mpick,.mhud,.mchat,.msala,.mroda') && !$('mPick').classList.contains('on');
  pg.addEventListener('pointerdown', e => { if (!livre(e)) return; cancelAnimationFrame(inercia); clearTimeout(cnEspera); cnEspera = 0; arr = { x: e.clientX, y: e.clientY, d: 0, t0: performance.now(), cn: e.target.closest('[data-cn]'), rolava: performance.now() - ultimoMov < 250, cam: CAM, moveu: false, vx: 0, lx: e.clientX, lt: performance.now() }; });
  pg.addEventListener('pointermove', e => {
    if (!arr) return; arr.d = Math.max(arr.d, Math.hypot(e.clientX - arr.x, e.clientY - arr.y)); if (busy && !pulando && !nascendo) return; // no meio do pulo ou do nascimento a tela continua livre para arrastar
    const dx = e.clientX - arr.x; if (!arr.moveu && Math.abs(dx) < 8) return;
    arr.moveu = true; ultimoMov = performance.now(); CAM = Math.max(-LIM, Math.min(LIM, arr.cam - dx));
    const now = performance.now(); arr.vx = (e.clientX - arr.lx) / Math.max(1, now - arr.lt); arr.lx = e.clientX; arr.lt = now;
    desenharMundo(); passandoPor();
  });
  const solta = e => {
    if (!arr) return; const a = arr; arr = null;
    if (a.moveu) {
      let v = -a.vx * 10; if (RM.matches || Math.abs(v) < 1) { parouEm(); return; }
      const f = () => { v *= .94; ultimoMov = performance.now(); CAM = Math.max(-LIM, Math.min(LIM, CAM + v)); desenharMundo(); passandoPor(); if (Math.abs(v) > .5) inercia = requestAnimationFrame(f); else parouEm(); };
      inercia = requestAnimationFrame(f); tap0 = null; return;
    }
    if (e.type !== 'pointerup' || !livre(e)) return;
    if (window.LumiNeve && LumiNeve.mirando() && !deitado) { tap0 = null; LumiNeve.jogarEm(e.clientX, e.clientY); return; }
    const tq = performance.now(), duplo = tap0 && tq - tap0.t < 350 && Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y) < 40;
    const tx = e.clientX, ty = e.clientY;
    // itens: toque duplo pula até o item e usa; toque simples só usa se o personagem já estiver ao lado dele
    // (confirmado depois de 300 ms sem segundo toque, sem arrastar e sem ser para parar a tela rolando)
    let item = null;
    for (const [sel, obj] of [['#mMorro', morro], ['#mBonecoNeve', bonecoNeve], ['#mBoneco', boneco], ['#mBau', bau], ['#mFonte', fonte]]) {
      const el = e.target.closest(sel); if (el && obj) { item = { el, usar: () => obj.tocar() }; break; }
    }
    const alvoCN = e.target.closest('[data-cn]');
    if (!item && alvoCN && cns[alvoCN.dataset.cn]) item = { el: alvoCN, usar: () => cns[alvoCN.dataset.cn].jogar(), cn: true };
    if (item && !deitado) {
      if (duplo) { tap0 = null; irAte(item.el, item.usar, tx, ty); return; }
      tap0 = { t: tq, x: tx, y: ty };
      if (a.d > 10 || tq - a.t0 > 450 || a.rolava || (item.cn && a.cn !== item.el)) return;
      cnEspera = setTimeout(() => {
        cnEspera = 0; tap0 = null;
        if (!busy && item.el.isConnected && perto(item.el)) item.usar(); else $('mLive').textContent = 'Toque duas vezes no item para ir até ele.';
      }, 300);
      return;
    }
    const now = performance.now();
    if (tap0 && now - tap0.t < 350 && Math.hypot(e.clientX - tap0.x, e.clientY - tap0.y) < 40) {
      tap0 = null;
      // deitado: toque duplo fora da cama faz levantar
      if (deitado) { if (!e.target.closest('#mCama')) levantar(); return; }
      if (e.target.closest('#mCama')) { deitar(e.clientX); return; }
      const t = alvo(e.clientX, e.clientY);
      if (t) pular(t); else { $('mLive').textContent = 'Toque duas vezes na tela para se mover.'; }
    } else tap0 = { t: now, x: e.clientX, y: e.clientY };
  };
  let deitado = false, ladoCama = 1;
  async function deitar(cx) {
    const cama = (PROPS[atual.id] || [])[0]; if (!cama || busy || deitado) return;
    const b = pg.getBoundingClientRect(), x = cama.wx * W;
    // lado da cama: o lado em que o personagem estava antes de deitar (no meio da cama, vale a metade tocada)
    const rc = $('mCama').getBoundingClientRect();
    ladoCama = Math.abs(WX - x) > 6 ? (WX < x ? -1 : 1) : (cx != null ? (cx < rc.left + rc.width / 2 ? -1 : 1) : ladoCama);
    if (Math.abs(x - WX) > 6) await pular({ wx: x, dy: 0, px: W / 2 + x - CAM, py: b.height * (1 - GY) });
    trava(true);
    await Promise.all([anim($('mHero'), [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-30px)' }], { duration: 350 }),
      anim($('mShadow'), [{ opacity: .75 }, { opacity: 0 }], { duration: 350 })]);
    $('mTag').classList.remove('on'); cobertaLado(cama); deitado = true; busy = false;
    trava(false);
    $('mLive').textContent = 'Você deitou na cama Bimbo do Amor. Toque duas vezes fora da cama para levantar.';
  }
  // relevo do lado em que deitou: metade correspondente da coberta de 2 ocupantes (alinhada com a vazia) sobre a cama vazia
  function cobertaLado(cama) {
    const o = $('mCamaLado'), m = `linear-gradient(to ${ladoCama < 0 ? 'right' : 'left'},#000 44%,#0000 56%)`;
    $('mCamaImg').src = cama.vazia; o.src = cama.dois; o.style.maskImage = m; o.style.webkitMaskImage = m; o.hidden = false;
  }
  async function levantar() {
    const cama = (PROPS[atual.id] || [])[0]; if (!deitado) return;
    deitado = false; if (cama) $('mCamaImg').src = cama.vazia; $('mCamaLado').hidden = true;
    trava(true);
    setPos(WX + ladoCama * $('mCama').getBoundingClientRect().width * .62, 0);
    await Promise.all([anim($('mHero'), [{ opacity: 0, transform: 'translateY(-40px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 400, easing: 'ease-out' }),
      anim($('mShadow'), [{ opacity: 0, transform: 'translateX(-50%) scale(.3)' }, { opacity: .75, transform: 'translateX(-50%) scale(1)' }], { duration: 400 })]);
    poeira(); $('mTag').classList.add('on'); await irCamera(WX, 500); trava(false);
  }
  
  // ---------- chat: por enquanto local (só você vê); mensagens de outros jogadores chegam com o servidor multiplayer
  let mencao = '';
  // cartão ao vivo (estilo live) acima do personagem; mostra as 3 últimas mensagens
  function cardLive(nome, t) {
    const f = $('mFala'), c = document.createElement('div'), b = document.createElement('b');
    c.className = 'mfcard'; b.textContent = nome; c.append(b, window.LumiEmojis ? LumiEmojis.frag(t) : t); f.append(c);
    while (f.children.length > 3) f.firstChild.remove();
    requestAnimationFrame(() => c.classList.add('on'));
    setTimeout(() => { c.classList.remove('on'); setTimeout(() => c.remove(), 400); }, 6000);
  }
  // ao arrastar a tela por cima de um personagem, o nome dele entra na caixa de mensagem;
  // passando por outro, troca para ele. Ao parar, vale o personagem mais perto do meio da tela
  function mencionarSobre(lim) {
    const sw = $('mStage').getBoundingClientRect().width;
    const alvos = [{ nome: $('mTag').textContent.trim(), wx: WX }]; // outros jogadores entram aqui com o multiplayer
    const ebo = $('mBoneco'); if (ebo && !ebo.hidden) alvos.push({ nome: 'Boneco de teste', wx: BONECO.wx * W });
    let best = null;
    for (const a of alvos) { const d = Math.abs(a.wx - CAM); if (a.nome && d < sw * lim && (!best || d < best.d)) best = { ...a, d }; }
    if (!best) return;
    const inp = $('mCIn'), nova = '@' + best.nome + ' '; let resto = inp.value;
    if (nova === mencao && resto.startsWith(mencao)) return; // já está com esse nome
    if (mencao && resto.startsWith(mencao)) resto = resto.slice(mencao.length);
    mencao = nova; inp.value = mencao + resto;
    $('mLive').textContent = `${best.nome} mencionado no chat.`;
  }
  const passandoPor = () => mencionarSobre(.35);
  function parouEm() { mencionarSobre(.6); }
  // ---------- painel da sala (acima do personagem): tópico do planeta + mensagens
  const TOPICOS = { balada: 'Balada Noturna: o DJ comanda a pista. Respeito sempre!', lumi: 'Bem-vindo a Lumi, o planeta natal. Respeito sempre!', glacius: 'Glacius: cuidado com o gelo, tudo escorrega aqui.', ignea: 'Ígnea: lava quente e papo quente.', verdalia: 'Verdália: a floresta é de todos, não pise nos cogumelos.', prisao: 'Planeta Prisão: comportem-se, os guardas estão de olho.', abismo: 'Abismo: fale baixo, as sombras escutam.' };
  const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const balao = svg => `<svg viewBox="0 0 24 24"><path d="M4 4h16v12H8l-4 4z" fill="currentColor"/></svg>`;
  function salaMsg(nome, texto, tipo) {
    const log = $('mSalaLog'), m = document.createElement('div'); m.className = 'msg' + (tipo ? ' ' + tipo : '');
    const av = document.createElement('div'); av.className = 'msg-av';
    if (tipo === 'top') av.innerHTML = balao(); else av.textContent = (nome || '?').trim().charAt(0).toUpperCase();
    const b = document.createElement('div'); b.className = 'msg-b';
    const h = document.createElement('header'), n = document.createElement('span'), t = document.createElement('time'), p = document.createElement('p');
    n.textContent = nome; t.textContent = hora(); if (window.LumiEmojis) p.append(LumiEmojis.frag(texto)); else p.textContent = texto; h.append(n, t); b.append(h, p); m.append(av, b); log.append(m);
    while (log.children.length > 50) log.children[1]?.remove();
    log.scrollTop = log.scrollHeight;
    salaFadeRaf();
  }
  // mensagens que encostam no tópico fixo vão sumindo por trás dele, com desfoque; arrastando para baixo elas voltam
  let salaRaf = 0;
  function salaFade() {
    salaRaf = 0;
    const log = $('mSalaLog'), top = log && log.querySelector('.msg.top'); if (!top) return;
    const lim = top.getBoundingClientRect().bottom; let sob = false;
    const noFim = log.scrollHeight - log.scrollTop - log.clientHeight < 2; // no fim da conversa, a mensagem mais nova fica sempre nítida
    for (const m of log.children) {
      if (m === top) continue;
      const r = m.getBoundingClientRect(), k = noFim && m === log.lastElementChild ? 0 : Math.min(1, Math.max(0, (lim - r.top) / Math.max(24, r.height * .7)));
      m.style.opacity = k ? (1 - k).toFixed(3) : '';
      m.style.filter = k ? `blur(${(k * 6).toFixed(1)}px)` : '';
      m.style.visibility = k >= 1 ? 'hidden' : '';
      if (k > 0) sob = true;
    }
    top.classList.toggle('sob', sob); // a sombra embaixo do tópico só aparece quando há mensagem passando por trás dele
  }
  function salaFadeRaf() { if (!salaRaf) salaRaf = requestAnimationFrame(salaFade); }
  $('mSalaLog').addEventListener('scroll', salaFadeRaf, { passive: true });
  addEventListener('resize', salaFadeRaf);
  function salaTopico(p) { $('mSalaLog').innerHTML = ''; salaMsg('Tópico', '⭐ ' + (TOPICOS[p.id] || p.sub) + ' ⭐', 'top'); }
  $('mSalaMenu').onclick = () => $('handle').click();
  // envelope: abre e fecha o painel do chat
  $('mSalaMsg').onclick = () => { const s = $('mSala'), aberto = !s.classList.toggle('min'); $('mSalaMsg').setAttribute('aria-expanded', String(aberto)); if (!aberto) painelEmoji(false); };
  // caixa do painel: o texto é digitado aqui mesmo e enviado com Enter ou com a setinha
  $('mSalaDig').addEventListener('submit', e => {
    e.preventDefault(); const t = $('mSalaIn').value.trim(); if (!t) return; $('mSalaIn').value = ''; digitando(false); painelEmoji(false); enviar(t);
  });
  $('mSalaIn').addEventListener('input', () => digitando(!!$('mSalaIn').value.trim()));
  $('mSalaIn').addEventListener('focus', () => { painelEmoji(false); travarAltura(true); });
  $('mSalaIn').addEventListener('blur', () => { digitando(false); travarAltura(false); });
  // emojis: o botão dentro da caixa abre a lista; tocar num emoji o coloca no texto (onde estava o cursor), sem enviar
  const EMOJIS = ['😀','😂','🤣','😊','😍','😘','😎','🤩','😉','😜','🤔','😮','😢','😭','😡','🥶','🥳','😴','🤗','🙄','😈','👍','👎','👏','🙌','🙏','💪','👋','✌️','❤️','💔','🔥','⭐','✨','🎉','🎁','💎','💰','❄️','⛄','🌙','👑','💀','👻','🚀','🌍'];
  $('mSalaEmo').innerHTML = '<div class="emo-lumi" role="group" aria-label="Emojis do Lumi"></div><div class="emo-sis" role="group" aria-label="Outros emojis">' + EMOJIS.map(c => `<button type="button" aria-label="Inserir ${c}">${c}</button>`).join('') + '</div>';
  if (window.LumiEmojis) $('mSalaEmo').firstChild.append(...LumiEmojis.itens.map(e => { // PNGs do catálogo; o que entra no texto é o token
    const b = document.createElement('button'); b.type = 'button'; b.dataset.tok = e.token; b.setAttribute('aria-label', 'Inserir ' + e.label);
    b.append(LumiEmojis.img(e, LumiEmojis.seletorPx)); return b; }));
  function painelEmoji(on) { $('mSalaEmo').hidden = !on; $('mSalaEmoBtn').setAttribute('aria-expanded', String(on)); }
  $('mSalaEmoBtn').onclick = () => painelEmoji($('mSalaEmo').hidden);
  $('mSalaEmo').onclick = e => {
    const b = e.target.closest('button'), inp = $('mSalaIn'); if (!b) return;
    const c = b.dataset.tok || b.textContent; if (inp.value.length + c.length > inp.maxLength) return;
    const i = inp.selectionStart ?? inp.value.length, f = inp.selectionEnd ?? i;
    inp.setRangeText(c, i, f, 'end'); digitando(true); // a lista fica aberta para escolher mais de um
  };
  // dois quadradinhos: vai para a última tela aberta (perfil, armário...) sem sair do planeta; o botão igual lá traz de volta
  // (o clique é tratado pela regra única dos quadradinhos: data-troca → LUMI_TROCA)
  // balão "digitando" ao lado do personagem enquanto há texto sendo escrito (some logo que você para de teclar)
  let digT = 0;
  function digitando(on) { clearTimeout(digT); $('mDig').classList.toggle('on', on && !deitado); if (on) digT = setTimeout(() => $('mDig').classList.remove('on'), 900); }
  $('mCIn').addEventListener('input', () => digitando(!!$('mCIn').value.trim()));
  $('mCIn').addEventListener('blur', () => digitando(false));
  // teclado aberto: o mundo mantém a altura de antes (o cenário não encolhe nem corta); só a caixa do chat sobe acima do teclado
  let altTravada = 0, solTrava = 0;
  function ajustarChat() {
    if (!altTravada) return;
    const vv = window.visualViewport, vis = vv ? vv.height + vv.offsetTop : innerHeight;
    $('mChat').style.bottom = Math.max(0, Math.round(altTravada - vis)) + 'px';
  }
  function travarAltura(on) {
    clearTimeout(solTrava);
    if (on) { if (!altTravada) { altTravada = pg.clientHeight; pg.style.bottom = 'auto'; pg.style.height = altTravada + 'px'; } ajustarChat(); return; }
    solTrava = setTimeout(() => { altTravada = 0; pg.style.bottom = ''; pg.style.height = ''; $('mChat').style.bottom = ''; }, 400); // espera o teclado fechar
  }
  $('mCIn').addEventListener('focus', () => travarAltura(true));
  $('mCIn').addEventListener('blur', () => travarAltura(false));
  if (window.visualViewport) { visualViewport.addEventListener('resize', ajustarChat); visualViewport.addEventListener('scroll', ajustarChat); }
  addEventListener('resize', ajustarChat);
  function abrirChat(on) { $('mChat').hidden = !on; $('mBar').hidden = on; if (on) $('mCIn').focus({ preventScroll: true }); else digitando(false); }
  $('mChatX').onclick = () => abrirChat(false);
  $('mChat').addEventListener('submit', e => {
    e.preventDefault(); const t = $('mCIn').value.trim(); if (!t) return; $('mCIn').value = ''; digitando(false); enviar(t);
  });
  // mostra uma mensagem nos dois chats (texto sempre como texto/emoji, nunca HTML); eu = minha (balão em cima do meu personagem)
  function chatMsg(nome, t, eu) {
    const li = document.createElement('p'), b = document.createElement('b'); b.textContent = nome; li.append(b, window.LumiEmojis ? LumiEmojis.frag(t) : t);
    const log = $('mCLog'); log.append(li); while (log.children.length > 40) log.firstChild.remove(); log.scrollTop = log.scrollHeight;
    if (eu) cardLive(nome, t); salaMsg(nome, t, eu ? 'eu' : '');
  }
  // logado: a mensagem vai pelo servidor para todos do planeta; sem conta: fica só neste aparelho
  async function enviar(t) {
    const mp = window.LUMI_MP;
    if (!(mp && mp.chatOn && mp.chatOn())) { chatMsg($('mTag').textContent, t, true); return; }
    try { const m = await mp.chat(t); chatMsg(m.nome || $('mTag').textContent, t, true); }
    catch (e) { salaMsg('Aviso', e.message || 'Não foi possível enviar.', ''); if (!$('mSalaIn').value) $('mSalaIn').value = t; }
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('mChat').hidden) abrirChat(false); });
  pg.addEventListener('pointerup', solta); pg.addEventListener('pointercancel', solta);
  pg.addEventListener('dblclick', e => e.preventDefault());
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (!$('pg-mundo').hidden) { cenario(atual); if (!busy) { CAM = WX; desenharMundo(); } } }, 150); });

  // ao abrir a tela: na primeira vez o personagem nasce; depois só redesenha com o visual salvo
  // card de lançamento do Pato Juliette removido em 14/12/2026 junto com as skins antigas
  window.MUNDO = {
    heroi() { if (!busy) heroi(); }, // redesenha o personagem com a aparência salva
    show(on) {
      if (!on) { fecharLista(); abrirChat(false); return; }
      requestAnimationFrame(() => {
        cenario(atual);
        if (!nasceu) { nasceu = true; renascer(); }
        else if (!busy) { heroi(); $('mTag').classList.add('on'); $('mHero').style.opacity = 1; $('mShadow').style.opacity = .75; $('mShadow').style.transform = 'translateX(-50%) scale(1)'; }
      });
    },
    get planeta() { return atual.id; }, get pos() { return [WX, MY, CAM]; }, get deitado() { return deitado; }, deitar: () => deitar(), planetas: PLANETAS.map(p => p.id),
    teletransportar: id => teletransportar(PLANETAS.find(p => p.id === id)),
    salaMsg: (n, t, k) => salaMsg(n, t, k),
    chatMsg: (n, t) => chatMsg(n, t, false)
  };
  if (!$('pg-mundo').hidden) MUNDO.show(true);
})();
