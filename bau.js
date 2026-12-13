// prop_bau_tesouro_001 — baú do tesouro com contagem de 5 minutos.
// FECHADO (balão MM:SS) -> PRONTO (brilha, espera toque) -> ABERTO 5 s após a coleta confirmada -> FECHADO e novo ciclo.
// Com conta: tempo e prêmio controlados pelo servidor (lumi_bau_*), sem duplicar ao recarregar ou trocar de planeta.
// Sem conta (visitante): ciclo só no aparelho, sem prêmio.
(() => {
  const A = 'assets/bau/';
  const CICLO = 300000, ABERTO = 5000, KEY = 'lumi-bau-visitante';
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const CSS = `
  .bau{position:absolute;bottom:calc(var(--gy,16%) - 2.5%);width:min(30vmin,210px);aspect-ratio:1448/1086;transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .bau[hidden]{display:none}.bau img{display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
  .bau-img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:bottom}
  .bau-luz{position:absolute;left:8%;right:8%;top:10%;bottom:2%;border-radius:50%;background:radial-gradient(closest-side,#ffd84a88,#ffcf4000);opacity:0;pointer-events:none;will-change:opacity}
  .bau.pronto .bau-luz{animation:bauBrilho 1.6s ease-in-out infinite}
  .bau.fora,.bau.fora *{animation-play-state:paused!important}
  .bau-balao{position:absolute;left:50%;bottom:92%;width:78%;transform:translateX(-50%);pointer-events:none}
  .bau-balao[hidden]{display:none}.bau-balao img{width:100%}
  .bau-tempo{position:absolute;left:61%;top:44%;transform:translate(-50%,-50%);font:800 clamp(12px,3.6vmin,22px)/1 Rubik,system-ui,sans-serif;color:#4a2a10;font-variant-numeric:tabular-nums;letter-spacing:.02em}
  .bau-moedas{position:absolute;left:50%;bottom:45%;width:70%;transform:translateX(-50%);pointer-events:none;animation:bauMoedas 1.6s cubic-bezier(.2,.9,.3,1) forwards}
  .bau-toast{position:absolute;left:50%;bottom:118%;transform:translateX(-50%);white-space:nowrap;padding:5px 12px;border-radius:999px;background:#000c;color:#ffd84a;font:700 clamp(11px,2.8vmin,15px) Rubik,system-ui,sans-serif;pointer-events:none;animation:bauToast 2.2s ease-out forwards}
  @keyframes bauBrilho{0%,100%{opacity:0}50%{opacity:1}} /* só opacidade: roda na GPU, sem repintar */
  @keyframes bauMoedas{0%{opacity:0;transform:translate(-50%,30%) scale(.5)}35%{opacity:1;transform:translate(-50%,-25%) scale(1.05)}100%{opacity:0;transform:translate(-50%,-60%) scale(1)}}
  @keyframes bauToast{0%{opacity:0;transform:translate(-50%,8px)}15%{opacity:1;transform:translate(-50%,0)}80%{opacity:1}100%{opacity:0}}
  @media (prefers-reduced-motion:reduce){.bau.pronto .bau-luz,.bau-moedas{animation:none}}`;

  function criar(el) {
    if (!document.getElementById('bauCss')) { const st = document.createElement('style'); st.id = 'bauCss'; st.textContent = CSS; document.head.append(st); for (const f of ['02_pronto_brilhando', '03_aberto_com_moedas', 'premio_pronto', 'moedas_recompensa']) new Image().src = A + f + '.png'; }
    el.classList.add('bau'); el.setAttribute('role', 'button');
    el.innerHTML = `<div class="bau-balao"><img alt="" draggable="false"><span class="bau-tempo"></span></div><div class="bau-luz"></div><img class="bau-img" alt="" draggable="false">`;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => el.classList.toggle('fora', !es[es.length - 1].isIntersecting), { rootMargin: '80px' }).observe(el);
    const img = el.querySelector('.bau-img'), balao = el.querySelector('.bau-balao'), bImg = balao.querySelector('img'), tempo = el.querySelector('.bau-tempo');
    let disponivelEm = 0, fecharEm = 0, offset = 0, online = false, coletando = false, estadoAtual = '';
    const agora = () => Date.now() + offset;

    function salvarVisitante() { try { localStorage.setItem(KEY, JSON.stringify({ disponivelEm, fecharEm })); } catch (e) {} }
    function carregarVisitante() {
      let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
      if (d && d.disponivelEm) { disponivelEm = d.disponivelEm; fecharEm = d.fecharEm || 0; } else { disponivelEm = Date.now() + CICLO; fecharEm = 0; salvarVisitante(); }
    }
    async function sincronizar() {
      const B = window.LUMI_BAU; online = !!(B && B.logado());
      if (!online) { offset = 0; carregarVisitante(); return; }
      try { const s = await B.estado(); offset = new Date(s.agora).getTime() - Date.now(); disponivelEm = new Date(s.disponivel_em).getTime(); fecharEm = s.fechar_em ? new Date(s.fechar_em).getTime() : 0; } catch (e) {}
    }
    function mostrar(estado, seg) {
      if (estado !== estadoAtual) {
        estadoAtual = estado; el.classList.toggle('pronto', estado === 'pronto');
        img.src = A + (estado === 'pronto' ? '02_pronto_brilhando' : estado === 'aberto' ? '03_aberto_com_moedas' : '01_fechado') + '.png';
        balao.hidden = estado === 'aberto';
        bImg.src = A + (estado === 'pronto' ? 'premio_pronto' : 'balao_sem_numeros') + '.png';
        tempo.hidden = estado !== 'fechado';
        el.setAttribute('aria-label', estado === 'pronto' ? 'Baú do tesouro pronto: toque para coletar' : estado === 'aberto' ? 'Baú do tesouro aberto' : 'Baú do tesouro fechado');
      }
      if (estado === 'fechado') tempo.textContent = String(Math.floor(seg / 60)).padStart(2, '0') + ':' + String(seg % 60).padStart(2, '0');
    }
    function tick() {
      const t = agora();
      if (fecharEm) {
        if (t < fecharEm) return mostrar('aberto');
        disponivelEm = fecharEm + CICLO; fecharEm = 0; if (!online) salvarVisitante(); else sincronizar(); // fecha na hora, sem animação
      }
      const seg = Math.max(0, Math.ceil((disponivelEm - t) / 1000));
      mostrar(seg === 0 ? 'pronto' : 'fechado', seg);
    }
    function moedas() {
      if (RM.matches) return;
      const m = document.createElement('img'); m.className = 'bau-moedas'; m.alt = ''; m.src = A + 'moedas_recompensa.png'; el.append(m); setTimeout(() => m.remove(), 1700);
    }
    function aviso(txt) { const t = document.createElement('div'); t.className = 'bau-toast'; t.textContent = txt; el.append(t); setTimeout(() => t.remove(), 2300); }
    async function tocar() {
      if (coletando || estadoAtual !== 'pronto') return; // antes do tempo ou já aberto: toque não faz nada
      coletando = true;
      try {
        if (online) {
          const r = await window.LUMI_BAU.coletar();
          offset = new Date(r.agora).getTime() - Date.now(); fecharEm = new Date(r.fechar_em).getTime();
          const p = r.premio || {}; mostrar('aberto'); moedas();
          aviso(p.qtd ? `+${p.qtd} ${p.tipo === 'fichas' ? 'fichas' : p.tipo}` : 'Coletado!');
        } else {
          fecharEm = Date.now() + ABERTO; salvarVisitante(); mostrar('aberto'); moedas(); aviso('Entre na sua conta para ganhar prêmios');
        }
      } catch (e) { aviso(e.message); await sincronizar(); }
      finally { coletando = false; tick(); }
    }
    sincronizar().then(tick);
    setInterval(tick, 1000);
    addEventListener('lumi:conectado', () => sincronizar().then(tick));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar().then(tick); });
    return { tocar };
  }
  window.LumiBau = { criar };
})();
