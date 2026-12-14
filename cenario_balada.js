// Balada Noturna (pacote balada_noturna_v6_completa) — planeta 'balada'.
// Arte 941×1672 inteira na tela com "contain" (uma escala uniforme para fundo, efeitos, DJ, mesa e área de toque), centralizada,
// sobra preenchida com o reflexo das bordas (como Verdália). Ordem: fundo, efeitos (canvas), avatar do DJ, mesa frontal, jogadores, interface.
// palco_referencia e guia_dj NÃO são desenhados (só referência).
// Estado vem do servidor (balada.js → evento 'lumi-balada-estado'): DJ, faixa, tocando, posição, efeito, confete, revisão.
// Mesa: o dono vê Setar/Remover DJ; o DJ designado vê o painel de música; jogador comum não tem botão na mesa.
// Música: só o catálogo autorizado do servidor; cada um ativa o som (regra de autoplay); volume e mudo são locais.
(() => {
  const A = 'assets/cenario_balada/', PLANETA = 'balada', W0 = 941, H0 = 1672, MARGEM = '#12061f', FPS = 30;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const $ = id => document.getElementById(id);
  // avatar do DJ: mesmo canvas 1128×1394 do corpo; silhueta base (y 163..1392) escalada para 320 px de altura visual,
  // centro x536 → x470 e sola y1392 → y730 do cenário
  const DJ_K = 320 / (1392 - 163), DJ = { x: 470 - 536 * DJ_K, y: 730 - 1392 * DJ_K, w: 1128 * DJ_K, h: 1394 * DJ_K };
  const MODOS = { festa: { nome: 'Festa', nivel: 1, vel: 1, cor: null }, romantico: { nome: 'Romântico', nivel: .8, vel: .6, cor: [[255, 70, 170], [255, 186, 65]] },
    eletronico: { nome: 'Eletrônico', nivel: 1, vel: 1.6, cor: [[30, 177, 255], [245, 45, 230]] }, suave: { nome: 'Suave', nivel: .45, vel: .6, cor: null }, desligado: { nome: 'Desligado', nivel: 0, vel: .6, cor: null } };
  const RIT = { suave: 'Suave', livre: 'Livre', eletronica: 'Eletrônica' };

  let ativo = false, raiz = null, quadro = null, mundo = null, espelho = null, fundoImg = null, cv = null, ctx = null, djEl = null, telao = null;
  let mesaBtn = null, somBtn = null, ro = null, io = null, naTela = true, raf = 0, ultimo = -1e9;
  let est = null, offset = 0, palco = false, djChave = '';
  const audio = new Audio(); audio.preload = 'auto';
  let somLigado = false, volume = 0.7, mudo = false, ac = null, analyser = null, bins = null, faixaSrc = '';
  try { const v = JSON.parse(localStorage.getItem('lumi.balada.som') || '{}'); if (typeof v.volume === 'number') volume = Math.min(1, Math.max(0, v.volume)); mudo = !!v.mudo; } catch (e) {}
  const salvarSom = () => { try { localStorage.setItem('lumi.balada.som', JSON.stringify({ volume, mudo })); } catch (e) {} };

  // ---------- layout contain + margens refletidas
  function medir() {
    if (!raiz || !quadro) return;
    const a = raiz.clientWidth, b = raiz.clientHeight; if (!a || !b) return;
    const s = Math.min(a / W0, b / H0), dw = W0 * s, dh = H0 * s;
    const z = window.BALADA_MANIFESTO.walkZonePolygon, yChao = (Math.min(...z.map(q => q[1])) + Math.max(...z.map(q => q[1]))) / 2;
    const gy = parseFloat(getComputedStyle(raiz.parentElement).getPropertyValue('--gy')) || 16;
    const x = (a - dw) / 2, y = Math.max(0, Math.min(b - dh, b * (1 - gy / 100) - yChao * s));
    Object.assign(quadro.style, { left: x.toFixed(1) + 'px', top: y.toFixed(1) + 'px', width: dw.toFixed(1) + 'px', height: dh.toFixed(1) + 'px' });
    mundo.style.transform = `scale(${s})`;
    if (mesaBtn) { const [hx, hy, hw, hh] = window.BALADA_MANIFESTO.djHitbox; Object.assign(mesaBtn.style, { left: (x + hx * s) + 'px', top: (y + hy * s) + 'px', width: (hw * s) + 'px', height: (hh * s) + 'px' }); }
    margens(a, b, s, x, y, dw, dh);
  }
  let urlMargem = '', geraMargem = 0;
  function margens(a, b, s, x, y, dw, dh) {
    const im = fundoImg, dpr = Math.min(devicePixelRatio || 1, 2), vez = ++geraMargem;
    espelho.width = Math.max(1, Math.round(a * dpr)); espelho.height = Math.max(1, Math.round(b * dpr));
    const c = espelho.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = MARGEM; c.fillRect(0, 0, a, b);
    if (!im || !im.complete || !im.naturalWidth) return;
    const cima = y, baixo = b - y - dh, lado = x;
    if (cima > 0) { const t = Math.min(80, Math.max(1, cima / s)); c.save(); c.translate(x, y); c.scale(1, -1); c.drawImage(im, 0, 0, W0, t, 0, 0, dw, cima); c.restore(); }
    if (baixo > 0) { const t = Math.min(80, Math.max(1, baixo / s)); c.save(); c.translate(x, y + dh); c.scale(1, -1); c.drawImage(im, 0, H0 - t, W0, t, 0, -baixo, dw, baixo); c.restore(); }
    if (lado > 0) {
      const t = Math.min(80, Math.max(1, lado / s));
      c.save(); c.translate(x, y); c.scale(-1, 1); c.drawImage(im, 0, 0, t, H0, 0, 0, lado, dh); c.restore();
      c.save(); c.translate(x + dw, y); c.scale(-1, 1); c.drawImage(im, W0 - t, 0, t, H0, -lado, 0, lado, dh); c.restore();
    }
    espelho.toBlob(bl => {
      if (!bl || vez !== geraMargem || !raiz) return;
      const u = URL.createObjectURL(bl); raiz.style.backgroundImage = `url("${u}")`; raiz.style.backgroundSize = '100% 100%';
      if (urlMargem) URL.revokeObjectURL(urlMargem); urlMargem = u;
    });
  }

  // ---------- efeitos (mesma lógica do balada.mjs v6: luz do palco, globo, reflexos na pista, equalizador; tudo suavizado no tempo)
  let fase = 0, velS = 1, nivelS = 0, forcaS = .35, ultimoMs = 0, confetes = [], confeteVisto = 0;
  const cores = [[30, 177, 255], [245, 45, 230], [30, 177, 255], [245, 45, 230]];
  function brilho(x, y, rx, ry, cor, alfa) { ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${cor},${alfa})`); g.addColorStop(1, `rgba(${cor},0)`); ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); }
  function pintar(ms) {
    ctx.clearRect(0, 0, W0, H0);
    const m = MODOS[est && est.efeito] || MODOS.festa, dt = ultimoMs ? Math.min(.1, (ms - ultimoMs) / 1000) : 0; ultimoMs = ms;
    const mistura = 1 - Math.exp(-dt / .25);
    velS += (m.vel - velS) * mistura; fase += dt * velS; nivelS += (m.nivel - nivelS) * mistura;
    const k = nivelS;
    if (k > .002) {
      const t = fase; let forca = .35 + .15 * Math.sin(t * 1.7);
      if (analyser && !audio.paused) { analyser.getByteFrequencyData(bins); let s = 0; for (let i = 2; i < 20; i++) s += bins[i]; forca = .2 + s / (18 * 255) * .65; }
      forcaS += (forca - forcaS) * mistura; forca = forcaS;
      const [ca, cb] = m.cor || [[38, 180, 255], [255, 24, 208]];
      ctx.save(); ctx.beginPath(); ctx.ellipse(470, 950, 235, 71, 0, 0, Math.PI * 2); ctx.clip();
      for (let i = 0; i < 5; i++) { const q = t * .55 + i * 1.26; brilho(470 + Math.cos(q) * 160, 950 + Math.sin(q) * 45, 82, 32, (i % 2 ? ca : cb).join(','), (.1 + forca * .19) * k); }
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.arc(470, 199, 65, 0, Math.PI * 2); ctx.clip();
      for (let i = 0; i < 6; i++) { const q = t * .8 + i * 1.05; brilho(470 + Math.sin(q) * 49, 199 + Math.cos(q + i) * 38, 20, 12, i % 2 ? '72,228,255' : '255,138,243', (.12 + forca * .23) * k); }
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(260, 216, 420, 366); ctx.clip();
      for (let i = 0; i < 4; i++) {
        const x = [270, 348, 589, 668][i], y = [211, 227, 227, 211][i], fim = 470 + Math.sin(t * .7 + i * 1.6) * 175;
        const alvo = m.cor ? m.cor[i % 2] : (i % 2 ? [245, 45, 230] : [30, 177, 255]);
        cores[i] = cores[i].map((v, j) => v + (alvo[j] - v) * mistura); const c = cores[i].map(Math.round).join(',');
        const g = ctx.createLinearGradient(x, y, fim, 580); g.addColorStop(0, `rgba(${c},${.21 * k})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(fim - 42, 580); ctx.lineTo(fim + 42, 580); ctx.lineTo(x + 3, y); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(405, 383, 130, 195); ctx.clip();
      for (let i = 0; i < 12; i++) {
        const amp = analyser && !audio.paused ? bins[3 + i * 3] / 255 : .18 + .15 * Math.sin(t * 2.1 + i * .7), n = Math.round(2 + amp * 15);
        ctx.fillStyle = `rgba(${i < 6 ? '30,210,255' : '247,40,220'},${(.16 + forca * .35) * k})`;
        for (let j = 0; j < n; j++) ctx.fillRect(407 + i * 10, 575 - j * 9, 7, 6);
      }
      ctx.restore();
      for (const x of [217, 725]) for (const y of [511, 614]) brilho(x, y, 28, 28, '255,37,227', forca * .19 * k);
    }
    // confete do DJ (programático; some sozinho)
    if (confetes.length) {
      const vivos = [];
      for (const c of confetes) { c.v += 260 * dt; c.x += c.vx * dt; c.y += c.v * dt; c.r += c.vr * dt; c.vida -= dt;
        if (c.vida > 0 && c.y < H0) { vivos.push(c); ctx.save(); ctx.globalAlpha = Math.min(1, c.vida); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.cor; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); } }
      confetes = vivos;
    }
  }
  function soltarConfete() {
    if (RM.matches) return; const cs = ['#ff4fd8', '#4fd2ff', '#ffd34f', '#ffffff', '#b86bff'];
    for (let i = 0; i < 90; i++) confetes.push({ x: 200 + Math.random() * 541, y: 120 + Math.random() * 80, vx: (Math.random() - .5) * 160, v: -120 - Math.random() * 160, r: Math.random() * 6, vr: (Math.random() - .5) * 10, vida: 2.6 + Math.random(), cor: cs[i % cs.length] });
  }
  function loop(ms) {
    raf = 0; if (!ativo || !naTela || document.hidden) return;
    if (ms - ultimo >= 1000 / FPS - 1) { ultimo = ms; pintar(ms); }
    raf = requestAnimationFrame(loop);
  }
  const retomar = () => { if (!ativo) return; if (RM.matches) { ultimoMs = 0; pintar(performance.now()); return; } if (!raf && naTela && !document.hidden) { ultimoMs = 0; raf = requestAnimationFrame(loop); } };

  // ---------- DJ no palco (avatar real equipado: o meu, ou o visual público do DJ salvo pelo servidor)
  // teletransporte pista <-> mesa (o meu personagem): some num feixe de luz num lugar e aparece no outro
  let euPalco = null, tpVez = 0, tpAndando = false, palcoVis = false; // palcoVis: visitante na mesa, vale também depois de voltar à festa ao vivo
  function feixeTp(el) {
    const pg = $('pg-mundo'); if (!el || !pg) return;
    const r = el.getBoundingClientRect(), b = pg.getBoundingClientRect(); if (!r.width || !r.height) return;
    const f = document.createElement('div'); f.className = 'bn-tp'; f.setAttribute('aria-hidden', 'true');
    Object.assign(f.style, { left: (r.left - b.left + r.width / 2).toFixed(1) + 'px', top: (r.top - b.top - r.height * .12).toFixed(1) + 'px', width: Math.max(36, r.width * .42).toFixed(1) + 'px', height: (r.height * 1.12).toFixed(1) + 'px' });
    for (let i = 0; i < 12; i++) { const p = document.createElement('i'); p.style.left = (10 + Math.random() * 80).toFixed(1) + '%'; p.style.animationDelay = (Math.random() * .5).toFixed(2) + 's'; f.append(p); }
    pg.insertBefore(f, $('mSala') || null);
    f.animate([{ opacity: 0, transform: 'translateX(-50%) scaleY(0)' }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)', offset: .35 }, { opacity: 1, transform: 'translateX(-50%) scaleY(1)', offset: .7 }, { opacity: 0, transform: 'translateX(-50%) scaleX(.15) scaleY(1)' }], { duration: 1150, easing: 'ease-in-out', fill: 'forwards' }).finished.catch(() => {}).then(() => f.remove());
  }
  function tpSai(el) {
    feixeTp(el);
    const a = el.animate([{ opacity: 1, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(2.6) saturate(.4)', offset: .45 }, { opacity: 0, filter: 'brightness(4) saturate(.2) blur(3px)' }], { duration: 650, easing: 'ease-in', fill: 'forwards' });
    return a.finished.catch(() => {}).then(() => a);
  }
  function tpEntra(el) {
    el.style.opacity = ''; feixeTp(el);
    el.animate([{ opacity: 0, filter: 'brightness(4) saturate(.2) blur(3px)' }, { opacity: 1, filter: 'brightness(2.2) saturate(.6)', offset: .5 }, { opacity: 1, filter: 'brightness(1)' }], { duration: 700, easing: 'ease-out' });
  }
  function desenharDJ() {
    if (!djEl) return;
    const fixo = !local && palcoVis && visitante(); // voltou à festa ao vivo: só a tela muda, o personagem continua na mesa
    const no = fixo || (est && est.dj_palco), eu = fixo || (no && est && est.sou_dj);
    const chave = no ? (eu ? 'eu:' + JSON.stringify(window.__arm && __arm.danca ? __arm.danca() : null) : 'dj:' + JSON.stringify(est.dj_visual) + est.dj) : '';
    const souEu = !!eu, pg = $('pg-mundo'), heroi = $('mHero');
    const tp = euPalco !== null && souEu !== euPalco && !!heroi && !RM.matches; euPalco = souEu;
    const pinta = () => {
      if (!djEl || chave === djChave) return; djChave = chave;
      if (!no || !window.__arm) { djEl.innerHTML = ''; return; }
      djEl.innerHTML = eu ? __arm.heroi() : (__arm.figuraV4 ? __arm.figuraV4(est.dj_visual, est.dj) : __arm.figura([], est.dj));
      const sv = djEl.querySelector('svg'); if (sv) { sv.setAttribute('width', DJ.w); sv.setAttribute('height', DJ.h); sv.querySelector('ellipse')?.remove(); }
    };
    if (!tp) { if (!tpAndando) pg.classList.toggle('bal-dj-palco', souEu); pinta(); return; }
    const vez = ++tpVez, fim = () => { if (vez === tpVez) tpAndando = false; }; tpAndando = true;
    if (souEu) { // sobe: some da pista e aparece atrás da mesa
      pinta(); djEl.style.opacity = '0';
      tpSai(heroi).then(a => { if (vez === tpVez && djEl) { pg.classList.add('bal-dj-palco'); tpEntra(djEl); } a.cancel(); fim(); });
    } else { // desce: some da mesa e volta à pista
      const d = djEl;
      tpSai(d).then(a => { if (vez === tpVez && djEl === d) { pinta(); pg.classList.remove('bal-dj-palco'); tpEntra(heroi); } a.cancel(); d.style.opacity = ''; fim(); });
    }
  }
  // telão só com o DJ atrás da mesa: desceu do palco ou saiu da balada, o nome dele e a música somem; voltou, aparecem de novo
  function desenharTelao() {
    if (!telao) return;
    const naMesa = !!(est && est.dj_palco) || (!local && palcoVis && visitante()), dj = est && est.dj, f = est && est.faixa;
    const mostra = naMesa && !!(dj || local);
    if (telao.hidden === mostra) { telao.hidden = !mostra; if (mostra && !RM.matches) telao.animate([{ opacity: 0, transform: 'translateX(-50%) scale(.9)' }, { opacity: 1, transform: 'translateX(-50%) scale(1)' }], { duration: 350, easing: 'ease-out' }); }
    // texto como texto (nunca HTML)
    telao.textContent = mostra ? `🎧 ${local || !dj ? 'Você é o DJ' : 'DJ @' + dj}${f ? ' · ♪ ' + f.nome + (est.tocando ? '' : ' (pausa)') : ''}` : '';
  }

  // ---------- som sincronizado pelo relógio do servidor
  function posAlvo() {
    const f = est && est.faixa; if (!f) return 0;
    let p = est.posicao_seg || 0;
    if (est.tocando && est.faixa_em_ms) p += (Date.now() + offset - est.faixa_em_ms) / 1000;
    return f.repetir ? ((p % f.duracao) + f.duracao) % f.duracao : Math.min(Math.max(0, p), f.duracao);
  }
  function aplicarVolume() { audio.volume = volume; audio.muted = mudo; }
  function abafarTema(on) { if (window.__musicaAbafada !== on) { window.__musicaAbafada = on; if (typeof mApply === 'function') try { mApply(); } catch (e) {} } }
  function sincronizar() {
    const f = est && est.faixa, toca = ativo && somLigado && f && est.tocando;
    if (!toca) { if (!audio.paused) audio.pause(); abafarTema(ativo && somLigado && !!(f && est.tocando)); atualizarSomBtn(); return; }
    if (faixaSrc !== f.arquivo) { faixaSrc = f.arquivo; audio.src = f.arquivo; }
    audio.loop = !!f.repetir; aplicarVolume();
    const alvo = posAlvo();
    if (alvo >= f.duracao - .05 && !f.repetir) { if (!audio.paused) audio.pause(); atualizarSomBtn(); return; }
    let d = Math.abs((audio.currentTime || 0) - alvo); if (f.repetir) d = Math.min(d, f.duracao - d);
    if (d > .35 && audio.readyState >= 1) try { audio.currentTime = alvo; } catch (e) {}
    if (audio.paused) audio.play().catch(() => { somLigado = false; atualizarSomBtn(); });
    abafarTema(true); atualizarSomBtn();
  }
  audio.addEventListener('loadedmetadata', () => sincronizar());
  async function ligarSom() {
    somLigado = true;
    try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); analyser = ac.createAnalyser(); analyser.fftSize = 256; analyser.smoothingTimeConstant = .82; bins = new Uint8Array(analyser.frequencyBinCount); ac.createMediaElementSource(audio).connect(analyser); analyser.connect(ac.destination); } await ac.resume(); } catch (e) { analyser = null; }
    sincronizar();
  }
  function atualizarSomBtn() {
    if (!somBtn) return; const f = est && est.faixa, toca = f && est.tocando;
    somBtn.hidden = !ativo || !toca;
    somBtn.textContent = !somLigado ? '🔈 Ativar som' : mudo ? '🔇 Som da balada' : '🔊 Som da balada';
    somBtn.setAttribute('aria-pressed', String(somLigado && !mudo));
  }

  // ---------- interface: mesa (dono / DJ), som local
  function css() {
    if ($('bnCss')) return;
    const st = document.createElement('style'); st.id = 'bnCss';
    st.textContent = `#pg-mundo.bal-dj-palco #mStage{visibility:hidden}
.bn-tp{position:absolute;z-index:6;pointer-events:none;transform:translateX(-50%);transform-origin:50% 100%;border-radius:999px 999px 40% 40%;background:linear-gradient(to top,#fff,#ffc6f5e6 12%,#ff6ae699 45%,#79faff44 80%,transparent);box-shadow:0 0 28px #ff6ae6aa,0 0 70px #79faff66;mix-blend-mode:screen}
.bn-tp::after{content:"";position:absolute;left:50%;bottom:-6%;width:170%;height:12%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,#fff,#ff6ae6aa 55%,transparent)}
.bn-tp i{position:absolute;bottom:0;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 6px #79faff;opacity:0;animation:bnTpSobe .8s ease-out forwards}
@keyframes bnTpSobe{0%{bottom:0;opacity:0}20%{opacity:1}100%{bottom:100%;opacity:0}}
@media (prefers-reduced-motion:reduce){.bn-tp{display:none}}
.bn-mesa{position:absolute;z-index:6;background:transparent;border:0;border-radius:14px;cursor:pointer;padding:0}.bn-mesa:focus-visible{outline:2px solid #79faff}.bn-mesa[hidden]{display:none}
.bn-mesa span{position:absolute;left:50%;bottom:-6px;transform:translate(-50%,100%);white-space:nowrap;background:#190e35dd;border:1px solid #d77fff;border-radius:99px;padding:4px 10px;color:#fff;font:600 12px/1.2 system-ui}
.bn-telao{position:absolute;left:470px;top:858px;transform:translateX(-50%);max-width:640px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:10px 22px;border-radius:99px;background:#140a2bcc;border:2px solid #d77fff;color:#fff;font:700 26px/1.2 system-ui;text-shadow:0 0 10px #ff5fe0}.bn-telao[hidden]{display:none}
.bn-som{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom));z-index:39;height:44px;padding:0 16px;border-radius:22px;border:1.5px solid var(--line);background:var(--card);color:var(--ink);font:700 14px/1 inherit;cursor:pointer}.bn-som[hidden]{display:none}
.bn-dlg{border:1px solid #a658dc;border-radius:20px;background:#1b1231;color:#fff;width:min(94vw,400px);max-height:86dvh;overflow:auto;padding:18px}.bn-dlg::backdrop{background:#090415aa}
.bn-dlg h2{margin:0 0 6px;font-size:20px}.bn-dlg h3{margin:14px 0 6px;font-size:14px;color:#e2c8ff}.bn-dlg p{margin:4px 0;color:#d4c8e7;font-size:13px}
.bn-dlg button{min-height:44px;border-radius:12px;border:1.5px solid #8850bd;background:#442368;color:#fff;font:600 14px/1.1 inherit;cursor:pointer;padding:0 12px}.bn-dlg button:disabled{opacity:.4;cursor:default}
.bn-dlg button[aria-pressed=true]{background:linear-gradient(90deg,#7b2ff7,#f107a3);border-color:transparent}
.bn-lin{display:flex;flex-wrap:wrap;gap:6px}.bn-lin>*{flex:1 1 auto}.bn-dlg input[type=text]{flex:3 1 140px;min-height:44px;border-radius:10px;border:1px solid #8862b4;background:#291943;color:#fff;padding:0 10px}
.bn-dlg input[type=range]{width:100%;accent-color:#cc62fc}.bn-faixas{display:grid;gap:6px}.bn-faixas button{text-align:left}
.bn-err{color:#ffb4c8!important;min-height:1.2em}.bn-x{float:right;min-height:36px!important;width:36px;padding:0!important}`;
    document.head.append(st);
  }
  function dialogos() {
    if ($('bnGerir')) return;
    const g = document.createElement('dialog'); g.className = 'bn-dlg'; g.id = 'bnGerir';
    g.innerHTML = `<button class="bn-x" data-fecha aria-label="Fechar">✕</button><h2>Mesa de DJ</h2><p>Só você, dono, escolhe o DJ. Um DJ por vez.</p><p id="bnGerSit" role="status"></p>
<div class="bn-lin"><input type="text" id="bnGerNome" placeholder="@usuário ou nome do jogador" aria-label="Jogador para ser DJ" autocomplete="off"><button id="bnGerSetar">Setar DJ</button></div>
<div class="bn-lin" style="margin-top:6px"><button id="bnGerRemover">Remover DJ</button><button id="bnGerPainel" hidden>Painel de música</button></div><p class="bn-err" id="bnGerErro" role="alert"></p>`;
    const p = document.createElement('dialog'); p.className = 'bn-dlg'; p.id = 'bnPainel';
    p.innerHTML = `<button class="bn-x" data-fecha aria-label="Fechar">✕</button><h2>Painel do DJ</h2><p id="bnPSit" role="status"></p><p id="bnLocal" hidden style="padding:8px 10px;border-radius:12px;background:#ffcf4a18;border:1px solid #ffcf4a55;color:#ffe6a0">🎧 Modo visitante: o que você muda aqui vale só na sua tela. Entre na conta para comandar a festa de todos.</p><div class="bn-lin" id="bnLocalSair" hidden style="margin-bottom:6px"><button id="bnAoVivo">Voltar à festa ao vivo</button></div>
<div class="bn-lin"><button id="bnPalco" aria-pressed="false">Subir ao palco</button><button id="bnGerirAbre" hidden>Gerenciar DJ</button></div>
<h3>Músicas (catálogo autorizado)</h3><div class="bn-faixas" id="bnFaixas"></div>
<div class="bn-lin" style="margin-top:6px"><button id="bnAnt">⏮</button><button id="bnTocar">▶ Tocar</button><button id="bnProx">⏭</button></div>
<label><p>Posição</p><input type="range" id="bnPos" min="0" max="1000" value="0" aria-label="Posição da faixa"></label>
<h3>Efeitos da festa</h3><div class="bn-lin" id="bnEfeitos">${Object.entries(MODOS).map(([k, v]) => `<button data-efeito="${k}">${v.nome}</button>`).join('')}</div>
<div class="bn-lin" style="margin-top:6px"><button id="bnConfete">🎉 Confete</button></div>
<h3>Dança coletiva</h3><div class="bn-lin" id="bnRitmos">${Object.entries(RIT).map(([k, v]) => `<button data-ritmo="${k}">${v}</button>`).join('')}</div>
<div class="bn-lin" style="margin-top:6px"><button id="bnParar">Parar a dança</button></div>
<h3>Seu volume</h3><input type="range" id="bnVolP" min="0" max="1" step=".01" aria-label="Volume local"><p class="bn-err" id="bnPErro" role="alert"></p>`;
    const s = document.createElement('dialog'); s.className = 'bn-dlg'; s.id = 'bnSom';
    s.innerHTML = `<button class="bn-x" data-fecha aria-label="Fechar">✕</button><h2>Som da balada</h2><p>Volume e mudo valem só para você.</p>
<input type="range" id="bnVol" min="0" max="1" step=".01" aria-label="Volume"><div class="bn-lin" style="margin-top:8px"><button id="bnMudo"></button></div>`;
    document.body.append(g, p, s);
    for (const d of [g, p, s]) d.addEventListener('click', e => { if (e.target.closest('[data-fecha]')) d.close(); });
    const acao = (erro, f) => async () => { $(erro).textContent = ''; try { const r = await f(); aplicarEstado(r); } catch (e) { $(erro).textContent = e.message; } };
    $('bnGerSetar').onclick = acao('bnGerErro', () => { const n = $('bnGerNome').value.trim(); if (!n) throw new Error('Digite o @usuário do jogador.'); return LUMI_BALADA.dj(PLANETA, n); });
    $('bnGerRemover').onclick = acao('bnGerErro', () => LUMI_BALADA.dj(PLANETA, ''));
    $('bnGerPainel').onclick = () => { g.close(); abrirPainel(); };
    // dono que ainda não é o DJ: vira o DJ e sobe ao palco num toque
    $('bnPalco').onclick = acao('bnPErro', async () => { if (local) { palco = palcoVis = !palco; return localMuda({ dj_palco: palco }); } if (!est.sou_dj) { if (!est.dono) throw new Error('Só o DJ sobe ao palco.'); await LUMI_BALADA.dj(PLANETA, '!eu'); palco = true; } else palco = !palco; return LUMI_BALADA.presenca(PLANETA, palco, visualDJ()); });
    $('bnAoVivo').onclick = () => { $('bnPainel').close(); sairLocal(); };
    $('bnGerirAbre').onclick = () => { $('bnPainel').close(); $('bnGerErro').textContent = ''; uiGerir(); $('bnGerir').showModal(); };
    $('bnFaixas').onclick = e => { const b = e.target.closest('[data-faixa]'); if (b) acao('bnPErro', () => M.mesa('faixa', { faixa: b.dataset.faixa }))(); };
    $('bnTocar').onclick = acao('bnPErro', () => M.mesa(est && est.tocando ? 'pausar' : 'tocar'));
    const pular = d => acao('bnPErro', () => { const fx = est.faixas || []; if (!fx.length) throw new Error('Catálogo vazio.'); const i = fx.findIndex(f => est.faixa && f.id === est.faixa.id); return M.mesa('faixa', { faixa: fx[((i < 0 ? 0 : i + d) % fx.length + fx.length) % fx.length].id }); });
    $('bnAnt').onclick = pular(-1); $('bnProx').onclick = pular(1);
    $('bnPos').onchange = acao('bnPErro', () => M.mesa('buscar', { pos: (est.faixa ? est.faixa.duracao : 0) * $('bnPos').value / 1000 }));
    $('bnEfeitos').onclick = e => { const b = e.target.closest('[data-efeito]'); if (b) acao('bnPErro', () => M.mesa('efeito', { efeito: b.dataset.efeito }))(); };
    $('bnConfete').onclick = acao('bnPErro', () => M.mesa('confete'));
    $('bnRitmos').onclick = e => { const b = e.target.closest('[data-ritmo]'); if (b) acao('bnPErro', () => M.ligar(b.dataset.ritmo))(); };
    $('bnParar').onclick = acao('bnPErro', () => M.desligar());
    const vol = e => { volume = +e.target.value; if (volume > 0) mudo = false; aplicarVolume(); salvarSom(); uiSom(); };
    $('bnVol').oninput = vol; $('bnVolP').oninput = vol;
    $('bnMudo').onclick = () => { mudo = !mudo; aplicarVolume(); salvarSom(); uiSom(); atualizarSomBtn(); };
  }
  function uiSom() { if (!$('bnVol')) return; $('bnVol').value = volume; $('bnVolP').value = volume; $('bnMudo').textContent = mudo ? '🔇 Sem som (tocar para ligar)' : '🔊 Com som (tocar para silenciar)'; }
  function abrirPainel() { $('bnPErro').textContent = ''; uiPainel(); uiSom(); $('bnPainel').showModal(); if (!somLigado) ligarSom(); }
  function uiPainel() {
    if (!$('bnPainel') || !est) return;
    const f = est.faixa, pode = !!est.pode;
    $('bnLocal').hidden = $('bnLocalSair').hidden = !local;
    $('bnPSit').textContent = (local ? 'Você está na mesa.' : est.sou_dj ? 'Você é o DJ desta balada.' : est.dono ? `Você é o dono: a mesa é sua também.${est.dj ? ' DJ: @' + est.dj + '.' : ''}` : 'Painel indisponível: entre na balada como DJ.') + (f ? ` Tocando: ${f.nome}${est.tocando ? '' : ' (pausa)'}.` : ' Nenhuma faixa.');
    palco = !!(est.sou_dj && est.dj_palco); $('bnPalco').textContent = !est.sou_dj ? 'Ser o DJ e subir ao palco' : palco ? 'Descer do palco' : 'Subir ao palco'; $('bnPalco').setAttribute('aria-pressed', String(palco));
    $('bnGerirAbre').hidden = !est.dono || local;
    const fx = est.faixas || [], box = $('bnFaixas');
    const chave = JSON.stringify(fx.map(x => x.id)) + (f ? f.id : '');
    if (box.dataset.k !== chave) { box.dataset.k = chave; box.replaceChildren(...(fx.length ? fx.map(x => { const b = document.createElement('button'); b.dataset.faixa = x.id; b.textContent = '♪ ' + x.nome; b.setAttribute('aria-pressed', String(!!f && f.id === x.id)); return b; }) : [Object.assign(document.createElement('p'), { textContent: 'Catálogo vazio.' })])); }
    $('bnTocar').textContent = est.tocando ? '⏸ Pausar' : '▶ Tocar';
    if (document.activeElement !== $('bnPos')) $('bnPos').value = f ? Math.round(posAlvo() / f.duracao * 1000) : 0;
    for (const b of document.querySelectorAll('[data-efeito]')) b.setAttribute('aria-pressed', String(b.dataset.efeito === est.efeito));
    for (const b of document.querySelectorAll('[data-ritmo]')) b.setAttribute('aria-pressed', String(!!est.ativa && b.dataset.ritmo === est.ritmo));
    for (const b of $('bnPainel').querySelectorAll('button:not([data-fecha]):not(#bnGerirAbre)')) b.disabled = !pode;
    $('bnPos').disabled = !pode || !f; $('bnParar').disabled = !pode || !est.ativa;
  }
  function uiGerir() {
    if (!$('bnGerir') || !est) return;
    $('bnGerSit').textContent = est.dj ? `DJ atual: @${est.dj}${est.dj_presente ? ' (na balada)' : ' (fora da balada; a vaga continua reservada)'}` : 'Sem DJ designado.';
    $('bnGerRemover').disabled = !est.dj; $('bnGerPainel').hidden = !est.sou_dj;
  }
  function uiMesa() {
    if (!mesaBtn) return;
    const pode = !!(ativo && ((est && (est.dono || est.sou_dj)) || visitante()));
    mesaBtn.hidden = !pode; mesaBtn.querySelector('span').textContent = 'Mesa do DJ';
    if (!est) return; if (!pode) { for (const id of ['bnGerir', 'bnPainel']) if ($(id) && $(id).open) $(id).close(); return; }
    if (!est.dono && $('bnGerir') && $('bnGerir').open) $('bnGerir').close();
    if (!est.sou_dj && !est.dono && $('bnPainel') && $('bnPainel').open) $('bnPainel').close(); // DJ trocado/removido: acesso revogado na hora
    uiGerir(); uiPainel();
  }

  // ---------- modo visitante: a mesa funciona só na tela de quem está sem conta (não mexe na festa dos outros)
  let local = false;
  const visitante = () => !window.LUMI_EU;
  function localMuda(m) {
    const agora = Date.now() + offset;
    est = { ...est, ...m, agora_ms: agora, revisao: (est.revisao || 0) + 1 };
    if (window.LUMI_DANCA && LUMI_DANCA.local) LUMI_DANCA.local(est);
    return est;
  }
  function entrarLocal() {
    if (local) return; local = true;
    const base = est || {}, fx = base.faixas && base.faixas.length ? base.faixas : [{ id: 'tema_lumi_001', nome: 'Tema do Lumi', arquivo: 'audio/musica_tema_001.wav', duracao: 6.015375, repetir: true }];
    est = { ...base, dono: false, sou_dj: true, pode: true, dj: 'você', dj_presente: true, dj_palco: palcoVis, faixas: fx, efeito: base.efeito || 'festa', ativa: false, confete_ms: null, local: true };
    palco = palcoVis; localMuda({});
  }
  function sairLocal() {
    if (!local) return; local = false; est = null; djChave = null; // força redesenhar: sem isso a mesa vazia não limpava o personagem
    if (window.LUMI_DANCA && LUMI_DANCA.local) LUMI_DANCA.local(null); // volta à festa ao vivo (o estado do servidor chega em seguida)
    if (ativo) { desenharDJ(); desenharTelao(); uiMesa(); sincronizar(); }
  }
  const pos0 = () => posAlvo();
  const M = {
    mesa: async (acao, o = {}) => {
      if (!local) return LUMI_BALADA.mesa(PLANETA, acao, o);
      const agora = Date.now() + offset;
      if (acao === 'faixa') { const f = (est.faixas || []).find(x => x.id === o.faixa); if (!f) throw new Error('Faixa fora do catálogo.'); return localMuda({ faixa: f, posicao_seg: 0, faixa_em_ms: agora, tocando: true }); }
      if (!est.faixa && acao !== 'efeito' && acao !== 'confete') throw new Error('Escolha uma faixa.');
      if (acao === 'tocar') return localMuda({ posicao_seg: pos0(), faixa_em_ms: agora, tocando: true });
      if (acao === 'pausar') return localMuda({ posicao_seg: pos0(), faixa_em_ms: agora, tocando: false });
      if (acao === 'buscar') return localMuda({ posicao_seg: Math.max(0, Math.min(est.faixa.duracao, o.pos)), faixa_em_ms: agora });
      if (acao === 'efeito') return localMuda({ efeito: o.efeito });
      if (acao === 'confete') return localMuda({ confete_ms: agora });
      throw new Error('Comando inválido.');
    },
    ligar: async r => local ? localMuda({ ativa: true, inicio_ms: Date.now() + offset, ritmo: r }) : LUMI_BALADA.ligar(PLANETA, r),
    desligar: async () => local ? localMuda({ ativa: false }) : LUMI_BALADA.desligar(PLANETA),
  };

  // ---------- estado do servidor
  let revVista = -1;
  function aplicarEstado(r, off) {
    if (!r) return;
    if (typeof off === 'number') offset = off; else if (typeof r.agora_ms === 'number' && !r.local) offset = r.agora_ms - Date.now();
    if (!r.local && typeof r.revisao === 'number' && r.revisao < revVista && est && est.dj === r.dj) return; // revisão velha
    revVista = typeof r.revisao === 'number' ? r.revisao : revVista;
    const confAntes = est && est.confete_ms;
    est = r;
    if (ativo) {
      if (r.confete_ms && r.confete_ms !== confAntes && r.confete_ms !== confeteVisto && Date.now() + offset - r.confete_ms < 5000) { confeteVisto = r.confete_ms; soltarConfete(); retomar(); }
      desenharDJ(); desenharTelao(); uiMesa(); sincronizar();
    }
  }
  function visualDJ() { const ids = window.__arm && __arm.danca ? __arm.danca() : null; let pose = 'neutra'; try { pose = (JSON.parse(localStorage.getItem('armario-aparencia-salva') || '{}').basePose) || 'neutra'; } catch (e) {} return { itens: ids || [], pose }; }
  addEventListener('lumi-balada-estado', e => { if (local) return; if (e.detail && e.detail.planeta === PLANETA) aplicarEstado(e.detail.est, e.detail.offset); else if (ativo) { est = null; uiMesa(); sincronizar(); } });

  // ---------- montar / desmontar
  function montar() {
    const pg = $('pg-mundo'), ref = $('mDecoSvg') || $('mSky'), cfg = window.BALADA_MANIFESTO;
    if (!pg || !ref || !cfg) return false;
    css(); dialogos();
    raiz = document.createElement('div'); raiz.id = 'mCenarioBalada'; raiz.setAttribute('aria-hidden', 'true');
    raiz.style.cssText = `position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict;background:${MARGEM}`;
    quadro = document.createElement('div'); quadro.style.cssText = 'position:absolute;overflow:hidden';
    mundo = document.createElement('div'); mundo.style.cssText = `position:absolute;left:0;top:0;width:${W0}px;height:${H0}px;transform-origin:0 0`;
    fundoImg = new Image(); fundoImg.alt = ''; fundoImg.draggable = false; fundoImg.decoding = 'async'; fundoImg.src = A + 'cenario_fundo.png';
    fundoImg.style.cssText = `position:absolute;left:0;top:0;width:${W0}px;height:${H0}px`;
    cv = document.createElement('canvas'); cv.width = W0; cv.height = H0; cv.style.cssText = `position:absolute;left:0;top:0;width:${W0}px;height:${H0}px`; ctx = cv.getContext('2d');
    djEl = document.createElement('div'); djEl.style.cssText = `position:absolute;left:${DJ.x}px;top:${DJ.y}px;width:${DJ.w}px;height:${DJ.h}px`;
    const mesa = new Image(); mesa.alt = ''; mesa.draggable = false; mesa.decoding = 'async'; mesa.src = A + 'mesa_frontal.png'; mesa.style.cssText = fundoImg.style.cssText;
    telao = document.createElement('div'); telao.className = 'bn-telao'; telao.hidden = true;
    mundo.append(fundoImg, cv, djEl, mesa, telao); quadro.append(mundo); raiz.append(quadro); ref.after(raiz);
    espelho = document.createElement('canvas');
    fundoImg.addEventListener('load', medir, { once: true });
    // mesa: botão só para dono/DJ, acima dos personagens e abaixo do chat
    mesaBtn = document.createElement('button'); mesaBtn.className = 'bn-mesa'; mesaBtn.type = 'button'; mesaBtn.hidden = true; mesaBtn.setAttribute('aria-label', 'Mesa de DJ'); mesaBtn.innerHTML = '<span></span>';
    mesaBtn.onclick = e => { e.stopPropagation(); if (!est && !visitante()) return; if (visitante()) { entrarLocal(); aplicarEstado(est); } if (est && (est.dono || est.sou_dj)) abrirPainel(); }; // dono e DJ abrem direto o painel
    somBtn = document.createElement('button'); somBtn.className = 'bn-som'; somBtn.type = 'button'; somBtn.hidden = true;
    somBtn.onclick = e => { e.stopPropagation(); if (!somLigado) ligarSom(); else { uiSom(); $('bnSom').showModal(); } };
    const sala = $('mSala'); pg.insertBefore(mesaBtn, sala || null); pg.append(somBtn);
    medir();
    if ('ResizeObserver' in window) { ro = new ResizeObserver(medir); ro.observe(raiz); }
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { naTela = es[es.length - 1].isIntersecting; retomar(); }); io.observe(raiz); }
    if (est) { desenharDJ(); desenharTelao(); sincronizar(); }
    uiMesa(); retomar();
    return true;
  }
  function svgsDoCeu(mostrar) { for (const id of ['mStarsSvg', 'mFrenteSvg', 'mDecoSvg']) { const e = $(id); if (e) e.style.visibility = mostrar ? '' : 'hidden'; } }
  function desmontar() {
    if (local) { local = false; est = null; if (window.LUMI_DANCA && LUMI_DANCA.local) LUMI_DANCA.local(null); }
    ativo = false; if (raf) cancelAnimationFrame(raf); raf = 0;
    euPalco = null; tpVez++; tpAndando = false; palcoVis = false; document.querySelectorAll('.bn-tp').forEach(e => e.remove());
    audio.pause(); abafarTema(false); confetes = [];
    if (io) io.disconnect(); io = null; if (ro) ro.disconnect(); ro = null; naTela = true;
    for (const id of ['bnGerir', 'bnPainel', 'bnSom']) if ($(id) && $(id).open) $(id).close();
    if (mesaBtn) mesaBtn.remove(); if (somBtn) somBtn.remove(); mesaBtn = somBtn = null;
    $('pg-mundo') && $('pg-mundo').classList.remove('bal-dj-palco');
    if (raiz) raiz.remove(); raiz = quadro = mundo = espelho = fundoImg = cv = ctx = djEl = telao = null; djChave = '';
    geraMargem++; if (urlMargem) URL.revokeObjectURL(urlMargem); urlMargem = '';
    if (!$('mCenario') && !$('mCenarioVerdalia')) svgsDoCeu(true);
  }
  function planeta(id) {
    const quer = id === PLANETA; if (quer === ativo) return;
    if (!quer) return desmontar();
    ativo = true; if (!montar()) { ativo = false; return; }
    svgsDoCeu(false);
  }
  document.addEventListener('visibilitychange', () => { retomar(); if (document.hidden) audio.pause(); else sincronizar(); });
  RM.addEventListener?.('change', retomar);
  addEventListener('resize', medir); addEventListener('orientationchange', medir);
  setInterval(() => { if (ativo && est) { sincronizar(); if ($('bnPainel') && $('bnPainel').open) uiPainel(); } }, 1000);
  window.LumiCenarioBalada = { planeta, presencaDJ: () => ({ palco, visual: visualDJ() }), _estado: () => ({ ativo, est, somLigado, tocandoLocal: !audio.paused, pos: audio.currentTime, alvo: posAlvo(), djVisivel: !!(djEl && djEl.innerHTML), mesa: mesaBtn && !mesaBtn.hidden, telao: telao && telao.textContent }) };
})();
