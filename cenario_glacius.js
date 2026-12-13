// cenario_glacius_002 — cenário vertical fixo e animado do planeta de inverno (Glacius).
// Arte 1024×1536 (2:3) inteira na tela com "contain": escala = min(A/1024, B/1536), centralizada, margens #081837.
// Todas as camadas usam a mesma escala e origem; recalcula só em resize/orientação, nunca quando o personagem anda.
// Quadros do pacote sem redução: aurora 48 quadros / 8 s e fumaça 36 quadros / 6 s, com interpolação entre quadros
// (o seguinte aparece por cima do atual, composição alfa normal); 8 luzes com opacidade oscilando (0,08–0,9).
// Neve: usa o sistema que já existe (flocos.js), sem segundo emissor. Fica atrás dos personagens e não recebe toques.
(() => {
  const A = 'assets/cenario_glacius/', W0 = 1024, H0 = 1536, MARGEM = '#081837';
  const PLANETA = 'glacius';
  const SEQ = [
    { id: 'aurora', pos: [0, 0], tam: [760, 394], n: 48, dur: 8 },
    { id: 'fumaca', pos: [865, 145], tam: [159, 246], n: 36, dur: 6 }];
  const LUZES = [ // arquivo, posição, tamanho, ciclo (s) — manifesto.json
    ['lanterna_01', [20, 520], [280, 360], 2.3], ['lanterna_02', [228, 584], [140, 192], 2.61],
    ['lanterna_03', [346, 551], [136, 184], 2.92], ['lanterna_04', [647, 502], [88, 136], 3.23],
    ['janela_superior', [787, 419], [104, 120], 3.54], ['janela_frontal', [816, 491], [108, 136], 3.85],
    ['janela_lateral', [915, 489], [100, 136], 4.16], ['porta', [776, 487], [76, 156], 4.47]];
  const OP = [0.08, 0.9];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const pct = (v, t) => (v / t * 100).toFixed(4) + '%';
  const n2 = i => String(i).padStart(2, '0');
  let raiz = null, quadro = null, ativo = false, anims = [], cache = [], naTela = true, io = null, timers = [];
  // o fundo, os primeiros quadros e as luzes começam a carregar assim que o jogo abre: já estão prontos quando o personagem nasce em Glacius
  const FUNDO = A + 'cenario_vertical.png', PRE = [];
  function preCarregar(src) { const i = new Image(); i.decoding = 'async'; i.src = src; PRE.push(i); return (i.decode ? i.decode() : new Promise((ok, erro) => { i.onload = ok; i.onerror = erro; })).catch(() => {}); }
  const fundoPronto = preCarregar(FUNDO);
  fundoPronto.then(() => { for (const c of SEQ) for (let k = 0; k < 2; k++) preCarregar(A + `${c.id}/frame_${n2(k + 1)}.png`); for (const l of LUZES) preCarregar(A + `luzes/${l[0]}.png`); });

  function caixa([x, y], [w, h]) { const d = document.createElement('div'); d.style.cssText = `position:absolute;left:${pct(x, W0)};top:${pct(y, H0)};width:${pct(w, W0)};height:${pct(h, H0)}`; return d; }
  function img(src) { const i = document.createElement('img'); i.alt = ''; i.decoding = 'async'; i.draggable = false; i.src = src; i.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; return i; }
  function medir() { // cover: cenário preenche a tela inteira (sem faixas), sem esticar; preso embaixo para o chão ficar no lugar
    if (!raiz || !quadro) return;
    const a = raiz.clientWidth, b = raiz.clientHeight, s = Math.max(a / W0, b / H0);
    quadro.style.width = (W0 * s).toFixed(1) + 'px'; quadro.style.height = (H0 * s).toFixed(1) + 'px';
    quadro.style.left = ((a - W0 * s) / 2).toFixed(1) + 'px'; quadro.style.top = (b - H0 * s).toFixed(1) + 'px';
  }
  // quadros com interpolação usando só 2 imagens na tela (pouca memória): o próximo quadro aparece de 0 a 1 por cima
  // do atual (opacidade na GPU); ao terminar, trocam de papel e a de baixo recebe o quadro seguinte já carregado
  function sequencia(cfg) {
    const box = caixa(cfg.pos, cfg.tam), url = k => A + `${cfg.id}/frame_${n2(k + 1)}.png`;
    for (let k = 0; k < cfg.n; k++) { const im = new Image(); im.src = url(k); cache.push(im); } // reusa as texturas
    const baixo = img(url(0)), cima = img(url(1)); cima.style.opacity = '0';
    box.append(baixo, cima); quadro.append(box);
    if (RM.matches) return;
    const passo = cfg.dur * 1000 / cfg.n; let i = 1, emBaixo = baixo, emCima = cima;
    const proximo = () => {
      if (!ativo) return;
      if (!naTela || document.hidden) { timers.push(setTimeout(proximo, 400)); return; }
      const a = emCima.animate([{ opacity: 0 }, { opacity: 1 }], { duration: passo, fill: 'forwards' }); anims.push(a);
      a.onfinish = () => {
        anims = anims.filter(x => x !== a);
        emBaixo.style.zIndex = '2'; emCima.style.zIndex = '1';
        const t = emBaixo; emBaixo = emCima; emCima = t;
        a.cancel(); emBaixo.style.opacity = '1'; emCima.style.opacity = '0';
        i = (i + 1) % cfg.n; emCima.src = url(i);
        proximo();
      };
    };
    proximo();
  }
  // luz oscilando sem piscar bruscamente (mesma fórmula do pacote), cada uma com fase própria
  function luz([id, pos, tam, ciclo], i) {
    const box = caixa(pos, tam), el = img(A + `luzes/${id}.png`); box.append(el); quadro.append(box);
    const f = t => Math.max(OP[0], Math.min(OP[1], .5 + .30 * Math.sin(t * 2 * Math.PI / ciclo + i * 1.8) + .12 * Math.sin(t * 7.1 + i)));
    if (RM.matches) { el.style.opacity = '.5'; return; }
    const janela = ciclo * 8, pontos = 160, kf = [];
    for (let j = 0; j <= pontos; j++) kf.push({ opacity: f(j / pontos * janela).toFixed(3) });
    kf[pontos].opacity = kf[0].opacity;
    anims.push(el.animate(kf, { duration: janela * 1000, iterations: Infinity, easing: 'linear' }));
  }
  function montar() {
    const pg = document.getElementById('pg-mundo'), ref = document.getElementById('mDecoSvg') || document.getElementById('mSky');
    if (!pg || !ref) return false;
    raiz = document.createElement('div'); raiz.id = 'mCenario'; raiz.setAttribute('aria-hidden', 'true');
    raiz.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;background:${MARGEM};opacity:0;transition:opacity .25s`;
    quadro = document.createElement('div'); quadro.style.cssText = 'position:absolute';
    quadro.append(img(FUNDO)); raiz.append(quadro);
    ref.after(raiz); // acima do céu desenhado, abaixo da neve, objetos e personagens
    medir();
    const esta = raiz;
    fundoPronto.then(() => { // só aparece com o fundo já carregado: nada de tela escura enquanto a imagem chega
      if (!ativo || raiz !== esta) return;
      medir(); raiz.style.opacity = '1';
      setTimeout(() => { if (raiz === esta) svgsDoCeu(false); }, 260);
      SEQ.forEach(sequencia); LUZES.forEach(luz);
    });
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { naTela = es[es.length - 1].isIntersecting; for (const a of anims) naTela ? a.play() : a.pause(); }); io.observe(raiz); }
    return true;
  }
  function svgsDoCeu(mostrar) { for (const id of ['mStarsSvg', 'mFrenteSvg', 'mDecoSvg']) { const e = document.getElementById(id); if (e) e.style.visibility = mostrar ? '' : 'hidden'; } }
  function desmontar() { ativo = false; anims.forEach(a => a.cancel()); anims = []; timers.forEach(clearTimeout); timers = []; if (io) io.disconnect(); io = null; cache = []; if (raiz) raiz.remove(); raiz = quadro = null; svgsDoCeu(true); }
  // chamada pelo mundo a cada desenho: liga ao entrar em Glacius, libera tudo ao sair
  function planeta(id) {
    const quer = id === PLANETA;
    if (quer === ativo) return;
    if (!quer) return desmontar();
    ativo = true; if (!montar()) { ativo = false; return; }
  }
  addEventListener('resize', medir);
  addEventListener('orientationchange', medir);
  window.LumiCenarioGlacius = { planeta, pronto: id => id === PLANETA ? fundoPronto : Promise.resolve() };
})();
