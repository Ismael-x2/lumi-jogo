// prop_morro_neve_001 — Morro de Neve: toque para pegar 13 bolas de neve (só quando acabaram; sem recarga, sem brilho).
// Botão de bola de neve na barra: liga a mira; o próximo toque no mundo arremessa a bola (gira 16 FPS) e faz o impacto (12 FPS).
// Com conta: estoque no servidor (lumi_neve_*). Sem conta: estoque só neste aparelho.
// LumiNeve.cobrir(stage) / descobrir(stage): cobertura progressiva de um personagem atingido (8 camadas; coberto, vira o morrinho com olhos).
// Fica pronta para o multiplayer; hoje ainda não há outros jogadores no mundo para acertar.
(() => {
  const A = 'assets/neve/';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const n2 = i => String(i).padStart(2, '0');
  const CSS = `
  .neve{position:absolute;bottom:calc(var(--gy,16%) - 2.5%);width:60vmin;aspect-ratio:1024/910;transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .neve[hidden]{display:none}.neve img{display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
  .neve-q{position:absolute;left:0;top:0;width:100%;aspect-ratio:1;pointer-events:none}
  .neve-q>img{position:absolute;inset:0;width:100%;height:100%}
  .neve-balao{position:absolute;left:50%;bottom:calc(100% - 1%);width:46%;transform:translateX(-50%);pointer-events:none}
  .neve-balao img{width:100%}
  .neve-n{position:absolute;left:50%;top:50%;transform:translate(-50%,-55%);font:800 clamp(12px,3.2vmin,20px)/1 Rubik,system-ui,sans-serif;color:#1d4f86;white-space:nowrap}
  .neve-toast{position:absolute;left:50%;top:-6%;transform:translateX(-50%);white-space:nowrap;padding:5px 12px;border-radius:999px;background:#000c;color:#d8f3ff;font:700 clamp(11px,2.8vmin,15px) Rubik,system-ui,sans-serif;pointer-events:none;animation:neveToast 2.6s ease-out forwards}
  .neve-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-width:0!important}
  .neve-btn[hidden]{display:none}.neve-btn img{width:26px;height:26px}
  .neve-btn[aria-pressed="true"]{background:#1d4f86e6;border-color:#bfe7ff}
  .neve-voo{position:fixed;left:0;top:0;width:34px;height:34px;z-index:60;pointer-events:none}
  .neve-imp{position:fixed;width:96px;height:96px;z-index:59;pointer-events:none}
  .neve-blob{position:absolute;transform:translate(-50%,-50%);pointer-events:none;animation:neveBlob .25s ease-out}
  .neve-criatura{position:absolute;left:50%;bottom:0;width:90%;transform:translate(-50%,11.1%);pointer-events:none}
  .neve-coberto>.mhero,.neve-coberto>svg{visibility:hidden}
  .neve-boneco{position:absolute;bottom:var(--gy,16%);width:44vmin;aspect-ratio:1128/1394;transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .neve-boneco[hidden]{display:none}
  .neve-alvo{position:absolute;inset:0;pointer-events:none}.neve-alvo>svg{width:100%;height:100%;display:block;overflow:visible}
  .neve-sombra{position:absolute;left:50%;bottom:-1.5%;width:52%;height:5%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(#000c,#0000 70%);opacity:.7;pointer-events:none}
  .neve-tag{position:absolute;left:50%;top:calc(100% + 3px);transform:translateX(-50%);padding:3px 12px;border-radius:99px;background:#ffffff1c;border:1px solid #ffffff45;color:#fff;font:700 12.5px Rubik,system-ui,sans-serif;white-space:nowrap;text-shadow:0 1px 6px #000a;pointer-events:none}
  @keyframes neveToast{0%{opacity:0;transform:translate(-50%,8px)}12%{opacity:1;transform:translate(-50%,0)}85%{opacity:1}100%{opacity:0}}
  @keyframes neveBlob{from{transform:translate(-50%,-50%) scale(.4);opacity:0}to{transform:translate(-50%,-50%) scale(1);opacity:1}}
  @media (prefers-reduced-motion:reduce){.neve-blob{animation:none}}`;
  // cobertura alternando cabeça, ombro, braço, tronco, lado, pernas (posição % no canvas do avatar 1128×1394, largura %)
  // 13 acertos cobrem o personagem todo; sem novo acerto em 30 s, a neve sai
  const COBRIR = [[1, 50, 13, 36], [2, 33, 32, 32], [2, 67, 32, 32], [4, 70, 44, 32], [4, 30, 44, 32], [3, 50, 45, 42], [5, 27, 56, 26], [5, 73, 56, 26], [3, 50, 62, 40], [7, 52, 72, 44], [1, 50, 24, 30], [6, 50, 38, 62], [8, 50, 93, 64]];
  const COLETA = 13;
  const LIMPA = 30000;

  const alvos = []; // personagens que podem ser atingidos (hoje: o boneco de teste)
  let bolas = 0, online = false, mira = false, btn = null, ui = null, ocupado = false, ultimoTiro = 0;
  const S = () => window.LUMI_NEVE;
  function salvarVisitante() { try { localStorage.setItem('lumi-neve-visitante', bolas); } catch (e) {} }
  async function sincronizar() {
    online = !!(S() && S().logado());
    if (online) { try { bolas = (await S().estado()).bolas | 0; } catch (e) {} }
    else { try { bolas = +localStorage.getItem('lumi-neve-visitante') || 0; } catch (e) { bolas = 0; } }
    atualizar();
  }
  function atualizar() {
    if (ui) { ui.img.src = A + (bolas ? 'balao.png' : 'balao_coletar.png'); ui.n.hidden = !bolas; ui.n.textContent = `❄ ${bolas} ${bolas === 1 ? 'bola' : 'bolas'}`; ui.el.setAttribute('aria-label', bolas ? `Morro de Neve: você tem ${bolas} bolas de neve` : `Morro de Neve: toque para pegar ${COLETA} bolas de neve`); }
    if (btn) { btn.hidden = !bolas; btn.querySelector('span').textContent = mira ? 'Toque onde jogar' : String(bolas); btn.setAttribute('aria-pressed', mira); btn.setAttribute('aria-label', mira ? 'Cancelar mira' : `Jogar bola de neve (${bolas})`); }
    if (!bolas && mira) { mira = false; atualizar(); }
  }
  function aviso(txt) { if (!ui) return; ui.el.querySelectorAll('.neve-toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'neve-toast'; t.textContent = txt; ui.el.append(t); setTimeout(() => t.remove(), 2700); }

  function criar(el) {
    if (!document.getElementById('neveCss')) {
      const st = document.createElement('style'); st.id = 'neveCss'; st.textContent = CSS; document.head.append(st);
      for (let i = 1; i <= 8; i++) new Image().src = A + `bola_${n2(i)}.png`;
      for (let i = 1; i <= 6; i++) new Image().src = A + `impacto_${n2(i)}.png`;
    }
    el.classList.add('neve'); el.setAttribute('role', 'button');
    el.innerHTML = `<div class="neve-q"><img alt="" draggable="false" src="${A}morro.png"></div><div class="neve-balao"><img alt="" draggable="false"><span class="neve-n"></span></div>`;
    ui = { el, img: el.querySelector('.neve-balao img'), n: el.querySelector('.neve-n') };
    const bar = document.getElementById('mBar');
    if (bar && !btn) {
      btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mbtn neve-btn'; btn.hidden = true;
      btn.innerHTML = `<img src="${A}bola_01.png" alt=""><span></span>`; bar.prepend(btn);
      btn.onclick = e => { e.stopPropagation(); mira = !mira && bolas > 0; atualizar(); };
    }
    sincronizar();
    addEventListener('lumi:conectado', sincronizar);
    return { tocar: coletar };
  }
  async function coletar() {
    if (ocupado) return;
    if (bolas > 0) { aviso('Use todas as bolas de neve antes de pegar mais.'); return; }
    ocupado = true;
    try {
      if (online) bolas = (await S().coletar()).bolas | 0; else { bolas = COLETA; salvarVisitante(); }
      aviso(`+${bolas} bolas de neve`); atualizar();
    } catch (e) { aviso(e.message); await sincronizar(); } finally { ocupado = false; }
  }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  async function jogarEm(x, y) {
    if (!bolas || Date.now() - ultimoTiro < 300) return; // trava só toque duplo; várias bolas podem voar juntas
    ultimoTiro = Date.now(); bolas--; atualizar(); if (!online) salvarVisitante();
    const gasto = online ? S().jogar().then(r => { bolas = r.bolas | 0; atualizar(); }).catch(async e => { aviso(e.message); await sincronizar(); }) : null;
    try {
      const pg = document.getElementById('pg-mundo').getBoundingClientRect(), chao = pg.bottom - pg.height * .16;
      const st = document.getElementById('mStage').getBoundingClientRect();
      // acertou um personagem? (toque sobre o corpo dele) — senão a bola cai no chão abaixo do toque
      const alvo = alvos.find(a => { if (!a.isConnected || a.closest('[hidden]')) return false; const r = a.getBoundingClientRect(); return x > r.left + r.width * .22 && x < r.right - r.width * .22 && y > r.top + r.height * .04 && y < r.bottom; });
      const x0 = st.left + st.width * .62, y0 = st.top + st.height * .42;
      let x1 = x, y1 = alvo ? y : Math.max(y, chao);
      // acertou: a bola voa até o ponto exato onde a próxima camada de neve vai aparecer (conta as bolas ainda no ar)
      if (alvo) {
        const k = (+alvo.dataset.neve || 0) + (alvo._voando || 0);
        if (k < COBRIR.length) { const r = alvo.getBoundingClientRect(), c = COBRIR[k]; x1 = r.left + r.width * c[1] / 100; y1 = r.top + r.height * c[2] / 100; }
        alvo._voando = (alvo._voando || 0) + 1;
      }
      if (!RM.matches) {
        const b = document.createElement('img'); b.className = 'neve-voo'; b.alt = ''; b.src = A + 'bola_01.png'; b.style.transform = `translate(${x0 - 17}px,${y0 - 17}px)`; document.body.append(b);
        let f = 0; const gira = setInterval(() => { f = (f + 1) % 8; b.src = A + `bola_${n2(f + 1)}.png`; }, 1000 / 16);
        // parábola natural: velocidade constante na horizontal e gravidade; sobe e cai no mesmo ângulo; arco e tempo crescem com a distância
        const dist = Math.hypot(x1 - x0, y1 - y0), alt = Math.min(120, Math.max(12, dist * .16)), dur = Math.min(900, 280 + dist * .75);
        await new Promise(ok => {
          let t0 = null;
          const passo = t => { if (t0 === null) t0 = t; const k = Math.min(1, (t - t0) / dur);
            const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k - 4 * alt * k * (1 - k);
            b.style.transform = `translate(${x - 17}px,${y - 17}px)`; if (k < 1) requestAnimationFrame(passo); else ok(); };
          requestAnimationFrame(passo);
        });
        clearInterval(gira); b.remove();
        const im = document.createElement('img'); im.className = 'neve-imp'; im.alt = ''; // base do impacto (y 270 de 320) no ponto atingido
        im.style.left = (x1 - 48) + 'px'; im.style.top = (y1 - 96 * 270 / 320) + 'px'; document.body.append(im);
        if (alvo) { alvo._voando = Math.max(0, (alvo._voando || 1) - 1); cobrir(alvo); }
        for (let i = 1; i <= 6; i++) { im.src = A + `impacto_${n2(i)}.png`; await espera(1000 / 12); }
        im.remove();
      } else if (alvo) { alvo._voando = Math.max(0, (alvo._voando || 1) - 1); cobrir(alvo); }
    } finally { await gasto; }
  }
  // personagem atingido: cada acerto adiciona uma camada; depois da 8ª vira o morrinho de neve com olhos piscando
  function cobrir(stage) {
    if (!stage) return 0;
    const n = +(stage.dataset.neve || 0) + 1; stage.dataset.neve = n;
    if (n <= COBRIR.length) {
      const [b, cx, cy, w] = COBRIR[n - 1], i = document.createElement('img');
      i.className = 'neve-blob'; i.alt = ''; i.src = A + `blob_${n2(b)}.png`; i.style.cssText = `left:${cx}%;top:${cy}%;width:${w}%`; stage.append(i);
      if (stage._limpa) clearTimeout(stage._limpa);
      if (n === COBRIR.length) { stage._limpa = 0; setTimeout(() => virarMorrinho(stage), 600); } // totalmente coberto
      else stage._limpa = setTimeout(() => descobrir(stage), LIMPA); // 30 s sem novo acerto: fica limpo
    }
    return n;
  }
  function virarMorrinho(stage) {
    if (stage.dataset.neve && !stage.querySelector('.neve-criatura')) {
      stage.querySelectorAll('.neve-blob').forEach(i => i.remove()); stage.classList.add('neve-coberto');
      const c = document.createElement('img'); c.className = 'neve-criatura'; c.alt = 'Coberto de neve'; c.src = A + 'criatura_01.png'; stage.append(c); assentar(c);
      // piscada: aberto (segura) -> meio -> fechado -> aberto
      const passos = [[1, 2400], [2, 90], [3, 130], [4, 1800], [2, 90], [3, 130]]; let k = 0;
      const prox = () => { if (!c.isConnected) return; if (!RM.matches) c.src = A + `criatura_${n2(passos[k][0])}.png`; c._t = setTimeout(prox, passos[k][1]); k = (k + 1) % passos.length; };
      prox();
      if (stage._sacode) clearTimeout(stage._sacode);
      stage._sacode = setTimeout(() => descobrir(stage), 15000); // o boneco se sacode sozinho depois de 15 s
    }
  }
  // encosta o boneco de neve no chão: mede a última linha visível da arte e desce o espaço transparente abaixo dela
  const baseCache = {};
  function assentar(img) {
    const src = A + 'criatura_01.png';
    (baseCache[src] = baseCache[src] || new Promise(ok => {
      const im = new Image();
      im.onload = () => {
        try {
          const w = 128, h = Math.max(1, Math.round(w * im.naturalHeight / im.naturalWidth)), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d'); ctx.drawImage(im, 0, 0, w, h); const d = ctx.getImageData(0, 0, w, h).data;
          for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) return ok((h - 1 - y) / h);
          ok(null);
        } catch (e) { ok(null); }
      };
      im.onerror = () => ok(null); im.src = src;
    })).then(f => { if (f !== null && img.isConnected) img.style.transform = `translate(-50%,${(f * 100).toFixed(2)}%)`; });
  }
  function descobrir(stage) {
    if (!stage) return;
    stage.querySelectorAll('.neve-blob').forEach(i => i.remove());
    const c = stage.querySelector('.neve-criatura'); if (c) { clearTimeout(c._t); c.remove(); }
    if (stage._sacode) clearTimeout(stage._sacode);
    if (stage._limpa) { clearTimeout(stage._limpa); stage._limpa = 0; }
    stage.classList.remove('neve-coberto'); delete stage.dataset.neve;
  }
  // boneco de teste: personagem parado (avatar base) para treinar arremessos; toque nele (sem mira) para tirar a neve
  function boneco(el) {
    el.classList.add('neve-boneco'); el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Boneco de teste');
    el.innerHTML = '<div class="neve-sombra"></div><div class="neve-alvo"></div><div class="neve-tag">Boneco de teste</div>';
    const alvo = el.querySelector('.neve-alvo'); alvos.push(alvo);
    const garantir = () => { if (!alvo.querySelector('svg') && window.__arm && __arm.figura) alvo.insertAdjacentHTML('afterbegin', __arm.figura([], 'Boneco de teste')); };
    garantir();
    return { garantir, tocar: () => {} }; // a neve fica até completar 10 ou passar 30 s sem acerto
  }
  window.LumiNeve = { criar, boneco, mirando: () => mira && bolas > 0, jogarEm, cobrir, descobrir };
})();
