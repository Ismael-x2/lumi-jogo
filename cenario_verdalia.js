// cenario_verdalia_002 — cenário vertical fixo e animado da Verdália (pacote verdalia_pronto_integracao_v2).
// Arte 1086×1448 (3:4) inteira na tela com "contain": escala = min(A/1086, B/1448), centralizada na horizontal, sem cortar nem esticar;
// na vertical, o chão do jogo cai no meio da clareira (walk_zone_reference), sempre com o cenário inteiro dentro da tela.
// Fundo em <img> (desenhado uma vez); por cima, um canvas 1086×1448 com as 8 sequências do manifesto (164 quadros em 8 atlas sem perda), os 2 patches
// de fundo e as 2 borboletas, na mesma escala e origem. A cena não acompanha a câmera: o personagem anda por cima.
// Liga ao entrar em Verdália, chama dispose ao sair (cancela o loop, libera imagens). Pausa fora da tela e com a aba oculta.
(() => {
  const A = 'assets/cenario_verdalia/', PLANETA = 'verdalia', MARGEM = '#1c2f17', FPS = 30;
  const VIS = 1040; // largura da arte que sempre aparece: do cristal da borda esquerda (x 4) até depois do portal (x 1021)
  const SUAVE = new Set(['nevoa']); // camadas com transição suave entre quadros
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  let raiz = null, quadro = null, ativo = false, cena = null, io = null, naTela = true;

  function medir() { // preenche a tela sem esticar, mas sem cortar o cristal da esquerda nem o portal; a sobra vertical mostra a própria arte desfocada
    if (!raiz || !quadro || !cena) return;
    const [W0, H0] = cena.cfg.base_scene.canvas;
    const a = raiz.clientWidth, b = raiz.clientHeight, s = Math.min(Math.max(a / W0, b / H0), a / VIS);
    quadro.style.width = (W0 * s).toFixed(1) + 'px'; quadro.style.height = (H0 * s).toFixed(1) + 'px';
    // vertical: põe a linha do chão do jogo (--gy) no meio da clareira caminhável do manifesto, sem sair da tela;
    // se não couber, fica o mais perto possível (o cenário continua inteiro, sem corte nem zoom)
    const gy = parseFloat(getComputedStyle(raiz.parentElement).getPropertyValue('--gy')) || 16, z = cena.cfg.walk_zone_reference;
    const yChao = z ? (Math.min(...z.map(q => q[1])) + Math.max(...z.map(q => q[1]))) / 2 : H0 / 2;
    const ideal = b * (1 - gy / 100) - yChao * s;
    const topo = H0 * s >= b ? Math.min(0, Math.max(b - H0 * s, ideal)) : Math.max(0, Math.min(b - H0 * s, ideal));
    const esq = W0 * s > a ? Math.max(a - W0 * s, Math.min(0, (a - VIS * s) / 2)) : (a - W0 * s) / 2;
    quadro.style.left = esq.toFixed(1) + 'px'; quadro.style.top = topo.toFixed(1) + 'px';
  }

  // mesmo algoritmo do automation.js do pacote (mesmos quadros, posições, ciclos e borboletas), sem redesenhar o fundo
  function iniciar(cfg) {
    const [W0, H0] = cfg.base_scene.canvas, url = f => A + f;
    const arqs = [...new Set([...cfg.layers.map(l => l.atlas.file), ...cfg.static_patches.map(l => l.file), ...cfg.butterflies.map(l => l.file)])];
    const imgs = new Map(); let raf = 0, morto = false, t0 = null, ultimo = -Infinity, pausadoEm = null;
    const pronto = Promise.all(arqs.map(f => new Promise(ok => { const i = new Image(); i.decoding = 'async'; i.onload = i.onerror = () => ok(); i.src = url(f); imgs.set(f, i); })));
    const cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    const ctx = cv.getContext('2d');
    const img = f => { const i = imgs.get(f); return i && i.naturalWidth ? i : null; };
    function pintar(t) {
      ctx.clearRect(0, 0, W0, H0);
      for (const l of cfg.layers) { // quadro k do atlas (grade cols×rows, quadros do pacote sem alteração)
        const a = l.atlas, i = img(a.file); if (!i) continue;
        const p = (t % l.duration) / l.duration * a.count, k = Math.min(a.count - 1, Math.floor(p)), [w, h] = a.frameSize;
        const desenha = q => ctx.drawImage(i, (q % a.cols) * w, Math.floor(q / a.cols) * h, w, h, ...l.position, ...l.size);
        if (SUAVE.has(l.id)) { const f = p - k; ctx.globalAlpha = 1 - f; desenha(k); ctx.globalAlpha = f; desenha((k + 1) % a.count); ctx.globalAlpha = 1; } // funde um quadro no seguinte
        else desenha(k);
      }
      for (const l of cfg.static_patches) { const i = img(l.file); if (i) ctx.drawImage(i, ...l.position, ...l.size); }
      for (const b of cfg.butterflies) {
        const i = img(b.file); if (!i) continue;
        const p = t / b.duration * 2 * Math.PI + b.phase, x = b.center[0] + b.range[0] * Math.sin(p), y = b.center[1] + b.range[1] * Math.sin(p * 2 + .4);
        const bate = .42 + .58 * Math.abs(Math.cos(t * 2 * Math.PI * 3.5 + b.phase));
        ctx.save(); ctx.translate(x, y); ctx.rotate(.15 * Math.sin(p)); ctx.scale(bate, 1); ctx.drawImage(i, -b.size[0] / 2, -b.size[1] / 2, ...b.size); ctx.restore();
      }
    }
    function quadroAnim(agora) {
      if (morto) return; raf = 0;
      if (!naTela || document.hidden) { if (pausadoEm === null) pausadoEm = agora; return; }
      if (pausadoEm !== null) { if (t0 !== null) t0 += agora - pausadoEm; pausadoEm = null; } // retoma sem salto
      if (t0 === null) t0 = agora;
      if (agora - ultimo >= 1000 / FPS - 1) { ultimo = agora; pintar((agora - t0) / 1000); }
      raf = requestAnimationFrame(quadroAnim);
    }
    const retomar = () => { if (!morto && !raf && !RM.matches && naTela && !document.hidden) raf = requestAnimationFrame(quadroAnim); };
    pronto.then(() => { if (morto) return; if (RM.matches) pintar(0); else retomar(); });
    document.addEventListener('visibilitychange', retomar);
    return { cv, retomar, dispose() { morto = true; if (raf) cancelAnimationFrame(raf); raf = 0; document.removeEventListener('visibilitychange', retomar); cv.remove(); imgs.clear(); } };
  }

  function montar() {
    const pg = document.getElementById('pg-mundo'), ref = document.getElementById('mDecoSvg') || document.getElementById('mSky');
    const cfg = window.VERDALIA_MANIFESTO;
    if (!pg || !ref || !cfg) return false;
    raiz = document.createElement('div'); raiz.id = 'mCenarioVerdalia'; raiz.setAttribute('aria-hidden', 'true');
    raiz.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;background:${MARGEM}`;
    quadro = document.createElement('div'); quadro.style.cssText = 'position:absolute';
    const fundo = document.createElement('img'); fundo.alt = ''; fundo.draggable = false; fundo.decoding = 'async';
    fundo.src = A + cfg.base_scene.file; fundo.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    cena = iniciar(cfg); cena.cfg = cfg;
    const desf = document.createElement('img'); desf.alt = ''; desf.draggable = false; desf.decoding = 'async'; desf.src = fundo.src;
    desf.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:blur(18px) brightness(.85);transform:scale(1.12)';
    quadro.append(fundo, cena.cv); raiz.append(desf, quadro);
    ref.after(raiz); // acima do céu desenhado, abaixo dos objetos e personagens
    medir();
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { naTela = es[es.length - 1].isIntersecting; if (naTela && cena) cena.retomar(); }); io.observe(raiz); }
    return true;
  }
  function svgsDoCeu(mostrar) { for (const id of ['mStarsSvg', 'mFrenteSvg', 'mDecoSvg']) { const e = document.getElementById(id); if (e) e.style.visibility = mostrar ? '' : 'hidden'; } }
  // só devolve o céu desenhado se nenhum outro cenário fixo (Glacius) acabou de montar
  function desmontar() { ativo = false; if (cena) cena.dispose(); cena = null; if (io) io.disconnect(); io = null; naTela = true; if (raiz) raiz.remove(); raiz = quadro = null; if (!document.getElementById('mCenario')) svgsDoCeu(true); }
  // chamada pelo mundo a cada desenho: liga ao entrar em Verdália, libera tudo ao sair
  function planeta(id) {
    const quer = id === PLANETA;
    if (quer === ativo) return;
    if (!quer) return desmontar();
    ativo = true; if (!montar()) { ativo = false; return; }
    svgsDoCeu(false);
  }
  addEventListener('resize', medir);
  addEventListener('orientationchange', medir);
  window.LumiCenarioVerdalia = { planeta, _estado: () => ({ ativo, temCanvas: !!(cena && cena.cv.isConnected) }) };
})();
