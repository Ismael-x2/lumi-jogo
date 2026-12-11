'use strict';
// Roleta Premium — protótipo de teste (ui_roleta_premium_001). Saldo, custo e sorteio são locais e fictícios.
// tier: 'lendario' = card com brilho dourado; 'epico' = card com brilho roxo. kind: 'traje' pode ser equipado no Armário.
const rewards=[
 ['asas_celestiais','Asas Celestiais','Permanente','lendario'],['bau_epico','Baú Épico','1 unidade','epico'],['cristais','Cristais','×500','epico'],
 ['ticket','Ticket de Invocação','×10','epico'],['pocao','Poção EXP','×5','epico'],['ouro','Ouro','×100.000','epico'],
 ['fragmentos','Fragmentos Épicos','×50','epico'],['gema','Gema Suprema','×3','lendario'],['skin','Skin Aleatória','Épica+','lendario'],
 ['essencia','Essência','×20','epico'],['anel','Anel Lendário','1 unidade','lendario'],['arma','Arma Lendária','1 unidade','lendario']
].map(([id,name,detail,tier])=>({id,name,detail,tier,kind:'item',icon:`assets/${id}_a.png`,blend:false}));
// traje real do catálogo do Armário (teste)
rewards.push({id:'traje_samurai_caveira',name:'Samurai Caveira',detail:'Traje completo',tier:'lendario',kind:'traje',
 skinId:'skin_samurai_caveira_001',icon:'assets/traje_samurai_caveira.png',card:'assets/traje_samurai_caveira_card.png',blend:false});
const TRAJE=rewards.length-1;
const N=12,COST=300,STEP=360/N;const $=id=>document.getElementById(id);
const startSlots=()=>{const s=rewards.slice(0,N).map((_,i)=>i);s[0]=TRAJE;return s};
let slots=startSlots(),active=0,balance=12750,rotation=0,busy=false,history=[],won=[];
// TESTE: o próximo giro para no traje (posição 1). Depois volta ao sorteio uniforme.
let forceNext=0;
const ns='http://www.w3.org/2000/svg';function el(name,attrs={},content){const node=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);if(content!==undefined)node.textContent=content;return node;}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function pt(r,d){const a=(d-90)*Math.PI/180;return [300+r*Math.cos(a),300+r*Math.sin(a)];}
function draw(){const root=$('wheel');root.replaceChildren();const defs=el('defs');for(let i=0;i<2;i++){const g=el('radialGradient',{id:'grad'+i});g.append(el('stop',{offset:'0%','stop-color':'#431153'}),el('stop',{offset:'70%','stop-color':i?'#431658':'#622286'}),el('stop',{offset:'100%','stop-color':i?'#1d0e2b':'#2d1040'}));defs.append(g);}root.append(defs);const wheel=el('g',{id:'rotor',transform:`rotate(${rotation} 300 300)`});for(let i=0;i<N;i++){const d=i*STEP,r=rewards[slots[i]],p1=pt(296,d-STEP/2),p2=pt(296,d+STEP/2),[x,y]=pt(218,d);const group=el('g');group.append(el('path',{d:`M300 300 L${p1.join(' ')} A296 296 0 0 1 ${p2.join(' ')} Z`,fill:i===active?'#79502a':`url(#grad${i%2})`,stroke:'#e2b765','stroke-width':2}));const inner=el('g',{transform:`translate(${x} ${y}) rotate(${d})`});inner.append(el('image',{href:r.icon,x:-44,y:-43,width:88,height:66,style:r.blend?'mix-blend-mode:screen':''}));inner.append(el('text',{x:0,y:38,'text-anchor':'middle',fill:'#fff0d1','font-size':13,'font-weight':700},r.kind==='traje'?'Traje':r.detail==='1 unidade'?r.name.split(' ')[0]:r.detail));group.append(inner);wheel.append(group);}root.append(wheel);}
let tab='premios';
function render(){draw();$('balance').textContent=balance.toLocaleString('pt-BR');$('instruction').textContent=`2. Escolha o prêmio para a posição ${active+1}.`;
 $('slots').replaceChildren();slots.forEach((r,i)=>{const b=document.createElement('button');b.className='slot'+(active===i?' active':'');b.disabled=busy;b.setAttribute('aria-pressed',String(active===i));b.title=`Posição ${i+1}: ${rewards[r].name}`;b.innerHTML=`<span>${i+1}</span><img src="${rewards[r].icon}" alt=""${rewards[r].blend?'':' style="mix-blend-mode:normal"'}><span>${esc(rewards[r].name)}</span>`;b.onclick=()=>{active=i;render()};$('slots').append(b);});
 $('prizes').replaceChildren();rewards.forEach((r,i)=>{const b=document.createElement('button');b.className='prize'+(slots[active]===i?' chosen':'');b.disabled=busy;b.setAttribute('aria-pressed',String(slots[active]===i));b.innerHTML=`<img src="${r.icon}" alt=""${r.blend?'':' style="mix-blend-mode:normal"'}><span>${esc(r.name)}</span><strong>${esc(r.detail)}</strong>`;b.onclick=()=>{slots[active]=i;$('result').textContent=`Posição ${active+1}: ${r.name}.`;render()};$('prizes').append(b);});
 $('spin').disabled=busy||balance<COST;$('reset').disabled=busy;
 for(const t of document.querySelectorAll('[data-tab]')){const on=t.dataset.tab===tab;t.setAttribute('aria-selected',String(on));}
 $('pane-premios').hidden=tab!=='premios';$('pane-itens').hidden=tab!=='itens';
 $('wonList').innerHTML=won.length?won.map(r=>`<div class="prize won-${r.tier}"><img src="${r.icon}" alt=""${r.blend?'':' style="mix-blend-mode:normal"'}><span>${esc(r.name)}</span><strong>${esc(r.detail)}</strong></div>`).join(''):'<p class="muted">Nenhum item ganho ainda. Itens que não são roupa aparecem aqui.</p>';
 $('wonCount').textContent=won.length?` (${won.length})`:'';
}
function randomSlot(){const a=new Uint32Array(1),limit=2**32-(2**32%N);do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%N;}
function spin(){if(busy||balance<COST)return;busy=true;balance-=COST;const winner=forceNext!==null?forceNext:randomSlot();forceNext=null;const reward=rewards[slots[winner]];render();$('result').textContent='Girando...';const mod=((rotation%360)+360)%360,desired=(360-winner*STEP)%360,delta=(desired-mod+360)%360;const from=rotation,to=rotation+360*5+delta;const rotor=$('rotor'),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?100:4200;let t0;function tick(t){if(t0===undefined)t0=t;const p=Math.min(1,(t-t0)/duration),ease=1-Math.pow(1-p,4);rotor.setAttribute('transform',`rotate(${from+(to-from)*ease} 300 300)`);if(p<1)requestAnimationFrame(tick);else{rotation=to;busy=false;history.unshift(`${reward.name} — ${reward.detail}`);if(reward.kind!=='traje')won.unshift(reward);$('history').textContent='Últimos prêmios: '+history.slice(0,5).join(' • ');$('result').textContent=`Você ganhou: ${reward.name} — ${reward.detail}!`;render();showWin(reward);}}requestAnimationFrame(tick);}

// ---------- card do prêmio (aparece por cima da página do Armário quando possível)
const host=(()=>{try{if(window.parent!==window&&window.parent.document)return window.parent}catch(e){}return window})();
const CSS=`
.rw-back{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:rgba(10,4,20,.45);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:rwFade .25s ease-out}
.rw-card{position:relative;width:min(340px,88vw);padding:26px 22px 20px;border-radius:22px;text-align:center;color:#fff6e4;font-family:system-ui,sans-serif;overflow:hidden;
 background:linear-gradient(160deg,rgba(124,52,190,.55),rgba(42,14,72,.62) 55%,rgba(16,8,30,.7));backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);
 border:1px solid rgba(255,255,255,.18);animation:rwPop .5s cubic-bezier(.2,1.4,.4,1)}
.rw-card::before{content:"";position:absolute;inset:-30%;background:conic-gradient(from 0deg,transparent 0 60%,var(--rw-c) 75%,transparent 90%);animation:rwSpin 5s linear infinite;opacity:.35;filter:blur(28px);z-index:0;pointer-events:none}
.rw-card::after{content:"";pointer-events:none;z-index:2;position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.28) 50%,transparent 65%);transform:translateX(-120%);animation:rwSweep 2.6s ease-in-out .4s infinite}
.rw-card.lendario{--rw-c:#ffd36e;box-shadow:0 0 0 1px #ffd36e88,0 0 34px #f2b84a99,0 0 90px #d9902f55,inset 0 0 40px #ffcf6a33}
.rw-card.epico{--rw-c:#d58cff;box-shadow:0 0 0 1px #d58cff88,0 0 34px #b45cf099,0 0 90px #8a2ed955,inset 0 0 40px #c77dff33}
.rw-glow{position:absolute;left:50%;top:38%;width:220px;height:220px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,var(--rw-c) 0,transparent 65%);opacity:.45;filter:blur(8px);animation:rwPulse 1.8s ease-in-out infinite;z-index:0}
.rw-card>*:not(.rw-glow){position:relative;z-index:1}
.rw-k{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#f1dcff;opacity:.85}
.rw-img{width:170px;height:140px;object-fit:contain;margin:10px auto 4px;display:block;filter:drop-shadow(0 6px 18px var(--rw-c))}
.rw-n{font:700 24px Georgia,serif;margin:4px 0 2px;color:#fff;text-shadow:0 0 14px var(--rw-c)}
.rw-d{font-size:14px;color:#efdcff;margin-bottom:16px}
.rw-b{display:block;width:100%;padding:12px;border-radius:12px;border:0;font:700 16px system-ui,sans-serif;cursor:pointer;color:#2a1200;background:linear-gradient(#ffe7a3,#e0a640);box-shadow:0 4px 18px #e0a64066}
.rw-card.epico .rw-b{color:#fff;background:linear-gradient(#c46cff,#7a2bc4);box-shadow:0 4px 18px #9b45e066}
.rw-x{margin-top:8px;background:none;border:0;color:#e6d4ff;font:14px system-ui,sans-serif;cursor:pointer;padding:6px}
.rw-b:focus-visible,.rw-x:focus-visible{outline:3px solid #fff;outline-offset:3px}
@keyframes rwFade{from{opacity:0}}@keyframes rwPop{from{transform:scale(.6);opacity:0}}@keyframes rwSpin{to{transform:rotate(360deg)}}
@keyframes rwSweep{to{transform:translateX(120%)}}@keyframes rwPulse{50%{opacity:.75;transform:translate(-50%,-50%) scale(1.12)}}
@media (prefers-reduced-motion:reduce){.rw-back,.rw-card,.rw-card::before,.rw-card::after,.rw-glow{animation:none}}`;
function showWin(r){
 const d=host.document;
 if(!d.getElementById('rw-css')){const s=d.createElement('style');s.id='rw-css';s.textContent=CSS;d.head.append(s)}
 d.getElementById('rw-back')?.remove();
 const icon=new URL(r.card||r.icon,location.href).href;
 const back=d.createElement('div');back.id='rw-back';back.className='rw-back';
 back.innerHTML=`<div class="rw-card ${r.tier}" role="dialog" aria-modal="true" aria-labelledby="rw-n"><div class="rw-glow"></div>
  <div class="rw-k">Você ganhou</div><img class="rw-img" src="${icon}" alt=""${r.blend?' style="mix-blend-mode:screen"':''}>
  <div class="rw-n" id="rw-n">${esc(r.name)}</div><div class="rw-d">${esc(r.detail)}</div>
  <button class="rw-b" id="rw-act">${r.kind==='traje'?'Equipar':'Ver em Itens ganhos'}</button><button class="rw-x" id="rw-close">Fechar</button></div>`;
 d.body.append(back);
 const close=()=>{back.remove();d.removeEventListener('keydown',onKey);$('spin').focus()};
 const onKey=e=>{if(e.key==='Escape')close()};d.addEventListener('keydown',onKey);
 back.addEventListener('click',e=>{if(e.target===back)close()});
 d.getElementById('rw-close').onclick=close;
 d.getElementById('rw-act').onclick=()=>{
  if(r.kind==='traje'){
   const v=host.__vest;
   if(v&&v.equipSkin&&v.equipSkin(r.skinId)){back.remove();d.removeEventListener('keydown',onKey)}
   else{d.getElementById('rw-act').textContent='Abra pelo Armário para equipar'}
  }else{tab='itens';render();close();$('tabItens').scrollIntoView({block:'center'})}
 };
 d.getElementById('rw-act').focus();
}
for(const ev of ['gesturestart','gesturechange'])document.addEventListener(ev,e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
addEventListener('wheel',e=>{if(e.ctrlKey)e.preventDefault()},{passive:false});
for(const t of document.querySelectorAll('[data-tab]'))t.onclick=()=>{tab=t.dataset.tab;render()};
$('spin').onclick=spin;$('reset').onclick=()=>{if(busy)return;slots=startSlots();active=0;$('result').textContent='Seleção original restaurada.';render();};render();
