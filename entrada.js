// Tela de entrada do Lumi — sem senha.
// Criar: nome (aparece na placa do personagem enquanto digita) → gênero → celular → o servidor forja o código secreto
// do personagem (12 letras e números) e manda por SMS. Entrar: digita o código. Perdeu: SMS para o celular confirmado.
// O código é a chave do personagem: o servidor guarda só um HMAC dele (função lumi-acesso).
// Conta antiga (e-mail e senha) continua entrando pelo link "Entrar com e-mail".
(() => {
  const ALFA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CSS = `
.en{position:fixed;inset:0;z-index:95;overflow:hidden;color:#f4eeff;font-family:Rubik,system-ui,sans-serif;background:#07031a;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 20px calc(18px + env(safe-area-inset-bottom))}
.en[hidden]{display:none}
.en canvas.en-ceu{position:absolute;inset:0;width:100%;height:100%}
.en-neb{position:absolute;inset:-20%;background:radial-gradient(40% 30% at 30% 25%,#6d2bd955,transparent 70%),radial-gradient(35% 28% at 75% 35%,#e0309e44,transparent 70%),radial-gradient(50% 35% at 50% 85%,#2a5bff33,transparent 70%);animation:enNeb 24s ease-in-out infinite alternate;pointer-events:none}
@keyframes enNeb{to{transform:translate(4%,-3%) rotate(6deg) scale(1.08)}}
.en-topo{position:absolute;top:calc(18px + env(safe-area-inset-top));left:0;right:0;text-align:center;pointer-events:none}
.en-logo{font:800 clamp(38px,11vw,64px)/1 Rubik,system-ui;letter-spacing:.18em;background:linear-gradient(90deg,#b98cff,#ff7ad9,#7fd6ff,#b98cff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:enLogo 8s linear infinite;filter:drop-shadow(0 0 18px #b06bff88)}
@keyframes enLogo{to{background-position:300% 0}}
.en-sub{margin-top:6px;font-size:13px;letter-spacing:.3em;text-transform:uppercase;color:#cdbcf3aa}
.en-palco{position:relative;flex:1 1 0;width:100%;max-width:420px;display:flex;justify-content:center;align-items:flex-end;min-height:110px;margin-top:92px}
.en-heroi{position:relative;height:100%;max-height:380px;aspect-ratio:1128/1394;transition:transform .6s cubic-bezier(.2,.8,.2,1),filter .6s}
.en-heroi img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;animation:enFlutua 4s ease-in-out infinite;filter:drop-shadow(0 0 22px var(--aura,#9d6bff)) drop-shadow(0 0 4px #fff6)}
.en-heroi.sil img{filter:brightness(0) drop-shadow(0 0 14px var(--aura,#9d6bff));opacity:.85}
@keyframes enFlutua{50%{transform:translateY(-8px)}}
.en-anel{position:absolute;left:50%;bottom:-2%;width:78%;height:9%;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,var(--aura,#9d6bff),transparent);box-shadow:0 0 40px 6px var(--aura,#9d6bff);opacity:.75;animation:enAnel 3s ease-in-out infinite}
@keyframes enAnel{50%{opacity:.45;transform:translateX(-50%) scale(1.08)}}
.en-placa{position:absolute;left:50%;top:100%;transform:translate(-50%,14px);min-width:120px;max-width:90vw;padding:6px 18px;border-radius:99px;background:#ffffff14;border:1px solid #ffffff40;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font:800 18px/1.2 Rubik,system-ui;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 0 24px var(--aura,#9d6bff)55}
.en-placa span{display:inline-block;animation:enLetra .35s cubic-bezier(.2,1.6,.4,1) both}
@keyframes enLetra{from{transform:translateY(10px) scale(.4);opacity:0;filter:blur(4px)}}
.en-placa.vazia{color:#ffffff55;font-weight:600}
.en-card{position:relative;width:100%;max-width:420px;margin-top:58px;padding:18px;border-radius:24px;background:linear-gradient(160deg,#241a44e6,#140d2ce6);border:1px solid #ffffff22;box-shadow:0 20px 60px #0008,inset 0 1px 0 #ffffff1a}
.en-passo{display:none}.en-passo.on{display:block;animation:enEntra .45s cubic-bezier(.2,.8,.2,1)}
@keyframes enEntra{from{opacity:0;transform:translateY(14px)}}
.en h2{margin:0 0 4px;font-size:20px}.en p{margin:0 0 12px;color:#d6caf0;font-size:14px;line-height:1.45}
.en-pontos{display:flex;gap:6px;justify-content:center;margin-bottom:12px}.en-pontos i{width:22px;height:4px;border-radius:4px;background:#ffffff26}.en-pontos i.on{background:linear-gradient(90deg,#b98cff,#ff7ad9)}
.en input.en-txt{width:100%;min-height:54px;border-radius:16px;border:1.5px solid #ffffff33;background:#0c0820;color:#fff;font:700 20px Rubik,system-ui;padding:0 16px;outline:none;text-align:center}
.en input.en-txt:focus{border-color:#b98cff;box-shadow:0 0 0 4px #b98cff33}
.en-btn{width:100%;min-height:52px;margin-top:12px;border:0;border-radius:16px;background:linear-gradient(90deg,#9d6bff,#ff6ad5);color:#fff;font:800 17px Rubik,system-ui;cursor:pointer;box-shadow:0 8px 26px #c060ff55;transition:transform .15s}
.en-btn:active{transform:scale(.98)}.en-btn:disabled{opacity:.55}
.en-btn2{width:100%;min-height:48px;margin-top:10px;border:1.5px solid #ffffff38;border-radius:16px;background:transparent;color:#efe6ff;font:700 15px Rubik,system-ui;cursor:pointer}
.en-links{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 16px;margin-top:12px}.en-links button{background:none;border:0;color:#cbb8ff;font:600 13px Rubik,system-ui;text-decoration:underline;cursor:pointer;min-height:36px}
.en-gen{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.en-gen button{min-height:112px;border-radius:20px;border:2px solid #ffffff26;background:#0c0820;color:#fff;font:800 16px Rubik,system-ui;cursor:pointer;display:grid;place-items:center;gap:4px;transition:transform .2s,border-color .2s,box-shadow .2s}
.en-gen button b{font-size:34px;line-height:1}
.en-gen button[aria-pressed=true]{transform:translateY(-3px);border-color:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 30%,transparent),0 10px 30px color-mix(in srgb,var(--c) 45%,transparent)}
.en-cod{display:flex;justify-content:center;gap:4px;margin:6px 0 4px;position:relative}
.en-cod span{width:clamp(18px,6.2vw,26px);height:44px;border-radius:9px;background:#0c0820;border:1.5px solid #ffffff30;display:grid;place-items:center;font:800 19px ui-monospace,Menlo,monospace;color:#fff}
.en-cod span.g{margin-right:8px}.en-cod span.at{border-color:#b98cff;box-shadow:0 0 0 3px #b98cff33}
.en-cod span.ok{border-color:#7dffc4;color:#7dffc4}
.en-cod input{position:absolute;inset:0;opacity:0;width:100%;height:100%;font-size:16px}
.en-err{min-height:1.3em;margin:10px 0 0;color:#ff9db0;font-size:14px;text-align:center}
.en-aviso{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:#ffcf4a18;border:1px solid #ffcf4a55;color:#ffe6a0;font-size:13px;line-height:1.4;margin-top:10px}
.en-check{display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px}.en-check input{width:22px;height:22px;accent-color:#b98cff}
.en-flash{position:absolute;inset:0;background:radial-gradient(circle at 50% 60%,#fff,#d9b8ff 30%,transparent 70%);opacity:0;pointer-events:none}
.en.sai .en-flash{animation:enFlash .9s ease-in forwards}.en.sai .en-heroi{transform:scale(1.4) translateY(-30px);filter:blur(2px)}
@keyframes enFlash{60%{opacity:1}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.en *,.en{animation:none!important;transition:none!important}}
@media (max-height:640px){.en-palco{margin-top:76px}.en-sub{display:none}}`;

  let el = null, cfg = null, estado = { nome: '', genero: '', tel: '' }, raf = 0, reCeu = null, jwtVinc = null;
  const $ = s => el.querySelector(s);
  const AURA = { masculino: '#3fb4ff', feminino: '#ff5fc8', '': '#9d6bff' };

  async function api(corpo, jwt) {
    const r = await fetch(cfg.url + '/functions/v1/lumi-acesso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: cfg.chave, ...(jwt ? { Authorization: 'Bearer ' + jwt } : {}) }, body: JSON.stringify(corpo) });
    let d = {}; try { d = await r.json(); } catch (e) {}
    if (!r.ok || d.erro) throw new Error(d.erro || 'Sem conexão com o servidor. Tente de novo.');
    return d;
  }
  const mascTel = v => { const d = v.replace(/\D/g, '').slice(0, 11); if (d.length <= 2) return d ? '(' + d : ''; if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`; return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; };
  const telOk = v => /^[1-9][0-9]9[0-9]{8}$/.test(v.replace(/\D/g, ''));
  const normCod = v => v.toUpperCase().replace(/[^A-Z0-9]/g, '').split('').filter(c => ALFA.includes(c)).join('').slice(0, 12);

  function placa() {
    const p = $('.en-placa'), n = estado.nome;
    if (!n) { p.className = 'en-placa vazia'; p.textContent = 'Seu nome aqui'; return; }
    const ant = p.dataset.n || ''; p.className = 'en-placa';
    if (n.startsWith(ant) && p.querySelector('span')) { for (const c of n.slice(ant.length)) { const s = document.createElement('span'); s.textContent = c === ' ' ? ' ' : c; p.append(s); } }
    else { p.textContent = ''; for (const c of n) { const s = document.createElement('span'); s.style.animation = 'none'; s.textContent = c === ' ' ? ' ' : c; p.append(s); } }
    p.dataset.n = n;
  }
  function aura(g) { el.style.setProperty('--aura', AURA[g || '']); }
  function passo(id) {
    for (const p of el.querySelectorAll('.en-passo')) p.classList.toggle('on', p.dataset.p === id);
    const ordem = ['nome', 'genero', 'tel', 'forja'], i = ordem.indexOf(id);
    for (const [k, d] of [...el.querySelectorAll('.en-pontos')].entries()) [...d.children].forEach((x, j) => x.classList.toggle('on', j <= i));
    $('.en-heroi').classList.toggle('sil', id === 'inicio');
    el.querySelectorAll('.en-err').forEach(e => e.textContent = '');
    const f = el.querySelector(`.en-passo[data-p="${id}"] input:not([type=checkbox])`); if (f && matchMedia('(pointer:fine)').matches) setTimeout(() => f.focus(), 50);
  }
  function caixas(alvo, valor, ok) {
    const box = $(alvo), spans = box.querySelectorAll('span');
    spans.forEach((s, i) => { s.textContent = valor[i] || ''; s.classList.toggle('at', i === valor.length && !ok); s.classList.toggle('ok', !!ok); });
  }
  function montarCaixas(sel) { const b = $(sel); b.insertAdjacentHTML('afterbegin', Array.from({ length: 12 }, (_, i) => `<span class="${i === 3 || i === 7 ? 'g' : ''}"></span>`).join('')); }

  // código aparecendo como num cofre: as letras giram e param uma a uma
  function revelar(codigo) {
    return new Promise(ok => {
      const alvo = normCod(codigo); let t0 = performance.now();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { caixas('#enCodShow', alvo, true); return ok(); }
      const tick = t => { const n = Math.floor((t - t0) / 110); let s = ''; for (let i = 0; i < 12; i++) s += i < n ? alvo[i] : ALFA[(Math.random() * 32) | 0];
        caixas('#enCodShow', s, n >= 12); if (n < 12) requestAnimationFrame(tick); else ok(); };
      requestAnimationFrame(tick);
    });
  }

  async function entrarCom(codigo, btn) {
    const err = $('#enErrCod'); err.textContent = ''; if (btn) btn.disabled = true;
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
    el = document.createElement('div'); el.className = 'en'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Entrar no Lumi');
    const pontos = '<div class="en-pontos" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
    el.innerHTML = `<canvas class="en-ceu" aria-hidden="true"></canvas><div class="en-neb" aria-hidden="true"></div>
<div class="en-topo"><div class="en-logo">LUMI</div><div class="en-sub">o universo te espera</div></div>
<div class="en-palco"><div class="en-heroi sil"><div class="en-anel"></div><img src="vestuario_v3/base/neutra.png" alt="" draggable="false"><div class="en-placa vazia" aria-live="polite">Seu nome aqui</div></div></div>
<div class="en-card">
 <section class="en-passo on" data-p="inicio"><h2>Bem-vindo ao Lumi</h2><p>Crie seu personagem em segundos. Sem senha: ele ganha um código secreto só dele.</p>
  <button class="en-btn" data-ir="nome">✨ Criar meu personagem</button><button class="en-btn2" data-ir="codigo">🔑 Já tenho meu código</button>
  <div class="en-links"><button type="button" data-email>Entrar com e-mail (conta antiga)</button><button type="button" data-vis>Jogar como visitante</button></div></section>
 <section class="en-passo" data-p="nome">${pontos}<h2>Como ele vai se chamar?</h2><p>É o nome que todo mundo vai ver em cima do seu personagem.</p>
  <form data-f="nome"><input class="en-txt" id="enNome" maxlength="24" autocomplete="nickname" autocapitalize="words" enterkeyhint="next" placeholder="Digite o nome" aria-label="Nome do personagem"><button class="en-btn">Continuar</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" data-ir="inicio">Voltar</button></div></section>
 <section class="en-passo" data-p="genero">${pontos}<h2>Qual o gênero dele?</h2><p>Você pode trocar de roupa e de visual depois, no armário.</p>
  <div class="en-gen" role="radiogroup" aria-label="Gênero"><button type="button" data-g="masculino" style="--c:#3fb4ff" aria-pressed="false" role="radio"><b>♂</b>Masculino</button><button type="button" data-g="feminino" style="--c:#ff5fc8" aria-pressed="false" role="radio"><b>♀</b>Feminino</button></div>
  <button class="en-btn" id="enGenOk" disabled>Continuar</button><p class="en-err" role="alert"></p><div class="en-links"><button type="button" data-ir="nome">Voltar</button></div></section>
 <section class="en-passo" data-p="tel">${pontos}<h2>Seu celular</h2><p>O código secreto do personagem chega por SMS. Se um dia perder, é por este número que você recupera.</p>
  <form data-f="tel"><input class="en-txt" id="enTel" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(54) 99999-9999" aria-label="Celular com DDD"><button class="en-btn" id="enCriar">Criar personagem</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" data-ir="genero">Voltar</button></div></section>
 <section class="en-passo" data-p="forja">${pontos}<h2 id="enForjaT">Forjando seu código…</h2><p id="enForjaP">Seu personagem está nascendo.</p>
  <div class="en-cod" id="enCodShow" aria-live="polite"></div>
  <div class="en-aviso" id="enAvisoTela" hidden>⚠️ <span>O SMS ainda não está ligado no jogo. <b>Anote este código agora</b>: ele é a única chave do seu personagem. Não passe para ninguém.</span></div>
  <button class="en-btn2" id="enCopiar" hidden>Copiar código</button>
  <label class="en-check" id="enAnotei" hidden><input type="checkbox" id="enAnoteiCk"> Anotei meu código em lugar seguro</label>
  <button class="en-btn" id="enForjaOk" hidden>Entrar no Lumi</button><p class="en-err" id="enErrForja" role="alert"></p></section>
 <section class="en-passo" data-p="codigo"><h2>Seu código secreto</h2><p id="enCodP">Digite as 12 letras e números do seu personagem.</p>
  <form data-f="codigo"><div class="en-cod" id="enCodIn"><input id="enCodigo" autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="20" aria-label="Código secreto de 12 caracteres"></div><button class="en-btn" id="enEntrar">Entrar</button></form>
  <p class="en-err" id="enErrCod" role="alert"></p><div class="en-links"><button type="button" data-ir="recuperar">Perdi meu código</button><button type="button" data-ir="inicio">Voltar</button></div></section>
 <section class="en-passo" data-p="vincular"><h2>Código de acesso</h2><p>Cadastre seu celular: seu personagem ganha um código secreto para entrar sem e-mail e sem senha, em qualquer celular.</p>
  <form data-f="vincular"><input class="en-txt" id="enTelVinc" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(54) 99999-9999" aria-label="Seu celular com DDD"><button class="en-btn">Gerar meu código</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" data-fechar>Agora não</button></div></section>
 <section class="en-passo" data-p="recuperar"><h2>Recuperar personagem</h2><p>Mandamos um código novo por SMS para o celular cadastrado. O antigo deixa de valer.</p>
  <form data-f="recuperar"><input class="en-txt" id="enTelRec" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="(54) 99999-9999" aria-label="Celular cadastrado"><button class="en-btn">Enviar SMS</button></form>
  <p class="en-err" role="alert"></p><div class="en-links"><button type="button" data-ir="codigo">Já tenho o código</button><button type="button" data-ir="inicio">Voltar</button></div></section>
</div><div class="en-flash" aria-hidden="true"></div>`;
    document.body.append(el);
    montarCaixas('#enCodShow'); montarCaixas('#enCodIn');
    el.addEventListener('click', e => {
      const ir = e.target.closest('[data-ir]'); if (ir) { e.preventDefault(); passo(ir.dataset.ir); return; }
      if (e.target.closest('[data-email]')) { fechar(); cfg.aoEmail(); return; }
      if (e.target.closest('[data-vis]')) { fechar(); cfg.aoVisitante(); return; }
      if (e.target.closest('[data-fechar]')) { fechar(); return; }
      const g = e.target.closest('[data-g]'); if (g) { estado.genero = g.dataset.g; el.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', String(b === g))); aura(estado.genero); $('#enGenOk').disabled = false; }
    });
    const nome = $('#enNome');
    nome.addEventListener('input', () => { estado.nome = nome.value.replace(/\s+/g, ' ').replace(/^\s/, ''); placa(); });
    $('[data-f="nome"]').onsubmit = e => { e.preventDefault(); const n = estado.nome.trim(); const err = e.target.parentNode.querySelector('.en-err');
      if (!n) { err.textContent = 'Escolha um nome.'; return; } if (/[<>]/.test(n)) { err.textContent = 'Use só letras, números e espaços.'; return; } estado.nome = n; placa(); passo('genero'); };
    $('#enGenOk').onclick = () => { if (estado.genero) passo('tel'); };
    $('[data-f="vincular"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), b = e.target.querySelector('button'), tel = $('#enTelVinc').value;
      if (!telOk(tel)) { err.textContent = 'Digite o celular com DDD.'; return; }
      b.disabled = true; err.textContent = '';
      try {
        const d = await api({ acao: 'vincular', telefone: tel }, jwtVinc); passo('forja');
        if (d.via === 'tela') { await revelar(d.codigo); $('#enForjaT').textContent = 'Este é o seu código secreto'; $('#enForjaP').textContent = 'Daqui pra frente, ele é a chave de entrada do seu personagem.';
          $('#enAvisoTela').hidden = $('#enCopiar').hidden = $('#enAnotei').hidden = $('#enForjaOk').hidden = false; $('#enForjaOk').disabled = true; $('#enForjaOk').dataset.c = d.codigo; $('#enForjaOk').dataset.so = '1'; $('#enForjaOk').textContent = 'Pronto'; }
        else { $('#enForjaT').textContent = 'Código enviado!'; $('#enForjaP').textContent = `Chegou por SMS no celular final ${d.final}. Guarde a mensagem e não passe para ninguém.`; $('#enForjaOk').hidden = false; $('#enForjaOk').disabled = false; $('#enForjaOk').dataset.so = '1'; $('#enForjaOk').textContent = 'Pronto'; }
      } catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    };
    for (const id of ['#enTel', '#enTelRec', '#enTelVinc']) $(id).addEventListener('input', e => { e.target.value = mascTel(e.target.value); });
    $('[data-f="tel"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), btn = $('#enCriar'), tel = $('#enTel').value;
      if (!telOk(tel)) { err.textContent = 'Digite o celular com DDD, ex.: (54) 99999-9999.'; return; }
      btn.disabled = true; err.textContent = '';
      try {
        const d = await api({ acao: 'criar', nome: estado.nome, genero: estado.genero, telefone: tel });
        passo('forja'); $('.en-heroi').animate([{ filter: 'brightness(3) blur(3px)' }, { filter: 'none' }], { duration: 900, easing: 'ease-out' });
        if (d.via === 'tela') {
          await revelar(d.codigo); $('#enForjaT').textContent = 'Este é o seu código secreto'; $('#enForjaP').textContent = 'É a chave de entrada do seu personagem.';
          $('#enAvisoTela').hidden = $('#enCopiar').hidden = $('#enAnotei').hidden = $('#enForjaOk').hidden = false; $('#enForjaOk').disabled = true; $('#enForjaOk').dataset.c = d.codigo;
        } else {
          await revelar('????????????'.replace(/\?/g, () => ALFA[(Math.random() * 32) | 0])); caixas('#enCodShow', '', false);
          passo('codigo'); $('#enCodP').textContent = `Enviamos por SMS para o celular final ${d.final}. Digite o código para entrar. Guarde a mensagem e não passe para ninguém.`;
        }
      } catch (x) { err.textContent = x.message; } finally { btn.disabled = false; }
    };
    $('#enAnoteiCk').onchange = e => { $('#enForjaOk').disabled = !e.target.checked; };
    $('#enCopiar').onclick = async () => { try { await navigator.clipboard.writeText($('#enForjaOk').dataset.c); $('#enCopiar').textContent = 'Copiado ✓'; } catch (e) { $('#enCopiar').textContent = 'Anote o código acima'; } };
    $('#enForjaOk').onclick = () => { if ($('#enForjaOk').dataset.so) { fechar(); if (cfg.aoVincular) cfg.aoVincular(); } else entrarCom($('#enForjaOk').dataset.c, $('#enForjaOk')); };
    const cod = $('#enCodigo');
    cod.addEventListener('input', () => { const v = normCod(cod.value); if (cod.value !== v) cod.value = v; caixas('#enCodIn', v, false); });
    cod.addEventListener('focus', () => caixas('#enCodIn', normCod(cod.value), false));
    $('[data-f="codigo"]').onsubmit = e => { e.preventDefault(); const v = normCod(cod.value); if (v.length !== 12) { $('#enErrCod').textContent = 'O código tem 12 letras e números.'; return; } entrarCom(v, $('#enEntrar')); };
    $('[data-f="recuperar"]').onsubmit = async e => {
      e.preventDefault(); const err = e.target.parentNode.querySelector('.en-err'), b = e.target.querySelector('button'), tel = $('#enTelRec').value;
      if (!telOk(tel)) { err.textContent = 'Digite o celular com DDD.'; return; }
      b.disabled = true; err.textContent = '';
      try { const d = await api({ acao: 'recuperar', telefone: tel }); passo('codigo'); $('#enCodP').textContent = d.mensagem || 'Se o número estiver cadastrado, o SMS chega em instantes.'; }
      catch (x) { err.textContent = x.message; } finally { b.disabled = false; }
    };
  }

  // céu: estrelas leves com deriva (pausa com a tela fechada e com movimento reduzido)
  function ceu() {
    const c = $('.en-ceu'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); let W = 0, H = 0, st = [];
    const tam = () => { W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); st = Array.from({ length: Math.round(W * H / 2600) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: .2 + Math.random() * .8, f: Math.random() * 6 })); };
    tam(); addEventListener('resize', tam);
    const RM = matchMedia('(prefers-reduced-motion: reduce)');
    const anda = t => {
      raf = 0; if (!el || el.hidden) return;
      x.clearRect(0, 0, W, H);
      for (const s of st) { if (!RM.matches) { s.y += s.z * .25; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
        const a = .35 + .65 * Math.abs(Math.sin(t / 900 + s.f)); x.globalAlpha = a * s.z; x.fillStyle = '#fff'; x.fillRect(s.x, s.y, s.z * 1.8, s.z * 1.8); }
      x.globalAlpha = 1; if (!RM.matches && !document.hidden) raf = requestAnimationFrame(anda);
    };
    reCeu = () => { if (!raf) raf = requestAnimationFrame(anda); }; reCeu();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && el && !el.hidden) reCeu(); });
  }
  function fechar() { if (!el) return; el.hidden = true; el.classList.remove('sai'); if (raf) cancelAnimationFrame(raf); raf = 0; }

  function limpar() {
    estado = { nome: '', genero: '', tel: '' }; aura(''); el.querySelectorAll('input').forEach(i => { if (i.type === 'checkbox') i.checked = false; else i.value = ''; });
    el.querySelectorAll('[data-g]').forEach(b => b.setAttribute('aria-pressed', 'false')); $('#enGenOk').disabled = true; $('.en-placa').dataset.n = ''; placa();
    ['#enAvisoTela', '#enCopiar', '#enAnotei', '#enForjaOk'].forEach(s => $(s).hidden = true); $('#enCopiar').textContent = 'Copiar código';
    delete $('#enForjaOk').dataset.so; $('#enForjaOk').textContent = 'Entrar no Lumi'; $('#enForjaT').textContent = 'Forjando seu código…'; $('#enForjaP').textContent = 'Seu personagem está nascendo.';
    caixas('#enCodShow', '', false); caixas('#enCodIn', '', false);
  }
  window.LumiEntrada = {
    config(c) { cfg = { ...(cfg || {}), ...c }; },
    // conta antiga já logada: cadastra o celular e ganha o código
    abrirVincular(jwt, opcoes) { cfg = { ...(cfg || {}), ...(opcoes || {}) }; jwtVinc = jwt; if (!el) montar(); limpar(); el.hidden = false; passo('vincular'); reCeu ? reCeu() : ceu(); },
    abrir(opcoes) {
      cfg = { ...(cfg || {}), ...opcoes }; if (!el) montar();
      limpar(); el.hidden = false; passo(opcoes.passo || 'inicio'); reCeu ? reCeu() : ceu();
    },
    fechar,
    _api: api,
  };
})();
