// efeito_flocos_neve_001 — neve caindo automática no planeta de neve.
// 6 flocos PNG como partículas, 3 profundidades (fundo e meio atrás dos objetos; frente na frente do personagem),
// queda suave com balanço e vento, rotação contínua, loop sem cortes. Não bloqueia toques.
// Leve para celular: cada floco é animado pela GPU (Web Animations só com transform), sem JavaScript por quadro
// e sem redesenhar a tela inteira. Aparelhos fracos recebem menos flocos.
// Intensidade por planeta em INTENSIDADE (quantidade simultânea; 0 = sem neve).
(() => {
  const INTENSIDADE = { glacius: 90 };
  const A = 'assets/flocos/', N_IMG = 6;
  const CAMADAS = [ // fração dos flocos, tamanho (px), velocidade (px/s), opacidade
    { nome: 'fundo', parte: .5, tam: [7, 13], vel: [22, 38], op: [.35, .55] },
    { nome: 'meio', parte: .35, tam: [13, 22], vel: [38, 60], op: [.6, .85] },
    { nome: 'frente', parte: .15, tam: [24, 38], vel: [60, 90], op: [.75, .95] }];
  const FRACO = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const CSS = `.mfloco{position:absolute;inset:0;overflow:hidden;pointer-events:none;contain:strict}
  .mfloco i{position:absolute;left:0;top:0;will-change:transform}.mfloco img{display:block;width:100%;height:100%;will-change:transform}`;
  let atras = null, frente = null, pg = null, ativo = '', anims = [], larg = 0, alt = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function montar() {
    if (atras) return true;
    pg = document.getElementById('pg-mundo'); const land = document.getElementById('mLand'), stage = document.getElementById('mStage');
    if (!pg || !land || !stage) return false;
    const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
    atras = document.createElement('div'); atras.className = 'mfloco'; atras.setAttribute('aria-hidden', 'true');
    frente = document.createElement('div'); frente.className = 'mfloco'; frente.setAttribute('aria-hidden', 'true');
    land.after(atras); stage.after(frente);
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { if (ativo && (Math.abs(pg.clientWidth - larg) > 40 || Math.abs(pg.clientHeight - alt) > 80)) { const a = ativo; ativo = ''; planeta(a); } }, 300); });
    return true;
  }
  function limpar() { anims.forEach(a => a.cancel()); anims = []; if (atras) { atras.textContent = ''; frente.textContent = ''; } }
  function criar(qtd) {
    larg = pg.clientWidth; alt = pg.clientHeight;
    const fa = document.createDocumentFragment(), ff = document.createDocumentFragment();
    for (const c of CAMADAS) for (let k = 0; k < Math.round(qtd * c.parte); k++) {
      const s = rnd(...c.tam), v = rnd(...c.vel), x = rnd(-20, larg + 20), amp = rnd(8, 26) * (s / 20);
      const vento = rnd(10, 30) * (v / 60); // os da frente andam mais com o vento
      const i = document.createElement('i'), im = document.createElement('img');
      i.style.cssText = `width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;opacity:${rnd(...c.op).toFixed(2)}`;
      im.src = A + `floco_${String(1 + ((Math.random() * N_IMG) | 0)).padStart(2, '0')}.png`; im.alt = ''; im.decoding = 'async';
      i.append(im); (c.nome === 'frente' ? ff : fa).append(i);
      if (RM.matches) { i.style.transform = `translate(${x}px,${rnd(0, alt)}px)`; continue; } // movimento reduzido: neve parada
      // queda: de cima da tela até abaixo dela, balançando de um lado para o outro e indo com o vento
      const dur = (alt + 2 * s) / v * 1000, passos = 6, kf = [];
      for (let p = 0; p <= passos; p++) {
        const f = p / passos, lado = p === 0 || p === passos ? 0 : (p % 2 ? amp : -amp);
        kf.push({ transform: `translate3d(${(x + lado + vento * f * dur / 1000).toFixed(1)}px,${(-s + f * (alt + 2 * s)).toFixed(1)}px,0)`, easing: 'ease-in-out' });
      }
      anims.push(i.animate(kf, { duration: dur, iterations: Infinity, delay: -Math.random() * dur }));
      const giro = rnd(.6, 1) * (Math.random() < .5 ? -360 : 360);
      anims.push(im.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${giro}deg)` }], { duration: rnd(6000, 14000), iterations: Infinity }));
    }
    atras.append(fa); frente.append(ff);
  }
  // chamada pelo mundo a cada desenho; liga ao entrar no planeta com neve e desliga ao sair
  function planeta(id) {
    const qtd = Math.round((INTENSIDADE[id] || 0) * (FRACO ? .6 : 1)), chave = qtd ? id : '';
    if (chave === ativo) return;
    ativo = chave;
    if (!montar()) return;
    limpar();
    if (qtd) criar(qtd);
  }
  window.LumiFlocos = { planeta, INTENSIDADE };
})();
