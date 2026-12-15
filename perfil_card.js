// Card do personagem no Perfil (pacote guardiao_natal_v1_card_reflexo): brilho de contorno e reflexo no piso.
// Só aqui, na visualização do personagem do Perfil (não em planetas, armário ou chat).
// Monta o avatar em canvas RGBA com as mesmas camadas do jogo (atlas sem perda, recorte por alfa) e chama drawCharacterCard.
// Estático: redesenha só ao trocar visual ou tamanho. DPR no máximo 2 (o módulo já limita).
(() => {
  const W = 1128, H = 1394, imgs = new Map();
  let mod = null, vez = 0, ro = null, atual = null;
  const carregar = src => imgs.get(src) || (imgs.set(src, new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = () => no(new Error('imagem ' + src)); i.src = src; })), imgs.get(src));
  async function camada(ctx, d) {
    const im = await carregar(d.src);
    if (d.box) { const [sx, sy, w, h, dx, dy] = d.box; ctx.drawImage(im, sx, sy, w, h, dx, dy, w, h); } else ctx.drawImage(im, 0, 0, W, H);
  }
  async function compor(cams) {
    await Promise.all(cams.flatMap(c => [c.src, c.clip && c.clip.src].filter(Boolean)).map(carregar));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    for (const l of cams) {
      if (!l.clip) { await camada(x, l); continue; }
      const t = document.createElement('canvas'); t.width = W; t.height = H; const tx = t.getContext('2d'); // canvas isolado: tecido só dentro da abertura
      await camada(tx, l); tx.globalCompositeOperation = 'destination-in'; await camada(tx, l.clip); x.drawImage(t, 0, 0);
    }
    return c;
  }
  function visualMeu() {
    try { const sv = JSON.parse(localStorage.getItem('armario-aparencia-salva') || '{}') || {}; if (sv.preset) return { itens: [], pose: 'neutra', preset: sv.preset }; } catch (e) {}
    const ids = window.__arm && __arm.danca ? __arm.danca() : null; if (ids === null) return null; // roupa antiga sem camadas do corpo novo: fica a figura
    let pose; try { pose = JSON.parse(localStorage.getItem('armario-aparencia-salva') || '{}').basePose; } catch (e) {}
    return { itens: ids, pose };
  }
  function desenhar() {
    if (!atual || !atual.cv.isConnected) return;
    const { cv, av } = atual, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    mod.drawCharacterCard(cv, av, { accent: '#b56bff', reflection: .32, glow: .55, width: w, height: h });
  }
  async function mostrar(el, vis) {
    const minha = ++vez;
    try {
      if (vis === 'eu') vis = visualMeu();
      if (!window.__arm || !__arm.camadasDe) return;
      const cams = __arm.camadasDe(vis || { itens: [] });
      if (!mod) mod = await import('./vestuario_v4/card_personagem.mjs');
      const av = await compor(cams); if (minha !== vez) return;
      const cv = document.createElement('canvas'); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', el.querySelector('svg')?.getAttribute('aria-label') || 'Personagem');
      el.replaceChildren(cv); atual = { cv, av }; mod.invalidateCardAvatar(av);
      if (!ro && 'ResizeObserver' in window) { ro = new ResizeObserver(() => desenhar()); }
      if (ro) { ro.disconnect(); ro.observe(cv); }
      desenhar();
    } catch (e) { console.warn('[card]', e.message); } // falhou: fica a figura em SVG que já estava lá
  }
  window.LumiCard = { mostrar };
})();
