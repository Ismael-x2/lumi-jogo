// prop_fonte_desejos_001 (revisão 2) — Fonte dos Desejos com recarga de 5 minutos por jogador e planeta.
// Camadas no mesmo canvas 1024×1024 (âncora da base 512,910; água em 512,660; balão em 512,80), escala uniforme.
// Água em loop a 12 FPS em todos os estados; pronta: aura dourada pulsando atrás + COLETAR!;
// toque: moeda virtual grátis sai do avatar girando (16 FPS) até a água, respingos (12 FPS), brilho e o ícone do prêmio por 3 s.
// Com conta: tempo e prêmio validados no servidor (lumi_fonte_*). Sem conta: só visual, sem prêmio.
(() => {
  const A = 'assets/fonte/', B = 'assets/bau/';
  const CICLO = 300000, MOSTRA = 3000;
  const ICONE = { fichas: 'premio_moeda.png' };
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const pct = (v, t = 1024) => (v / t * 100).toFixed(3) + '%';
  const CSS = `
  .fonte{position:absolute;bottom:calc(var(--gy,16%) - 2.5%);width:calc(44vmin * 1394 / 1128 * 336 / 440 * 1024 / 762);aspect-ratio:1024/910;transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .fonte[hidden]{display:none}.fonte img{display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
  .fonte-q{position:absolute;left:0;top:0;width:100%;aspect-ratio:1;pointer-events:none}
  .fonte-l{position:absolute;inset:0;width:100%;height:100%}
  .fonte-agua{position:absolute;left:${pct(279)};top:${pct(275)};width:${pct(468)};height:${pct(421)}} /* água recortada na área dela (279,275)-(747,696) */
  .fonte-aura{opacity:0;transition:opacity .4s}
  .fonte.fora,.fonte.fora *{animation-play-state:paused!important}
  .fonte.pronta .fonte-aura{animation:fonteAura 2.6s ease-in-out infinite}
  .fonte-splash{position:absolute;left:50%;width:31.25%;transform:translateX(-50%);top:calc(${pct(660)} - 22.5%)}
  .fonte-fx{position:absolute;left:50%;transform:translate(-50%,0);pointer-events:none}
  .fonte-brilho{top:4%;width:44%;animation:fonteFx 3s ease-out forwards}
  .fonte-premio{top:12%;width:22%;animation:fontePremio 3s cubic-bezier(.2,1.2,.4,1) forwards}
  .fonte-faisca{width:12%;animation:fonteFaisca 1.4s ease-out infinite}
  .fonte-balao{position:absolute;left:50%;bottom:calc(100% - ${pct(80)});width:62%;transform:translateX(-50%)}
  .fonte-balao[hidden]{display:none}.fonte-balao img{width:100%}
  .fonte-tempo{position:absolute;left:62%;top:43.5%;transform:translate(-50%,-50%);font:800 clamp(12px,3.4vmin,21px)/1 Rubik,system-ui,sans-serif;color:#4a2a10;font-variant-numeric:tabular-nums;letter-spacing:.02em}
  .fonte-toast{position:absolute;left:50%;top:0;transform:translateX(-50%);white-space:nowrap;padding:5px 12px;border-radius:999px;background:#000c;color:#ffd84a;font:700 clamp(11px,2.8vmin,15px) Rubik,system-ui,sans-serif;pointer-events:none;animation:fonteToast 2.8s ease-out forwards}
  .fonte-moeda{position:fixed;left:0;top:0;width:36px;height:36px;z-index:60;pointer-events:none}
  @keyframes fonteAura{0%,100%{opacity:.15}50%{opacity:1}}
  @keyframes fonteFx{0%{opacity:0;transform:translate(-50%,0) scale(.6)}15%{opacity:1;transform:translate(-50%,0) scale(1)}80%{opacity:.9}100%{opacity:0}}
  @keyframes fontePremio{0%{opacity:0;transform:translate(-50%,120%) scale(.4)}20%{opacity:1;transform:translate(-50%,0) scale(1)}85%{opacity:1;transform:translate(-50%,-6%) scale(1)}100%{opacity:0;transform:translate(-50%,-12%) scale(.9)}}
  @keyframes fonteFaisca{0%{opacity:0;transform:translate(-50%,0) scale(.3)}40%{opacity:1;transform:translate(-50%,0) scale(1)}100%{opacity:0;transform:translate(-50%,0) scale(.6) rotate(45deg)}}
  @keyframes fonteToast{0%{opacity:0;transform:translate(-50%,8px)}12%{opacity:1;transform:translate(-50%,0)}85%{opacity:1}100%{opacity:0}}
  @media (prefers-reduced-motion:reduce){.fonte.pronta .fonte-aura{animation:none;opacity:.8}.fonte-brilho,.fonte-premio,.fonte-faisca{animation:none;opacity:1}}`;

  const n2 = i => String(i).padStart(2, '0');
  function criar(el, opts) {
    if (!document.getElementById('fonteCss')) {
      const st = document.createElement('style'); st.id = 'fonteCss'; st.textContent = CSS; document.head.append(st);
      const pre = ['aura.png', 'brilho_estrela.png', 'faisca.png', 'premio_moeda.png'];
      for (let i = 1; i <= 12; i++) pre.push(`agua_${n2(i)}.png`);
      for (let i = 1; i <= 8; i++) pre.push(`giro_${n2(i)}.png`);
      for (let i = 1; i <= 6; i++) pre.push(`respingo_${n2(i)}.png`);
      for (const f of pre) new Image().src = A + f;
    }
    el.classList.add('fonte'); el.setAttribute('role', 'button');
    el.innerHTML = `<div class="fonte-q">
      <img class="fonte-l fonte-aura" alt="" draggable="false" src="${A}aura.png">
      <img class="fonte-l" alt="" draggable="false" src="${A}fonte.png">
      <img class="fonte-agua" alt="" draggable="false" src="${A}agua_01.png">
      <div class="fonte-balao"><img alt="" draggable="false"><span class="fonte-tempo"></span></div></div>`;
    const q = el.querySelector('.fonte-q'), agua = el.querySelector('.fonte-agua'), balao = el.querySelector('.fonte-balao'), bImg = balao.querySelector('img'), tempo = el.querySelector('.fonte-tempo');
    let planeta = (opts && opts.planeta) || 'lumi', disponivelEm = 0, offset = 0, online = false, ocupada = false, estadoAtual = '', fAgua = 0;
    const agora = () => Date.now() + offset;
    const chave = () => 'lumi-fonte-visitante:' + planeta;

    async function sincronizar() {
      const F = window.LUMI_FONTE; online = !!(F && F.logado());
      if (!online) {
        offset = 0; let d = 0; try { d = +localStorage.getItem(chave()) || 0; } catch (e) {}
        if (!d) { d = Date.now() + CICLO; try { localStorage.setItem(chave(), d); } catch (e) {} }
        disponivelEm = d; return;
      }
      try { const p = planeta, s = await F.estado(p); if (p !== planeta) return; offset = new Date(s.agora).getTime() - Date.now(); disponivelEm = new Date(s.disponivel_em).getTime(); } catch (e) {}
    }
    function mostrar(estado, seg) {
      if (estado !== estadoAtual) {
        estadoAtual = estado; el.classList.toggle('pronta', estado === 'pronta');
        balao.hidden = estado === 'show';
        bImg.src = B + (estado === 'pronta' ? 'premio_pronto' : 'balao_sem_numeros') + '.png';
        tempo.hidden = estado !== 'recarga';
        el.setAttribute('aria-label', estado === 'pronta' ? 'Fonte dos Desejos pronta: toque para jogar uma moeda' : 'Fonte dos Desejos');
      }
      if (estado === 'recarga') tempo.textContent = n2(Math.floor(seg / 60)) + ':' + n2(seg % 60);
    }
    function tick() {
      if (ocupada) return;
      const seg = Math.min(CICLO / 1000, Math.max(0, Math.ceil((disponivelEm - agora()) / 1000)));
      mostrar(seg === 0 ? 'pronta' : 'recarga', seg);
    }
    // água a 12 FPS em todos os estados (pausa fora da tela; parada com movimento reduzido)
    // só anima quando a fonte está na tela (economiza bateria e evita aquecer)
    let naTela = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { naTela = es[es.length - 1].isIntersecting; el.classList.toggle('fora', !naTela); }, { rootMargin: '80px' }).observe(el); else naTela = true;
    setInterval(() => { if (RM.matches || !naTela || el.hidden || document.hidden) return; fAgua = (fAgua + 1) % 12; agua.src = A + `agua_${n2(fAgua + 1)}.png`; }, 1000 / 12);

    const espera = ms => new Promise(r => setTimeout(r, ms));
    async function moedaDoAvatar() {
      if (RM.matches) return;
      const hero = document.getElementById('mHero'), hr = hero && hero.getBoundingClientRect(), qr = q.getBoundingClientRect();
      if (!hr || !hr.width) return;
      const x0 = hr.left + hr.width / 2 - 18, y0 = hr.top + hr.height * .45 - 18;
      const x1 = qr.left + qr.width * .5 - 18, y1 = qr.top + qr.height * (660 / 1024) - 18; // centro da água (512, 660)
      const topo = Math.min(y0, y1) - Math.max(60, Math.abs(x1 - x0) * .25);
      const m = document.createElement('img'); m.className = 'fonte-moeda'; m.alt = ''; m.src = A + 'giro_01.png'; document.body.append(m);
      let f = 0; const gira = setInterval(() => { f = (f + 1) % 8; m.src = A + `giro_${n2(f + 1)}.png`; }, 1000 / 16);
      const an = m.animate([
        { transform: `translate(${x0}px,${y0}px) scale(.8)` },
        { transform: `translate(${(x0 + x1) / 2}px,${topo}px) scale(1)`, offset: .5 },
        { transform: `translate(${x1}px,${y1}px) scale(.5)` }], { duration: 900, easing: 'cubic-bezier(.3,.1,.6,1)' });
      await an.finished.catch(() => {}); clearInterval(gira); m.remove();
    }
    async function respingo() {
      if (RM.matches) return;
      const s = document.createElement('img'); s.className = 'fonte-splash'; s.alt = ''; q.append(s);
      for (let i = 1; i <= 6; i++) { s.src = A + `respingo_${n2(i)}.png`; await espera(1000 / 12); }
      s.remove();
    }
    function camada(cls, src, css) { const i = document.createElement('img'); i.className = 'fonte-fx ' + cls; i.alt = ''; i.src = A + src; if (css) i.style.cssText = css; q.append(i); return i; }
    function aviso(txt, ms) { const t = document.createElement('div'); t.className = 'fonte-toast'; t.textContent = txt; el.append(t); setTimeout(() => t.remove(), ms || 2900); }
    async function tocar() {
      if (ocupada || estadoAtual !== 'pronta') return; // recarregando ou já em uso: toque não faz nada
      ocupada = true; el.classList.remove('pronta'); balao.hidden = true;
      const pedido = online ? window.LUMI_FONTE.coletar(planeta) : Promise.resolve(null);
      let fx = [];
      try {
        await moedaDoAvatar();
        const r = await pedido; // prêmio já gravado no servidor antes de aparecer
        estadoAtual = 'show'; await respingo();
        const p = (r && r.premio) || {};
        fx = [camada('fonte-brilho', 'brilho_estrela.png'),
          camada('fonte-faisca', 'faisca.png', 'top:8%;margin-left:-16%'), camada('fonte-faisca', 'faisca.png', 'top:20%;margin-left:17%;animation-delay:.5s'),
          camada('fonte-premio', ICONE[p.tipo || 'fichas'] || ICONE.fichas)];
        aviso(r ? (p.qtd ? `+${p.qtd} ${p.tipo === 'fichas' ? 'fichas' : p.tipo}` : 'Desejo feito!') : 'Entre na sua conta para ganhar prêmios');
        if (r) { offset = new Date(r.agora).getTime() - Date.now(); disponivelEm = new Date(r.disponivel_em).getTime(); }
        await espera(MOSTRA);
        if (!r) { disponivelEm = Date.now() + CICLO; try { localStorage.setItem(chave(), disponivelEm); } catch (e) {} }
      } catch (e) { aviso(e.message || 'Não deu para usar a fonte agora.'); await sincronizar(); }
      finally { fx.forEach(i => i.remove()); ocupada = false; estadoAtual = ''; tick(); }
    }
    function trocarPlaneta(p) { if (p === planeta) return; planeta = p; estadoAtual = ''; sincronizar().then(tick); }

    sincronizar().then(tick);
    setInterval(tick, 1000);
    addEventListener('lumi:conectado', () => sincronizar().then(tick));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar().then(tick); });
    return { tocar, trocarPlaneta };
  }
  window.LumiFonte = { criar };
})();
