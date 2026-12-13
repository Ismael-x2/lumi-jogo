// prop_boneco_neve_001 — Boneco de Neve interativo (planeta de inverno).
// Toque abre o menu: monta uma parte por toque (0 vazio … 6 cartola e cachecol) e depois personaliza
// cachecol, cartola, botões, braços e rosto. Camadas 1024×1024 com âncora (512,910), na ordem do manifesto.
// Olhos piscam (meio, fechados, meio, abertos; 100 ms) a cada 3–5 s e às vezes olham para os lados.
// Com conta: estado por planeta e posição no servidor (lumi_boneco_*), só o Dono muda; sem conta: salvo no aparelho.
(() => {
  const A = 'assets/boneco_neve/';
  const PLANETAS = ['glacius']; // espelha lumi_config.boneco_neve_planetas
  // ---- motor do pacote (automacao.js), com os caminhos do site ----
  const CORES = ['vermelho', 'azul', 'verde', 'amarelo', 'roxo'];
  const CHAPEUS = ['cartola', 'cartola_azul', 'cartola_verde', 'cartola_roxo', 'nenhum'];
  const BOTOES = ['preto', 'vermelho', 'azul', 'verde', 'dourado', 'nenhum'];
  const ETAPAS = ['Vazio', 'Bola de baixo', 'Bola do meio', 'Cabeça', 'Rosto', 'Braços e botões', 'Cartola e cachecol'];
  const padrao = () => ({ etapa: 0, cachecol: 'vermelho', chapeu: 'cartola', botoes: 'preto', bracos: true, rosto: true });
  const validar = s => ({ etapa: Math.max(0, Math.min(6, Math.trunc(Number(s && s.etapa) || 0))), cachecol: [...CORES, 'nenhum'].includes(s && s.cachecol) ? s.cachecol : 'vermelho', chapeu: CHAPEUS.includes(s && s.chapeu) ? s.chapeu : 'cartola', botoes: BOTOES.includes(s && s.botoes) ? s.botoes : 'preto', bracos: !s || s.bracos !== false, rosto: !s || s.rosto !== false });
  function camadas(s) { // olhos abertos ficam na base; piscar/olhar é uma camada por cima (os quadros já cobrem o olho anterior com neve)
    s = validar(s); const o = [];
    if (s.etapa === 0) return o;
    const completo = s.etapa === 6 && s.bracos && s.rosto && s.chapeu !== 'nenhum' && s.cachecol !== 'nenhum' && s.botoes !== 'nenhum';
    if (completo) {
      o.push(s.cachecol === 'vermelho' ? 'base_boneco_classico' : `variantes_cachecol_${s.cachecol}`); // arte clássica aprovada
      if (s.chapeu !== 'cartola') o.push(`chapeus_${s.chapeu}`); if (s.botoes !== 'preto') o.push(`botoes_${s.botoes}`); return o;
    }
    o.push('corpo_bola_base'); if (s.etapa >= 2) o.push('corpo_bola_meio'); if (s.etapa >= 3) o.push('corpo_bola_topo');
    if (s.etapa >= 4 && s.rosto) o.push('rosto_nariz', 'rosto_boca', 'olhos_abertos');
    if (s.etapa >= 5) { if (s.bracos) o.push('bracos_esquerdo', 'bracos_direito'); if (s.botoes !== 'nenhum') o.push(`botoes_${s.botoes}`); }
    if (s.etapa === 6) { if (s.cachecol !== 'nenhum') o.push(`cachecois_${s.cachecol}`); if (s.chapeu !== 'nenhum') o.push(`chapeus_${s.chapeu}`); }
    return o;
  }
  const temOlhos = s => s.etapa >= 4 && s.rosto;
  const CSS = `
  .bneve{position:absolute;bottom:calc(var(--gy,16%) - 2.5%);width:46vmin;aspect-ratio:1024/910;transform:translateX(-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  .bneve[hidden]{display:none}.bneve-q{position:absolute;left:0;top:0;width:100%;aspect-ratio:1;pointer-events:none}
  .bneve-q img{position:absolute;inset:0;width:100%;height:100%;display:block;user-select:none;-webkit-user-drag:none}
  .bneve-vazio{position:absolute;left:50%;bottom:4%;transform:translateX(-50%);width:44%;height:9%;border-radius:50%;border:2px dashed #ffffffa0;background:#ffffff1a;pointer-events:none}
  .bneve-vazio[hidden]{display:none}
  .bneve-dlg{border:0;padding:0;margin:auto auto 0;width:min(100%,520px);max-height:86vh;border-radius:20px 20px 0 0;background:#0f1a2e;color:#eef6ff;font:500 15px/1.35 Rubik,system-ui,sans-serif;box-shadow:0 -10px 40px #0009}
  .bneve-dlg::backdrop{background:#0006}
  .bneve-dlg .in{padding:16px 16px max(16px,env(safe-area-inset-bottom));display:grid;gap:12px;overflow:auto;max-height:86vh}
  .bneve-dlg h2{margin:0;font-size:19px}.bneve-dlg .top{display:flex;align-items:center;gap:10px}.bneve-dlg .top h2{flex:1}
  .bneve-dlg .x{width:40px;height:40px;border-radius:50%;border:0;background:#ffffff1a;color:#fff;font-size:20px;cursor:pointer}
  .bneve-bar{height:10px;border-radius:9px;background:#ffffff1f;overflow:hidden}.bneve-bar i{display:block;height:100%;background:linear-gradient(90deg,#9ad8ff,#e8f7ff);transition:width .3s}
  .bneve-dlg .etp{font-size:14px;color:#bfe3ff}
  .bneve-dlg .btn{min-height:46px;border-radius:14px;border:0;background:#2f7fd1;color:#fff;font:700 16px Rubik,system-ui,sans-serif;cursor:pointer}
  .bneve-dlg .btn.sec{background:#ffffff1a}.bneve-dlg .btn:disabled{opacity:.45;cursor:default}
  .bneve-dlg h3{margin:4px 0 0;font-size:14px;color:#bfe3ff;font-weight:700}
  .bneve-op{display:flex;flex-wrap:wrap;gap:8px}
  .bneve-op button{width:56px;height:56px;border-radius:14px;border:2px solid #ffffff26;background:#ffffff12;padding:4px;cursor:pointer;color:#fff;font:600 11px Rubik,system-ui,sans-serif}
  .bneve-op button img{width:100%;height:100%;object-fit:contain;display:block}
  .bneve-op button[aria-pressed="true"]{border-color:#9ad8ff;background:#9ad8ff33}
  .bneve-op button:disabled{opacity:.4;cursor:default}
  .bneve-aviso{font-size:13px;color:#ffd7a0}.bneve-aviso:empty{display:none}`;

  let el = null, imgs = null, olho = null, vazio = null, dlg = null, planeta = '', slot = 0, estado = padrao(), podeEditar = true, online = false, salvando = false, naTela = false, tOlho = 0, tSync = 0;
  const S = () => window.LUMI_BONECO;
  const chave = () => `lumi-boneco-neve:${planeta}:${slot}`;

  function desenhar() {
    const L = camadas(estado);
    while (imgs.children.length > L.length) imgs.lastChild.remove();
    L.forEach((f, i) => { let im = imgs.children[i]; if (!im) { im = document.createElement('img'); im.alt = ''; im.draggable = false; im.decoding = 'async'; imgs.append(im); } const src = A + f + '.png'; if (im.getAttribute('src') !== src) im.setAttribute('src', src); });
    vazio.hidden = estado.etapa > 0; olho.hidden = true;
    el.setAttribute('aria-label', `Boneco de Neve: ${estado.etapa === 6 ? 'pronto' : 'etapa ' + estado.etapa + ' de 6'}. Toque para montar ou personalizar`);
    if (dlg && dlg.open) menu();
  }
  // olhos: piscar a cada 3–5 s; às vezes olhar para um lado. Um só temporizador, parado fora da tela e fora do planeta.
  function agendarOlho() {
    clearTimeout(tOlho); tOlho = 0;
    if (!naTela || !planeta || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    tOlho = setTimeout(async () => {
      if (temOlhos(estado)) {
        const seq = Math.random() < .3 ? [[Math.random() < .5 ? 'esquerda' : 'direita', 900]] : [['meio', 100], ['fechados', 100], ['meio', 100]];
        for (const [f, ms] of seq) { olho.src = A + `olhos_${f}.png`; olho.hidden = false; await new Promise(r => setTimeout(r, ms)); }
        olho.hidden = true;
      }
      agendarOlho();
    }, 2800 + Math.random() * 2200);
  }
  async function carregar() {
    online = !!(S() && S().logado());
    if (online) {
      try { const r = await S().estado(planeta, slot); estado = validar(r.estado); podeEditar = !!r.pode_editar; } catch (e) {}
    } else {
      podeEditar = true; try { estado = validar(JSON.parse(localStorage.getItem(chave()) || 'null') || padrao()); } catch (e) { estado = padrao(); }
    }
    desenhar();
  }
  async function salvar(novo) {
    if (salvando || !podeEditar) return;
    const antes = estado; estado = validar(novo); desenhar();
    if (!online) { try { localStorage.setItem(chave(), JSON.stringify(estado)); } catch (e) {} return; }
    salvando = true;
    try { const r = await S().salvar(planeta, slot, estado); estado = validar(r.estado); }
    catch (e) { estado = antes; aviso(e.message); }
    finally { salvando = false; desenhar(); }
  }
  function aviso(t) { if (dlg) dlg.querySelector('.bneve-aviso').textContent = t || ''; }

  function opcoes(nome, lista, atual, ic, liberado) {
    return `<h3>${nome}</h3><div class="bneve-op">${lista.map(v => `<button type="button" data-k="${ic}" data-v="${v}" aria-pressed="${v === atual}" aria-label="${nome}: ${v.replace('_', ' ')}"${liberado ? '' : ' disabled'}>${v === 'nenhum' ? 'Sem' : `<img src="${A}ic/${ic}_${v}.png" alt="">`}</button>`).join('')}</div>`;
  }
  function menu() {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'bneve-dlg'; dlg.setAttribute('aria-label', 'Boneco de Neve'); document.body.append(dlg);
      dlg.addEventListener('click', e => {
        if (e.target === dlg) return dlg.close();
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        aviso('');
        if (b.classList.contains('x')) return dlg.close();
        if (b.dataset.acao === 'montar') return salvar({ ...estado, etapa: estado.etapa + 1 });
        if (b.dataset.acao === 'recomecar') return salvar({ ...estado, etapa: 0 });
        const k = b.dataset.k, v = b.dataset.v;
        if (k === 'cachecois') salvar({ ...estado, cachecol: v });
        else if (k === 'chapeus') salvar({ ...estado, chapeu: v === 'nenhum' ? 'nenhum' : v });
        else if (k === 'botoes') salvar({ ...estado, botoes: v });
        else if (k === 'parte') salvar({ ...estado, [v]: !estado[v] });
      });
    }
    const e = estado, ed = podeEditar && !salvando;
    const chapeuIc = v => v; // ícones: chapeus_cartola, chapeus_cartola_azul…
    dlg.innerHTML = `<div class="in">
      <div class="top"><h2>Boneco de Neve</h2><button type="button" class="x" aria-label="Fechar">×</button></div>
      <div class="bneve-bar" role="progressbar" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${e.etapa}"><i style="width:${(e.etapa / 6 * 100).toFixed(0)}%"></i></div>
      <div class="etp">Etapa ${e.etapa} de 6 — ${ETAPAS[e.etapa]}</div>
      ${e.etapa < 6 ? `<button type="button" class="btn" data-acao="montar"${ed ? '' : ' disabled'}>Montar: ${ETAPAS[e.etapa + 1]}</button>` : ''}
      <div class="bneve-aviso" role="status">${podeEditar ? '' : 'Só o Dono pode mudar este boneco de neve.'}</div>
      ${e.etapa >= 4 ? `<h3>Partes</h3><div class="bneve-op">
        <button type="button" data-k="parte" data-v="rosto" aria-pressed="${e.rosto}" aria-label="Rosto"${ed ? '' : ' disabled'}><img src="${A}ic/rosto_nariz.png" alt=""></button>
        ${e.etapa >= 5 ? `<button type="button" data-k="parte" data-v="bracos" aria-pressed="${e.bracos}" aria-label="Braços"${ed ? '' : ' disabled'}><img src="${A}ic/bracos_esquerdo.png" alt=""></button>` : ''}</div>` : ''}
      ${e.etapa >= 5 ? opcoes('Botões', BOTOES, e.botoes, 'botoes', ed) : ''}
      ${e.etapa >= 6 ? opcoes('Cachecol', [...CORES, 'nenhum'], e.cachecol, 'cachecois', ed) + opcoes('Cartola', CHAPEUS.map(chapeuIc), e.chapeu, 'chapeus', ed) : ''}
      ${e.etapa > 0 ? `<button type="button" class="btn sec" data-acao="recomecar"${ed ? '' : ' disabled'}>Recomeçar do zero</button>` : ''}
    </div>`;
  }
  function abrir() { carregar().then(() => { menu(); if (!dlg.open) dlg.showModal(); }); }

  function criar(elemento) {
    if (!document.getElementById('bneveCss')) { const st = document.createElement('style'); st.id = 'bneveCss'; st.textContent = CSS; document.head.append(st); }
    el = elemento; el.classList.add('bneve'); el.setAttribute('role', 'button');
    el.innerHTML = '<div class="bneve-q"><span class="bneve-vazio"></span><div class="bneve-imgs"></div><img class="bneve-olho" alt="" hidden></div>';
    imgs = el.querySelector('.bneve-imgs'); olho = el.querySelector('.bneve-olho'); vazio = el.querySelector('.bneve-vazio');
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { naTela = es[es.length - 1].isIntersecting; agendarOlho(); }, { rootMargin: '60px' }).observe(el); else naTela = true;
    document.addEventListener('visibilitychange', agendarOlho);
    addEventListener('lumi:conectado', () => { if (planeta) carregar(); });
    return { tocar: abrir, planeta: trocarPlaneta };
  }
  // chamada pelo mundo: liga no planeta de inverno, desliga (timers parados) nos outros
  function trocarPlaneta(id) {
    const p = PLANETAS.includes(id) ? id : '';
    if (p === planeta) return !!p;
    planeta = p; clearInterval(tSync); tSync = 0;
    if (p) { carregar(); tSync = setInterval(() => { if (naTela && !document.hidden && !(dlg && dlg.open) && online) carregar(); }, 30000); } // pega mudanças feitas por outros
    agendarOlho();
    return !!p;
  }
  window.LumiBonecoNeve = { criar, PLANETAS, camadas, validar };
})();
