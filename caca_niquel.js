// prop_caca_niquel_cinza_001 — caça-níquel do mundo (visual, sem prêmio real).
// Toque: alavanca -> o SERVIDOR sorteia (pesos configuráveis) -> rolos param no resultado -> moedas só quando há prêmio.
// Jackpot = 3 setes leva o pote acumulado (difícil). Fichas são só do jogo: não se compram nem viram dinheiro.
// Autônoma: brilhos e giros sozinhos só de enfeite (nunca dão prêmio).
(() => {
  const A = 'assets/caca_niquel/';
  const PESOS = [5, 6, 9, 10, 12, 12, 14, 16, 16]; // iguais aos do servidor (lumi_cassino_simbolos), usados no modo visitante e nos giros de enfeite
  const SIMB = ['sete', 'coroa', 'rubi', 'diamante_azul', 'gema_roxa', 'gema_verde', 'estrela', 'moeda', 'trevo'];
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  // medidas da arte maquina_corpo_cinza.png (505 x 672)
  const W = 505, H = 672, JANELA = { x: 90, y: 228, w: 326, h: 178 }, BOCA = { x: 255, y: 548, w: 230 };
  const pct = (v, t) => (100 * v / t) + '%';
  const CSS = `
  .cn{position:absolute;bottom:calc(var(--gy,16%) - 2.5%);width:min(40vmin,270px);aspect-ratio:${W}/${H};transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .cn[hidden]{display:none}.cn img{display:block;pointer-events:none;-webkit-user-drag:none;user-select:none}
  .cn-corpo{position:absolute;inset:0;width:100%;height:100%;z-index:2}
  .cn-janela{position:absolute;left:${pct(JANELA.x, W)};top:${pct(JANELA.y, H)};width:${pct(JANELA.w, W)};height:${pct(JANELA.h, H)};z-index:1;display:grid;grid-template-columns:repeat(3,1fr);gap:3%;padding:0 3%;box-sizing:border-box;background:linear-gradient(#cfd3da,#f7f8fa 30%,#f7f8fa 70%,#b9bec7);overflow:hidden}
  .cn-rolo{position:relative;overflow:hidden;background:linear-gradient(90deg,#0002,#0000 25%,#0000 75%,#0003)}
  .cn-fita{position:absolute;left:0;right:0;top:0;will-change:transform}
  .cn-fita div{height:var(--cel);display:grid;place-items:center}.cn-fita img{width:80%;height:80%;object-fit:contain}
  .cn-rolo.gira .cn-fita{filter:blur(1.2px)}
  .cn-alav{position:absolute;left:86%;top:24%;width:${pct(180 * 0.9, W)};z-index:3}
  .cn-alav img{width:100%}
  .cn-fx{position:absolute;inset:-60% -80% -10% -80%;pointer-events:none;z-index:4;overflow:visible}
  .cn-pote{position:absolute;left:50%;top:-11%;transform:translateX(-50%);z-index:6;white-space:nowrap;padding:3px 10px;border-radius:10px;background:linear-gradient(#2a1600,#000);border:2px solid #ffc61a;color:#ffd84a;font:800 clamp(10px,2.6vmin,15px)/1.1 Rubik,system-ui,sans-serif;letter-spacing:.04em;text-shadow:0 0 6px #ff9d00;box-shadow:0 0 12px #ffb30066;pointer-events:none}
  .cn-pote[hidden]{display:none}
  .cn-toast{position:absolute;left:50%;top:18%;transform:translateX(-50%);z-index:7;white-space:nowrap;padding:5px 12px;border-radius:999px;background:#000c;color:#fff;font:700 clamp(11px,2.8vmin,15px) Rubik,system-ui,sans-serif;pointer-events:none;animation:cnToast 2.4s ease-out forwards}
  .cn-toast.ouro{color:#ffd84a}
  @keyframes cnToast{0%{opacity:0;transform:translate(-50%,10px)}12%{opacity:1;transform:translate(-50%,0)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-14px)}}
  .cn-moeda{position:absolute;width:9%;will-change:transform;z-index:5}
  .cn-brilho{position:absolute;width:22%;opacity:0;animation:cnPisca 1.1s ease-out forwards;mix-blend-mode:screen}
  .cn-jack{position:absolute;left:50%;top:-4%;width:120%;transform:translate(-50%,-50%) scale(.2);opacity:0;z-index:6;animation:cnJack 2.6s cubic-bezier(.2,1.4,.4,1) forwards}
  .cn-raios{position:absolute;left:50%;top:-4%;width:170%;transform:translate(-50%,-50%);opacity:0;z-index:5;animation:cnRaios 2.6s ease-out forwards;mix-blend-mode:screen}
  .cn.ganhou .cn-corpo{animation:cnTreme .35s 3}
  @keyframes cnPisca{0%{opacity:0;transform:scale(.3) rotate(0)}40%{opacity:1}100%{opacity:0;transform:scale(1.2) rotate(60deg)}}
  @keyframes cnJack{0%{opacity:0;transform:translate(-50%,-50%) scale(.2)}25%{opacity:1;transform:translate(-50%,-50%) scale(1.05)}80%{opacity:1;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-60%) scale(.95)}}
  @keyframes cnRaios{0%{opacity:0;transform:translate(-50%,-50%) rotate(0)}25%{opacity:.9}100%{opacity:0;transform:translate(-50%,-50%) rotate(40deg)}}
  @keyframes cnTreme{25%{transform:translateX(-1.5%)}75%{transform:translateX(1.5%)}}
  @media (prefers-reduced-motion:reduce){.cn-brilho,.cn-raios{display:none}.cn.ganhou .cn-corpo{animation:none}}`;

  function preload() { for (let i = 1; i <= 6; i++) new Image().src = A + `alavanca_0${i}.png`; for (let i = 1; i <= 9; i++) new Image().src = A + `moeda_giro_0${i}.png`; }

  function criar(el, opts) {
    const MAQ = (opts && opts.maquina) || 1, TEM_JACK = !opts || opts.jackpot !== false;
    if (!document.getElementById('cnCss')) { const st = document.createElement('style'); st.id = 'cnCss'; st.textContent = CSS; document.head.append(st); preload(); }
    el.classList.add('cn'); el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Caça-níquel: toque para jogar');
    el.innerHTML = `<div class="cn-janela">${[0, 1, 2].map(() => '<div class="cn-rolo"><div class="cn-fita"></div></div>').join('')}</div>
      <img class="cn-corpo" src="${A}maquina_corpo_cinza.png" alt="" draggable="false">
      <div class="cn-pote" hidden></div><div class="cn-alav"><img src="${A}alavanca_01.png" alt="" draggable="false"></div><div class="cn-fx"></div>`;
    const pote = el.querySelector('.cn-pote'), rolos = [...el.querySelectorAll('.cn-rolo')], fitas = rolos.map(r => r.firstChild), alav = el.querySelector('.cn-alav img'), fx = el.querySelector('.cn-fx');
    const VOLTAS = 4, N = SIMB.length, pos = [0, 3, 6];   // símbolo visível de cada rolo
    let cel = 0, jogando = false, ultimo = Date.now(), pendente = false, autoAtual = false;
    function montar() {
      cel = rolos[0].clientHeight / 1.55; if (!cel) return;
      for (const r of rolos) r.style.setProperty('--cel', cel + 'px');
      const tira = Array.from({ length: N * (VOLTAS + 2) }, (_, i) => `<div><img src="${A}simbolo_${SIMB[i % N]}.png" alt=""></div>`).join('');
      fitas.forEach((f, k) => { f.innerHTML = tira; f.style.transition = 'none'; f.style.transform = `translateY(${-(pos[k] + N) * cel + (rolos[k].clientHeight - cel) / 2}px)`; });
    }
    function alavanca() {
      return new Promise(ok => {
        const seq = [1, 2, 3, 4, 5, 6, 1]; let i = 0;
        const t = setInterval(() => { alav.src = A + `alavanca_0${seq[i]}.png`; if (++i >= seq.length) { clearInterval(t); ok(); } }, RM.matches ? 20 : 70);
      });
    }
    function sortear() { const tot = PESOS.reduce((a, b) => a + b, 0); let x = Math.random() * tot; for (let i = 0; i < N; i++) { x -= PESOS[i]; if (x < 0) return i; } return N - 1; }
    function girar(res) {
      const fim = fitas.map((f, k) => new Promise(ok => {
        const base = (rolos[k].clientHeight - cel) / 2, alvo = res[k] + N * (VOLTAS + (k > 0 ? 1 : 0)) - (k === 2 ? 0 : 0);
        const dur = RM.matches ? 200 : 1100 + k * 450;
        rolos[k].classList.add('gira');
        f.style.transition = `transform ${dur}ms cubic-bezier(.15,.6,.25,1)`;
        f.style.transform = `translateY(${-alvo * cel + base}px)`;
        setTimeout(() => { rolos[k].classList.remove('gira'); f.style.transition = 'none'; pos[k] = res[k]; f.style.transform = `translateY(${-(res[k] + N) * cel + base}px)`; ok(); }, dur + 30);
      }));
      return Promise.all(fim).then(() => res);
    }
    function moedas(qtd) {
      if (RM.matches) qtd = Math.min(qtd, 4);
      const fr = fx.getBoundingClientRect(), mr = el.getBoundingClientRect();
      const ox = mr.left - fr.left + mr.width * BOCA.x / W, oy = mr.top - fr.top + mr.height * BOCA.y / H, chao = mr.bottom - fr.top;
      const ms = [];
      for (let i = 0; i < qtd; i++) {
        const m = document.createElement('img'); m.className = 'cn-moeda'; m.alt = ''; m.src = A + 'moeda_giro_01.png'; fx.append(m);
        ms.push({ m, x: ox + (Math.random() - .5) * mr.width * BOCA.w / W * .6, y: oy, vx: (Math.random() - .5) * 7, vy: -2 - Math.random() * 7, f: Math.random() * 9 | 0, t: i * 3, vida: 0, chao: chao - mr.width * .06 - Math.random() * 6 });
      }
      let raf; const passo = () => {
        let vivas = 0;
        for (const c of ms) {
          if (c.t-- > 0) { c.m.style.opacity = 0; vivas++; continue; }
          c.vida++; c.vy += .45; c.x += c.vx; c.y += c.vy;
          if (c.y > c.chao) { c.y = c.chao; c.vy *= -.35; c.vx *= .7; if (Math.abs(c.vy) < 1) c.vy = 0; }
          if (c.vida % 3 === 0) c.f = (c.f + 1) % 9;
          const op = c.vida > 70 ? Math.max(0, 1 - (c.vida - 70) / 25) : 1;
          c.m.src = A + `moeda_giro_0${c.f + 1}.png`; c.m.style.opacity = op;
          c.m.style.transform = `translate(${c.x - fx.clientWidth * .045}px,${c.y - fx.clientWidth * .045}px)`;
          if (op > 0) vivas++; else if (c.m.isConnected) c.m.remove();
        }
        if (vivas) raf = requestAnimationFrame(passo); else ms.forEach(c => c.m.remove());
      };
      raf = requestAnimationFrame(passo);
    }
    function brilho() {
      if (RM.matches || document.hidden) return;
      const b = document.createElement('img'); b.className = 'cn-brilho'; b.alt = ''; b.src = A + (Math.random() < .5 ? 'efeito_brilho.png' : 'efeito_faiscas.png');
      b.style.left = (20 + Math.random() * 60) + '%'; b.style.top = (55 + Math.random() * 25) + '%'; fx.append(b); setTimeout(() => b.remove(), 1200);
    }
    function aviso(txt, ouro) { const t = document.createElement('div'); t.className = 'cn-toast' + (ouro ? ' ouro' : ''); t.textContent = txt; el.append(t); setTimeout(() => t.remove(), 2500); }
    const fmt = n => Number(n).toLocaleString('pt-BR');
    async function atualizarPote() {
      const C = window.LUMI_CASSINO; if (!TEM_JACK || !C || !C.logado()) { pote.hidden = true; return; }
      try { const e = await C.estado(); pote.hidden = false; pote.textContent = 'JACKPOT ' + fmt(e.pote); } catch (x) {}
    }
    function jackpot() {
      el.classList.add('ganhou'); setTimeout(() => el.classList.remove('ganhou'), 1200);
      const r = document.createElement('img'); r.className = 'cn-raios'; r.src = A + 'efeito_anel.png'; r.alt = '';
      const j = document.createElement('img'); j.className = 'cn-jack'; j.src = A + 'placa_jackpot.png'; j.alt = 'Jackpot!';
      el.append(r, j); setTimeout(() => { r.remove(); j.remove(); }, 2700);
    }
    async function jogar(auto) {
      if (jogando) { if (!auto && autoAtual) pendente = true; return; } jogando = true; autoAtual = !!auto; ultimo = Date.now();
      if (!cel) montar();
      const C = window.LUMI_CASSINO, online = !auto && C && C.logado();
      try {
        let srv = null;
        if (online) { try { srv = await C.girar(MAQ); } catch (x) { aviso(x.message); return; } }
        await alavanca();
        let res = srv ? srv.simbolos : [sortear(), sortear(), sortear()];
        if (!srv) while (res[0] === res[1] && res[1] === res[2]) res = [sortear(), sortear(), sortear()].map((v, k) => k === 2 ? (v + 1) % N : v); // fora da conta, nunca simula prêmio
        await girar(res);
        if (srv) {
          if (srv.jackpot) { jackpot(); moedas(40); aviso('JACKPOT! +' + fmt(srv.premio) + ' fichas', true); }
          else if (srv.premio > 0) { moedas(12); aviso('3 iguais! +' + fmt(srv.premio) + ' fichas', true); }
          if (TEM_JACK) { pote.hidden = false; pote.textContent = 'JACKPOT ' + fmt(srv.pote); }
          el.setAttribute('aria-label', `Caça-níquel: ${srv.jackpot ? 'JACKPOT!' : srv.premio ? '3 iguais' : 'sem prêmio'}. Suas fichas: ${fmt(srv.fichas)}. Toque para jogar`);
        } else if (!auto) aviso('Entre na sua conta para ganhar fichas');
      } finally { jogando = false; autoAtual = false; if (pendente) { pendente = false; setTimeout(() => jogar(false), 50); } }
    }
    // autonomia: brilhos e giro sozinho de vez em quando, só se estiver visível na tela
    const visivel = () => { if (el.hidden || document.hidden) return false; const r = el.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && r.width > 0; };
    setInterval(() => { if (visivel()) brilho(); }, 2600);
    setInterval(() => { if (visivel()) atualizarPote(); }, 20000); addEventListener('lumi:conectado', atualizarPote); setTimeout(atualizarPote, 1500);
    setInterval(() => { if (!RM.matches && visivel() && !jogando && Date.now() - ultimo > 25000 && Math.random() < .5) jogar(true); }, 9000);
    new ResizeObserver(() => { if (!jogando) montar(); }).observe(rolos[0]);
    return { jogar: () => jogar(false), montar };
  }
  window.LumiCacaNiquel = { criar };
})();
