// Tela de entrada do Lumi — sem senha, criação em 2 passos (layout pedido pelo proprietário, cores do Lumi).
// Passo 1: sexo + carrossel de visuais (deslizar). Passo 2: nome de usuário (opcional, dá para pular).
// O servidor (função lumi-acesso) cria o personagem e devolve o código secreto (12 letras e números): ele é a chave de entrada.
// O servidor guarda só um HMAC do código. "Minhas contas": entrar com o código; e-mail (conta antiga); visitante.
(() => {
  const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CSS = `
.en{position:fixed;inset:0;z-index:95;overflow:hidden auto;color:#f4eeff;font-family:Rubik,system-ui,sans-serif;background:radial-gradient(120% 70% at 50% 0%,#2a1460,#0b0620 60%,#06030f)}
.en[hidden]{display:none}
.en canvas.en-ceu{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.en-col{position:relative;max-width:480px;min-height:100%;margin:0 auto;padding:calc(18px + env(safe-area-inset-top)) 20px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column}
.en-passo{display:none;flex-direction:column;flex:1}.en-passo.on{display:flex;animation:enEntra .4s cubic-bezier(.2,.8,.2,1)}
@keyframes enEntra{from{opacity:0;transform:translateY(12px)}}
.en-topo{font:800 17px/1.2 Rubik,system-ui;margin:6px 0 12px;color:#fff}
.en-barras{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:22px}.en-barras i{height:7px;border-radius:7px;background:#ffffff1f}.en-barras i.on{background:linear-gradient(90deg,#9d6bff,#ff6ad5);box-shadow:0 0 12px #c060ff88}
.en h1{margin:0 0 8px;font:800 clamp(26px,7.4vw,34px)/1.15 Rubik,system-ui;color:#fff}
.en .en-sub{margin:0 0 22px;font-size:clamp(16px,4.6vw,19px);line-height:1.35;color:#d9ccf5}
.en-sexo{display:flex;justify-content:space-around;margin:4px 0 18px}
.en-sexo button{display:flex;align-items:center;gap:12px;background:none;border:0;color:#ffffff66;font:800 clamp(20px,6vw,26px) Rubik,system-ui;cursor:pointer;min-height:48px;padding:0 6px}
.en-sexo button::before{content:"";width:26px;height:26px;border-radius:50%;border:3px solid #ffffff40;box-sizing:border-box}
.en-sexo button[aria-checked=true]{color:#fff}.en-sexo button[aria-checked=true]::before{border-color:#c28bff;background:radial-gradient(circle,#ff7ad9 0 45%,transparent 50%);box-shadow:0 0 14px #c060ff99}
.en-car{position:relative;display:flex;gap:0;overflow-x:auto;scroll-snap-type:x mandatory;padding:10px calc(50% + 20px - min(24vw,115px));margin:0 -20px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.en-car::-webkit-scrollbar{display:none}
.en-look{flex:0 0 min(48vw,230px);scroll-snap-align:center;aspect-ratio:3/4.1;border-radius:28px;border:3px solid transparent;display:grid;place-items:center;padding:6px;transition:transform .3s,opacity .3s,border-color .3s,background .3s;opacity:.38;transform:scale(.84);cursor:pointer;background:transparent}
.en-look svg{width:100%;height:100%;pointer-events:none}
.en-nome{margin:6px 0 0;text-align:center;font:700 17px Rubik,system-ui;color:#f3e9ff;min-height:22px}
.en-look.on{opacity:1;transform:scale(1);border-color:#c28bff;background:linear-gradient(180deg,#7d4dff30,#ff6ad520);box-shadow:0 0 30px #a65cff55,inset 0 0 20px #ffffff10}
.en-dica{text-align:center;color:#ffffff70;font-size:clamp(15px,4.4vw,18px);margin:14px 0 6px}
.en-nota{text-align:center;color:#ffd78a;font-size:13px;min-height:1.2em;margin:0 0 8px}
.en-btn{width:100%;min-height:58px;margin-top:10px;border:0;border-radius:16px;background:linear-gradient(90deg,#9d6bff,#ff6ad5);color:#fff;font:800 18px Rubik,system-ui;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;box-shadow:0 10px 28px #c060ff55;transition:transform .15s}
.en-btn:active{transform:scale(.98)}.en-btn:disabled{opacity:.55}
.en-link{display:block;margin:22px auto 0;background:none;border:0;color:#d6a8ff;font:800 17px Rubik,system-ui;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;min-height:44px}
.en-link2{background:none;border:0;color:#cbb8ff;font:600 14px Rubik,system-ui;text-decoration:underline;cursor:pointer;min-height:40px}
.en-links{display:flex;flex-wrap:wrap;justify-content:center;gap:2px 18px;margin-top:10px}
.en input.en-txt{width:100%;min-height:64px;border-radius:16px;border:2px solid #ffffff38;background:#0c0820cc;color:#fff;font:700 20px Rubik,system-ui;padding:0 18px;outline:none}
.en input.en-txt::placeholder{color:#ffffff55}.en input.en-txt:focus{border-color:#b98cff;box-shadow:0 0 0 4px #b98cff33}
.en-rodape{margin-top:auto;padding-top:30px;text-align:center;color:#ffffff80;font-size:14px;line-height:1.45}
.en-err{min-height:1.3em;margin:10px 0 0;color:#ff9db0;font-size:15px;text-align:center}
.en-cod{display:flex;justify-content:center;gap:4px;margin:10px 0 4px;position:relative}
.en-cod span{width:clamp(18px,6.2vw,28px);height:48px;border-radius:9px;background:#0c0820;border:1.5px solid #ffffff30;display:grid;place-items:center;font:800 20px ui-monospace,Menlo,monospace;color:#fff}
.en-cod span.g{margin-right:8px}.en-cod span.at{border-color:#b98cff;box-shadow:0 0 0 3px #b98cff33}.en-cod span.ok{border-color:#7dffc4;color:#7dffc4}
.en-cod input{position:absolute;inset:0;opacity:0;width:100%;height:100%;font-size:16px}
.en-aviso{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:14px;background:#ffcf4a18;border:1px solid #ffcf4a55;color:#ffe6a0;font-size:14px;line-height:1.4;margin-top:12px}
.en-check{display:flex;gap:10px;align-items:center;margin-top:12px;font-size:15px}.en-check input{width:24px;height:24px;accent-color:#b98cff}
.en-btn2{width:100%;min-height:48px;margin-top:12px;border:1.5px solid #ffffff38;border-radius:16px;background:transparent;color:#efe6ff;font:700 15px Rubik,system-ui;cursor:pointer}
.en-heroi{width:min(46vw,190px);aspect-ratio:1128/1394;margin:0 auto 6px}.en-heroi svg{width:100%;height:100%}
.en-flash{position:fixed;inset:0;background:radial-gradient(circle at 50% 55%,#fff,#d9b8ff 30%,transparent 70%);opacity:0;pointer-events:none}
.en.sai .en-flash{animation:enFlash .9s ease-in forwards}@keyframes enFlash{60%,to{opacity:1}}
@media (prefers-reduced-motion:reduce){.en *,.en{animation:none!important;transition:none!important}}`;

  let el = null, cfg = null, raf = 0, reCeu = null, jwtVinc = null;
  let estado = { genero: 'masculino', look: 0, usuario: '' }, looks = [];
  const $ = s => el.querySelector(s);

  async function api(corpo, jwt) {
    // na prévia do artifact (claude.ai) o navegador bloqueia conexões com outros servidores: o Supabase só responde no site publicado
    const r = await fetch(cfg.url + '/functions/v1/lumi-acesso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.chave, ...(jwt ? { Authorization: 'Bearer ' + jwt } : {}) }, body: JSON.stringify(corpo) }).catch(() => { throw new Error(/claude\.ai|claudeusercontent/.test(location.hostname + document.referrer) ? 'A prévia do Claude não deixa o jogo falar com o servidor. Crie o personagem no site do jogo (lumi-jogo.netlify.app).' : 'Sem conexão com o servidor. Confira a internet e tente de novo.'); });
    let d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok || d.erro) throw new Error(d.erro || 'Sem conexão com o servidor. Tente de novo.');
    return d;
  }
  const mascTel = v => { const d = v.replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d ? '(' + d : ''; if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
  const telOk = v => /^[1-9][0-9]9[0-9]{8}$/.test(v.replace(/\D/g, ''));
  const normCod = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').split('').filter(c => ALFA.includes(c)).join('').slice(0, 12);
  const normUser = v => v.trim().replace(/^@/, '').toLowerCase();

  function passo(id) {
    for (const p of el.querySelectorAll('.en-passo')) p.classList.toggle('on', p.dataset.p === id);
    el.querySelectorAll('.en-err').forEach(e => e.textContent = '');
    el.scrollTop = 0;
    if (id === 'p1') requestAnimationFrame(() => irLook(estado.look, false));
  }
  function caixas(alvo, valor, ok) { $(alvo).querySelectorAll('span').forEach((s, i) => { s.textContent = valor[i] || ''; s.classList.toggle('at', i === valor.length && !ok); s.classList.toggle('ok', !!ok); }); }
  function montarCaixas(sel) { $(sel).insertAdjacentHTML('afterbegin', Array.from({ length: 12 }, (_, i) => `<span class="${i === 3 || i === 7 ? 'g' : ''}"></span>`).join('')); }
  function revelar(codigo) {
    return new Promise(ok => {
      const alvo = normCod(codigo), t0 = performance.now();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { caixas('#enCodShow', alvo, true); return ok(); }
      const tick = t => { const n = Math.floor((t - t0) / 110); let s = ''; for (let i = 0; i < 12; i++) s += i < n ? alvo[i] : ALFA[(Math.random() * 32) | 0];
        caixas('#enCodShow', s, n >= 12); if (n < 12) requestAnimationFrame(tick); else ok(); };
      requestAnimationFrame(tick);
    });
  }

  // ---------- carrossel de visuais (deslizar para os lados; o do meio é o escolhido)
  function montarLooks() {
    looks = (window.__arm && __arm.looksIniciais ? __arm.looksIniciais(estado.genero) : []).map(l => ({ ...l, svg: l.svg.replace('viewBox="0 0 1128 1394"', l.visual && l.visual.preset ? 'viewBox="180 18 770 1384"' : 'viewBox="250 90 630 1310"') })); // visuais inteiros: enquadra cabelo e braços de todos
    const car = $('.en-car');
    car.innerHTML = looks.map((l, i) => `<button type="button" class="en-look" data-i="${i}" aria-label="Visual ${i + 1}: ${l.nome.replace(/"/g, '')}">${l.svg}</button>`).join('');
    if (!looks.length) car.innerHTML = '<p class="en-dica">Carregando visuais…</p>';
    estado.look = Math.min(estado.look, Math.max(0, looks.length - 1));
    marcar();
  }
  function marcar() { el.querySelectorAll('.en-look').forEach((b, i) => { b.classList.toggle('on', i === estado.look); b.setAttribute('aria-pressed', String(i === estado.look)); }); const n = $('#enNome'); if (n) n.textContent = looks[estado.look] ? looks[estado.look].nome : ''; }
  function irLook(i, suave = true) { const b = el.querySelectorAll('.en-look')[i]; if (!b) return; const car = $('.en-car'); car.scrollTo({ left: b.offsetLeft - (car.clientWidth - b.clientWidth) / 2, behavior: suave ? 'smooth' : 'auto' }); estado.look = i; marcar(); }
  function noCentro() { const car = $('.en-car'), c = car.scrollLeft + car.clientWidth / 2; let m = 0, d = 1e9; el.querySelectorAll('.en-look').forEach((b, i) => { const x = Math.abs(b.offsetLeft + b.clientWidth / 2 - c); if (x < d) { d = x; m = i; } }); if (m !== estado.look) { estado.look = m; marcar(); } }
  function sexo(g) {
    estado.genero = g; el.querySelectorAll('[data-sexo]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.sexo === g)));
    // só os 10 visuais gratuitos do sexo escolhido; volta para o primeiro e centraliza
    if (el.querySelector('.en-car')) { estado.look = 0; montarLooks(); requestAnimationFrame(() => irLook(0, false)); }
    $('#enNota').textContent = '';
  }

  async function entrarCom(codigo, btn, err) {
    err.textContent = ''; if (btn) btn.disabled = true;
    try {
      const d = await api({ acao: 'entrar', codigo: normCod(codigo) });
      const r = await cfg.sb.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' });
      if (r.error) throw new Error('Não foi possível abrir a sessão. Tente de novo.');
      el.classList.add('sai'); await new Promise(r => setTimeout(r, 850));
      fechar(); await cfg.aoEntrar();
    } catch (e) { err.textContent = e.message; if (btn) btn.disabled = false; }
  }

  function montar() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    el = document.createElement('div'); el.className = 'en'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Criar personagem no Lumi');
    el.innerHTML = `<canvas class="en-ceu" aria-hidden="true"></canvas><div class="en-col">
 <section class="en-passo" data-p="p1"><div class="en-topo">Passo 1 de 2</div><div class="en-barras" aria-hidden="true"><i class="on"></i><i></i></div>
  <h1>Selecione o seu sexo</h1><p class="en-sub">Você pode alterar a sua aparência quando desejar</p>
  <div class="en-sexo" role="radiogroup" aria-label="Sexo"><button type="button" role="radio" data-sexo="feminino" aria-checked="false">Feminino</button><button type="button" role="radio" data-sexo="masculino" aria-checked="true">Masculino</button></div>
  <div class="en-car" aria-label="Visuais"></div><p class="en-nome" id="enNome" aria-live="polite"></p>
  <p class="en-dica">Deslize para a direita e para a esquerda</p><p class="en-nota" id="enNota"></p>
  <button class="en-btn" id="enProx">Próxima</button><button type="button" class="en-link" data-ir="contas">Minhas contas</button></section>
 <section class="en-passo" data-p="p2"><div class="en-topo">Passo 2 de 2</div><div class="en-barras" aria-hidden="true"><i class="on"></i><i class="on"></i></div>
  <h1>Crie o seu nome de usuário</h1><p class="en-sub">Você pode pular e adicionar mais tarde</p>
  <form data-f="p2"><input class="en-txt" id="enUser" maxlength="24" autocapitalize="none" autocomplete="username" spellcheck="false" placeholder="Seu nome de usuário" aria-label="Nome de usuário"><button class="en-btn" id="enCriar">Entre sem nome de usuário</button></form>
  <p class="en-err" role="alert"></p><button type="button" class="en-link" data-ir="contas">Minhas contas</button>
  <div class="en-links"><button type="button" class="en-link2" data-ir="p1">Voltar</button></div>
  <p class="en-rodape">Continuando, você concorda em seguir as regras do Lumi e em respeitar os outros jogadores.</p></section>
 <section class="en-passo" data-p="forja"><div class="en-topo">Personagem criado!</div><div class="en-heroi" id="enHeroi"></div>
  <h1 id="enForjaT">Seu código secreto</h1><p class="en-sub" id="enForjaP">É a chave de entrada do seu personagem. Sem ele, você não entra de novo.</p>
  <div class="en-cod" id="enCodShow" aria-live="polite"></div>
  <div class="en-aviso">⚠️ <span><b>Anote este código agora</b> e não passe para ninguém. Quem tiver o código entra no seu personagem.</span></div>
  <button class="en-btn2" id="enCopiar">Copiar código</button>
  <label class="en-check"><input type="checkbox" id="enAnoteiCk"> Anotei meu código em lugar seguro</label>
  <button class="en-btn" id="enForjaOk" disabled>Entrar no Lumi</button><p class="en-err" id="enErrForja" role="alert"></p></section>
 <section class="en-passo" data-p="contas"><div class="en-topo">Minhas contas</div>
  <h1>Entrar no meu personagem</h1><p class="en-sub" id="enCodP">Digite as 12 letras e números do seu código secreto.</p>
  <form data-f="codigo"><div class="en-cod" id="enCodIn"><input id="enCodigo" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="20" aria-label="Código secreto de 12 caracteres"></div><button class="en-btn" id="enEntrar">Entrar</button></form>
  <p class="en-err" id="enErrCod" role="alert"></p>
  <button type="button" class="en-link" data-ir="p1">Criar novo personagem</button>
  <div class="en-links"><button type="button" class="en-link2" data-ir="recuperar">Perdi meu código</button><button type="button" class="en-link2" data-email>Entrar com e-mail (conta antiga)</button><button type="button" class="en-link2" data-vis>Jogar como visitante</button></div></section>
 <section class="en-passo" data-p="recuperar"><div class="en-topo">Recuperar personagem</div><h1>Perdeu o código?</h1>
  <p class="en-sub">Se você cadastrou um celular, mandamos um código novo por SMS. O antigo deixa de valer.</p>
  <form data-f="recuperar"><input class="en-txt" id="enTelRec" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(54) 99999-9999" aria-label="Celular cadastrado"><button class="en-btn">Enviar SMS</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" class="en-link2" data-ir="contas">Voltar</button></div></section>
 <section class="en-passo" data-p="vincular"><div class="en-topo">Código de acesso</div><h1>Seu código secreto</h1>
  <p class="en-sub">Cadastre seu celular: seu personagem ganha um código para entrar sem e-mail e sem senha, em qualquer celular.</p>
  <form data-f="vincular"><input class="en-txt" id="enTelVinc" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(54) 99999-9999" aria-label="Seu celular com DDD"><button class="en-btn">Gerar meu código</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" class="en-link2" data-fechar>Agora não</button></div></section>
</div><div class="en-flash" aria-hidden="true"></div>`;
    document.body.append(el);
    montarCaixas('#enCodShow'); montarCaixas('#enCodIn');
    el.addEventListener('click', e => {
      const ir = e.target.closest('[data-ir]'); if (ir) { e.preventDefault(); passo(ir.dataset.ir); return; }
      if (e.target.closest('[data-email]')) { fechar(); cfg.aoEmail(); return; }
      if (e.target.closest('[data-vis]')) { fechar(); cfg.aoVisitante(); return; }
      if (e.target.closest('[data-fechar]')) { fechar(); return; }
      const s = e.target.closest('[data-sexo]'); if (s) { sexo(s.dataset.sexo); return; }
      const l = e.target.closest('.en-look'); if (l) irLook(+l.dataset.i);
    });
    let rol = 0; $('.en-car').addEventListener('scroll', () => { cancelAnimationFrame(rol); rol = requestAnimationFrame(noCentro); }, { passive: true });
    $('.en-car').addEventListener('keydown', e => { if (e.key === 'ArrowRight') irLook(Math.min(looks.length - 1, estado.look + 1)); if (e.key === 'ArrowLeft') irLook(Math.max(0, estado.look - 1)); });
    $('#enProx').onclick = () => { if (!looks.length) montarLooks(); passo('p2'); };
    const user = $('#enUser');
    user.addEventListener('input', () => { estado.usuario = normUser(user.value); $('#enCriar').textContent = estado.usuario ? 'Entrar' : 'Entre sem nome de usuário'; });
    $('[data-f="p2"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), btn = $('#enCriar'), u = normUser(user.value);
      if (u && !/^[a-z0-9_.]{3,24}$/.test(u)) { err.textContent = 'Use de 3 a 24 letras, números, _ ou ponto (sem espaço).'; return; }
      const look = looks[estado.look]; btn.disabled = true; err.textContent = '';
      try {
        const pre = look && look.visual && look.visual.preset;
        const d = await api({ acao: 'criar', genero: estado.genero, usuario: u || undefined, ...(pre ? { starterPresetId: pre } : { visual: look ? look.visual : null }) });
        if (look && window.__arm && __arm.salvarLookInicial) __arm.salvarLookInicial(look.visual); // nasce com o visual escolhido
        try { const p = JSON.parse(localStorage.getItem('lumi.perfil.v1') || '{}'); localStorage.setItem('lumi.perfil.v1', JSON.stringify({ ...p, nome: d.nome, user: d.usuario })); } catch (x) {}
        $('#enHeroi').innerHTML = look ? look.svg : '';
        passo('forja'); $('#enForjaP').textContent = `@${d.usuario} — ${$('#enForjaP').textContent}`;
        if (d.codigo) { await revelar(d.codigo); $('#enForjaOk').dataset.c = d.codigo; }
        else { $('#enForjaT').textContent = 'Código enviado por SMS'; $('#enForjaP').textContent = `Chegou no celular final ${d.final}.`; }
      } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
    };
    $('#enAnoteiCk').onchange = e => { $('#enForjaOk').disabled = !e.target.checked; };
    $('#enCopiar').onclick = async () => { try { await navigator.clipboard.writeText($('#enForjaOk').dataset.c || ''); $('#enCopiar').textContent = 'Copiado ✓'; } catch (e) { $('#enCopiar').textContent = 'Anote o código acima'; } };
    $('#enForjaOk').onclick = () => { const b = $('#enForjaOk'); if (b.dataset.so) { fechar(); if (cfg.aoVincular) cfg.aoVincular(); return; } if (b.dataset.c) entrarCom(b.dataset.c, b, $('#enErrForja')); else passo('contas'); };
    const cod = $('#enCodigo');
    cod.addEventListener('input', () => { const v = normCod(cod.value); if (cod.value !== v) cod.value = v; caixas('#enCodIn', v, false); });
    cod.addEventListener('focus', () => caixas('#enCodIn', normCod(cod.value), false));
    $('[data-f="codigo"]').onsubmit = e => { e.preventDefault(); const v = normCod(cod.value); if (v.length !== 12) { $('#enErrCod').textContent = 'O código tem 12 letras e números.'; return; } entrarCom(v, $('#enEntrar'), $('#enErrCod')); };
    for (const id of ['#enTelRec', '#enTelVinc']) $(id).addEventListener('input', e => { e.target.value = mascTel(e.target.value); });
    $('[data-f="recuperar"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), b = e.target.querySelector('button'), tel = $('#enTelRec').value;
      if (!telOk(tel)) { err.textContent = 'Digite o celular com DDD.'; return; }
      b.disabled = true; err.textContent = '';
      try { const d = await api({ acao: 'recuperar', telefone: tel }); passo('contas'); $('#enCodP').textContent = d.mensagem; } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    };
    $('[data-f="vincular"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), b = e.target.querySelector('button'), tel = $('#enTelVinc').value;
      if (!telOk(tel)) { err.textContent = 'Digite o celular com DDD.'; return; }
      b.disabled = true; err.textContent = '';
      try {
        const d = await api({ acao: 'vincular', telefone: tel }, jwtVinc); const ok = $('#enForjaOk'); ok.dataset.so = '1'; ok.textContent = 'Pronto';
        $('#enHeroi').innerHTML = window.__arm ? __arm.heroi() : ''; passo('forja'); $('.en-passo[data-p="forja"] .en-topo').textContent = 'Código de acesso';
        if (d.codigo) { await revelar(d.codigo); ok.dataset.c = d.codigo; }
        else { $('#enForjaT').textContent = 'Código enviado por SMS'; $('#enForjaP').textContent = `Chegou no celular final ${d.final}. Guarde a mensagem.`; ok.disabled = false; }
      } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    };
  }

  function ceu() {
    const c = $('.en-ceu'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); let W = 0, H = 0, st = [];
    const tam = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); st = Array.from({ length: Math.round(W * H / 3200) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .2 + Math.random() * .8, f: Math.random() * 6 })); };
    tam(); addEventListener('resize', tam);
    const RM = matchMedia('(prefers-reduced-motion: reduce)');
    const anda = t => {
      raf = 0; if (!el || el.hidden) return;
      x.clearRect(0, 0, W, H);
      for (const s of st) { if (!RM.matches) { s.y += s.z * .2; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
        x.globalAlpha = (.3 + .7 * Math.abs(Math.sin(t / 900 + s.f))) * s.z; x.fillStyle = '#fff'; x.fillRect(s.x, s.y, s.z * 1.7, s.z * 1.7); }
      x.globalAlpha = 1; if (!RM.matches && !document.hidden) raf = requestAnimationFrame(anda);
    };
    reCeu = () => { if (!raf) raf = requestAnimationFrame(anda); }; reCeu();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && el && !el.hidden) reCeu(); });
  }
  function fechar() { if (!el) return; el.hidden = true; el.classList.remove('sai'); if (raf) cancelAnimationFrame(raf); raf = 0; }
  function limpar() {
    estado = { genero: 'masculino', look: 0, usuario: '' }; sexo('masculino');
    el.querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
    const ok = $('#enForjaOk'); delete ok.dataset.so; delete ok.dataset.c; ok.textContent = 'Entrar no Lumi'; ok.disabled = true;
    $('#enForjaT').textContent = 'Seu código secreto'; $('#enForjaP').textContent = 'É a chave de entrada do seu personagem. Sem ele, você não entra de novo.';
    $('.en-passo[data-p="forja"] .en-topo').textContent = 'Personagem criado!';
    $('#enCriar').textContent = 'Entre sem nome de usuário'; $('#enCopiar').textContent = 'Copiar código'; $('#enCodP').textContent = 'Digite as 12 letras e números do seu código secreto.';
    caixas('#enCodShow', '', false); caixas('#enCodIn', '', false);
  }
  function abrirEm(p) { limpar(); montarLooks(); el.hidden = false; passo(p); reCeu ? reCeu() : ceu(); }
  // o carrossel espera o vestiário (módulo do corpo novo) carregar
  addEventListener('lumi-vestuario-v4', () => { if (el && !el.hidden) { montarLooks(); requestAnimationFrame(() => irLook(estado.look, false)); } });

  window.LumiEntrada = {
    config(c) { cfg = { ...(cfg || {}), ...c }; },
    abrirVincular(jwt, opcoes) { cfg = { ...(cfg || {}), ...(opcoes || {}) }; jwtVinc = jwt; if (!el) montar(); abrirEm('vincular'); },
    abrir(opcoes) { cfg = { ...(cfg || {}), ...opcoes }; if (!el) montar(); abrirEm(opcoes.passo || 'p1'); },
    fechar,
  };
})();
