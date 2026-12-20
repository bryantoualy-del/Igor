const $=id=>document.getElementById(id),rnd=n=>Math.floor(Math.random()*n)+1;function dice(n,s){let r=[];for(let i=0;i<n;i++)r.push(rnd(s));return{rolls:r,total:r.reduce((a,b)=>a+b,0)}}

function saveState(){if(!CompanionStorage.write(KEY,JSON.stringify(state)))return false;queueMicrotask(()=>window.CompanionAPI?.sync());return true}function addLog(t){state.log.unshift('T'+state.turn+' — '+t);state.log=state.log.slice(0,100);$('log').textContent=state.log.join('\n');saveState()}
function ribbonTone(title,body){let t=String(title||'').toLowerCase(),b=String(body||'').toLowerCase(),x=t+' '+b;if(/dégâts reçus|pv perdus|pv perdu/.test(x))return'damage';if(/^(soins|second souffle)$/.test(t)||/soins reçus|pv récupérés|pv rendus/.test(x))return'heal';if(/déjà|aucun|aucune|indisponible|épuis|raté|échec|impossible|invalide|rien à annuler|annul/.test(x))return'neutral';return'info'}
function companionRestConfirm(kind,detail,apply){
 let d=document.getElementById('companionRestConfirm');
 if(!d){
  let s=document.createElement('style');s.id='companionRestConfirmStyle';s.textContent=`
dialog.companion-rest-confirm{--rest-accent:#c98242;width:min(480px,calc(100% - 24px));max-height:calc(100dvh - 32px);padding:20px;border:1px solid var(--rest-accent);border-radius:20px;background:linear-gradient(150deg,#222832,#10141a);color:#f4f6f8;box-shadow:0 25px 90px #000,0 0 35px color-mix(in srgb,var(--rest-accent) 24%,transparent);text-align:center}
dialog.companion-rest-confirm::backdrop{background:#030508dc;backdrop-filter:blur(8px)}
.companion-rest-kicker{color:var(--rest-accent);font-size:.72rem;font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.companion-rest-symbol{font:800 clamp(2.4rem,9vw,4.2rem)/1 Georgia,serif;color:#f8fbff;text-shadow:0 0 26px color-mix(in srgb,var(--rest-accent) 58%,transparent);margin:9px 0 5px}
.companion-rest-question{margin:8px 0 3px;font:700 1.18rem Georgia,serif;color:#f5f7f9}
.companion-rest-detail{margin:9px auto 15px;max-width:400px;color:#bcc5ce;font-size:.86rem;line-height:1.48}
.companion-rest-actions{display:grid;grid-template-columns:1fr;gap:9px}
.companion-rest-actions button{min-height:50px;border-radius:11px;font-weight:900;padding:9px 12px}
.companion-rest-go{border:1px solid var(--rest-accent);background:linear-gradient(135deg,color-mix(in srgb,var(--rest-accent) 58%,#18202a),color-mix(in srgb,var(--rest-accent) 82%,#27303a));color:#fff;box-shadow:0 0 20px color-mix(in srgb,var(--rest-accent) 20%,transparent)}
.companion-rest-cancel{border:1px solid #4b535d;background:#20262d;color:#cbd2d9}
`;document.head.appendChild(s);
  d=document.createElement('dialog');d.id='companionRestConfirm';d.className='companion-rest-confirm';d.innerHTML='<div class="companion-rest-kicker">Récupération</div><div class="companion-rest-symbol"></div><p class="companion-rest-question"></p><div class="companion-rest-detail"></div><div class="companion-rest-actions"><button class="companion-rest-go" type="button"></button><button class="companion-rest-cancel" type="button">Annuler</button></div>';document.body.appendChild(d);
  d.querySelector('.companion-rest-cancel').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target===d)d.close()});
  d.querySelector('.companion-rest-go').onclick=()=>{let fn=d._restApply;d._restApply=null;d.close();if(fn)fn()};
 }
 let isLong=kind==='long';d.querySelector('.companion-rest-symbol').textContent=isLong?'☾':'↻';d.querySelector('.companion-rest-question').textContent=isLong?'Effectuer un repos long ?':'Effectuer un repos court ?';d.querySelector('.companion-rest-detail').textContent=detail;d.querySelector('.companion-rest-go').textContent=isLong?'Confirmer le repos long':'Confirmer le repos court';d._restApply=apply;if(!d.open)d.showModal();
}
function ribbon(title,body,actions=[]){let r=$('ribbon');clearTimeout(r._t);$('rtitle').textContent=title;$('rbody').textContent=body;r.classList.remove('tone-neutral','tone-damage','tone-heal');let tone=ribbonTone(title,body);if(tone!=='info')r.classList.add('tone-'+tone);let a=$('rActions');a.innerHTML='';actions.forEach(x=>{let b=document.createElement('button');b.textContent=x.label;b.className=x.cls||'neutral';b.onclick=()=>{closeRibbon();x.fn()};a.appendChild(b)});a.classList.toggle('show',actions.length>0);r.dataset.awaiting=actions.length?'1':'0';r.classList.remove('collapsed');r.classList.add('show');if(!actions.length)r._t=setTimeout(collapseRibbon,6500)}function collapseRibbon(){let r=$('ribbon');if(r.dataset.awaiting==='1')return;r.classList.add('show','collapsed')}function closeRibbon(){let r=$('ribbon');clearTimeout(r._t);r.dataset.awaiting='0';r.classList.remove('show','collapsed');$('rActions').classList.remove('show')}function handleRibbonClick(e){let r=$('ribbon');if(r.dataset.awaiting==='1')return;if(r.classList.contains('collapsed')){r.classList.remove('collapsed');clearTimeout(r._t);r._t=setTimeout(collapseRibbon,6500)}else if(e.target===r||e.target.id==='rtitle'||e.target.id==='rbody')collapseRibbon()}

let pendingHit=null;function askHit(title,roll,detail,onHit,onMiss,nat=null,attackId=null){pendingHit={attackKind:'weapon',nat,crit:nat===20,attackId:attackId||crypto.randomUUID(),name:title,total:Number(roll),detail,onHit,onMiss};$('hitTitle').textContent=title;$('hitRoll').textContent=roll;$('hitDetail').textContent=detail||'';$('hitModal').hidden=false;window.CompanionAPI?.sync()}function resolveHitChoice(hit){if(!pendingHit)return;let p=pendingHit;pendingHit=null;$('hitModal').hidden=true;window.__lastAttackHit=hit;(hit?p.onHit:p.onMiss)();window.CompanionAPI?.sync();queueMicrotask(renderSignature)}$('hitYes').onclick=()=>resolveHitChoice(true);$('hitNo').onclick=()=>resolveHitChoice(false);

const FX_REDUCED=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FX_PRESETS={
 strike:{tier:'micro',rune:'ᛏ',sparks:9,smoke:1,duration:520},
 superiority:{tier:'micro',rune:'ᚱ',sparks:6,smoke:0,duration:460},
 secondwind:{tier:'micro',rune:'ᛒ',sparks:7,smoke:1,duration:590},
 resource:{tier:'micro',rune:'ᛜ',sparks:5,smoke:0,duration:430},
 damage:{tier:'micro',rune:'',sparks:4,smoke:1,duration:470},
 heal:{tier:'micro',rune:'ᛒ',sparks:6,smoke:0,duration:500},
 action:{tier:'micro',rune:'ᚨ',sparks:4,smoke:0,duration:360},
 bonus:{tier:'micro',rune:'ᛒ',sparks:4,smoke:0,duration:360},
 reaction:{tier:'micro',rune:'ᚱ',sparks:4,smoke:0,duration:360},
 trip:{tier:'signature',rune:'ᛏ',sparks:15,smoke:3,shock:true,duration:720},
 menace:{tier:'signature',rune:'ᚦ',sparks:12,smoke:4,duration:760},
 push:{tier:'signature',rune:'ᚢ',sparks:16,smoke:2,duration:700},
 distract:{tier:'signature',rune:'ᛞ',sparks:12,smoke:2,duration:680},
 precise:{tier:'signature',rune:'ᛇ',sparks:9,smoke:1,duration:650},
 riposte:{tier:'signature',rune:'ᚱ',sparks:16,smoke:2,duration:720},
 opportunity:{tier:'signature',rune:'ᛉ',sparks:14,smoke:2,duration:700},
 gwm:{tier:'signature',rune:'ᚺ',sparks:18,smoke:3,shock:true,duration:760},
 dwarven:{tier:'signature',rune:'ᛟ',sparks:12,smoke:3,shock:true,duration:760},
 aura:{tier:'signature',rune:'ᚠ',sparks:16,smoke:3,shock:true,duration:720},
 command:{tier:'signature',rune:'ᚱ',sparks:11,smoke:1,duration:650},
 surge:{tier:'major',rune:'ᛋ',sparks:28,smoke:5,shock:true,duration:980},
 breath:{tier:'major',rune:'ᚠ',sparks:30,smoke:7,cone:true,duration:1120},
 crit:{tier:'major',rune:'ᛏ',sparks:44,smoke:6,shock:true,doubleShock:true,duration:1180},
 execute:{tier:'major',rune:'ᚺ',sparks:30,smoke:6,shock:true,duration:980}
};

function abilityActivationFX(type){
  if(FX_REDUCED)return;
  const key={surge:'surge',secondwind:'second',resource:'indom',dwarven:'dwarf',breath:'breath',command:'command',riposte:'riposte'}[type];
  const row=key&&document.querySelector('[data-quick-ability="'+key+'"]');if(!row)return;
  row.classList.remove('ability-activated');void row.offsetWidth;row.classList.add('ability-activated');
  clearTimeout(row._abilityFxTimer);row._abilityFxTimer=setTimeout(()=>row.classList.remove('ability-activated'),700);
}
function triggerFX(type,opts={}){
  abilityActivationFX(type);
  if(FX_REDUCED)return;
  const layer=$('fxLayer'),cfg=FX_PRESETS[type]||FX_PRESETS.strike;
  if(!layer)return;
  while(layer.children.length>=4)layer.firstElementChild?.remove();
  const scene=document.createElement('div');
  scene.className='fx-scene fx-'+type+' fx-tier-'+cfg.tier;
  scene.style.setProperty('--fx-duration',(cfg.duration/1000)+'s');
  if(opts.x)scene.style.setProperty('--fx-x',opts.x);
  if(opts.y)scene.style.setProperty('--fx-y',opts.y);
  scene.innerHTML='<i class="fx-vignette"></i><i class="fx-core"></i><i class="fx-ring"></i><i class="fx-line"></i><i class="fx-rune"></i>'+(cfg.shock?'<i class="fx-shock"></i>':'')+(cfg.doubleShock?'<i class="fx-shock fx-shock-2"></i>':'')+(cfg.cone?'<i class="fx-cone"></i><i class="fx-cone fx-cone-trail"></i>':'');
  const rune=scene.querySelector('.fx-rune');if(rune)rune.textContent=cfg.rune||'';
  const compact=window.innerWidth<768,tablet=window.innerWidth>=768&&window.innerWidth<=1100;
  const sparkCap=compact?Math.min(cfg.sparks,18):tablet?Math.min(cfg.sparks,26):cfg.sparks;
  for(let i=0;i<sparkCap;i++){
    const p=document.createElement('span');p.className='fx-spark';
    p.style.setProperty('--angle',(rnd(360))+'deg');
    if(type==='breath'){p.style.setProperty('--forge-travel',(25+rnd(40))+'vw');p.style.setProperty('--forge-rise',(rnd(240)-120)+'px');}
    p.style.setProperty('--dist',(38+rnd(cfg.tier==='major'?190:cfg.tier==='signature'?135:80))+'px');
    p.style.setProperty('--spark-l',(6+rnd(cfg.tier==='major'?18:12))+'px');
    p.style.setProperty('--delay',(i*Math.max(.006,(cfg.duration/1000)/(sparkCap*5)))+'s');
    scene.appendChild(p);
  }
  const smokeCap=compact?Math.min(cfg.smoke||0,3):cfg.smoke||0;
  for(let i=0;i<smokeCap;i++){
    const s=document.createElement('span');s.className='fx-smoke';
    s.style.setProperty('--smoke-size',(52+rnd(cfg.tier==='major'?130:90))+'px');
    s.style.setProperty('--sx',(rnd(160)-80)+'px');s.style.setProperty('--sy',(-30-rnd(120))+'px');
    s.style.setProperty('--delay',(i*.045)+'s');scene.appendChild(s);
  }
  layer.appendChild(scene);
  window.setTimeout(()=>scene.remove(),cfg.duration+120);
}

$('hp').onchange=e=>{if(window.IgorMRC){window.IgorMRC.set('hp',e.target.value);render();}else{state.hp=Math.max(0,Math.min((state.maxHp||MAXHP),+e.target.value||0));render()}};function hp(d){if(d<0&&state.tempHp>0){let absorb=Math.min(state.tempHp,-d);state.tempHp-=absorb;d+=absorb;if(state.tempHp===0)state.tempSource=''}state.hp=Math.max(0,Math.min((state.maxHp||MAXHP),state.hp+d));render()}function applyDamage(amount){let n=Math.max(0,Number(amount)||0);if(!n)return;let beforeHp=state.hp,beforeTemp=state.tempHp,rest=n;if(state.tempHp>0){let absorb=Math.min(state.tempHp,rest);state.tempHp-=absorb;rest-=absorb;if(state.tempHp===0)state.tempSource=''}state.hp=Math.max(0,state.hp-rest);let absorbed=beforeTemp-state.tempHp,actual=beforeHp-state.hp;triggerFX('damage');addLog('Dégâts reçus : '+n+(absorbed?' • '+absorbed+' absorbés par PV temporaires':'')+' • '+actual+' aux PV');ribbon('Dégâts reçus','−'+n+' annoncé'+(absorbed?' • '+absorbed+' absorbés':'')+'\nPV : '+state.hp+'/'+(state.maxHp||MAXHP));render()}
function applyHealing(amount){let n=Math.max(0,Number(amount)||0);if(!n)return;let before=state.hp;state.hp=Math.min((state.maxHp||MAXHP),state.hp+n);let healed=state.hp-before;triggerFX('heal');addLog('Soins reçus : +'+healed+' PV');ribbon('Soins','+'+healed+' PV\nPV : '+state.hp+'/'+(state.maxHp||MAXHP));render()}
async function applyHpPrompt(kind){let raw=(await RPGDialogs.prompt(kind==='damage'?'Combien de dégâts ?':'Combien de PV soignés ?','5'));if(raw===null)return;let n=Math.max(0,Number(raw)||0);kind==='damage'?applyDamage(n):applyHealing(n)}

async function setTempHp(amount,source='Manuel'){amount=Math.max(0,Number(amount)||0);source=String(source||'Manuel').trim().slice(0,80)||'Manuel';if(amount===0){state.tempHp=0;state.tempSource='';render();return true}if(state.tempHp>0&&state.tempSource&&state.tempSource!==source){if(!(await RPGDialogs.confirm('Tu as déjà '+state.tempHp+' PV temporaires ('+state.tempSource+'). Remplacer par '+amount+' PV temporaires ('+source+') ?'))){addLog('PV temporaires conservés : '+state.tempHp+' ('+state.tempSource+').');return false}}state.tempHp=amount;state.tempSource=source;render();return true}
async function promptTempHp(){let raw=(await RPGDialogs.prompt('Combien de PV temporaires ?',String(state.tempHp||0)));if(raw===null)return;let amount=Math.max(0,Number(raw)||0);if(amount===0){clearTemp();return}let source=(await RPGDialogs.prompt('Source des PV temporaires',state.tempSource||'Manuel'));if(source===null)return;if((await setTempHp(amount,source))){addLog('PV temporaires : '+state.tempHp+' ('+state.tempSource+').');ribbon('PV temporaires',state.tempHp+' PV temporaires · '+state.tempSource)}}
async function setTempManual(){let amount=$('tempManual')?.value||0,source=$('tempSourceManual')?.value||'Manuel';if(window.IgorMRC){return window.IgorMRC.set('tempHp',amount,{source});}if((await setTempHp(amount,source))){addLog('PV temporaires : '+state.tempHp+' ('+state.tempSource+').');ribbon('PV temporaires',state.tempHp+' PV temporaires · '+state.tempSource)}}
function clearTemp(){if(window.IgorMRC)return window.IgorMRC.set('tempHp',0);state.tempHp=0;state.tempSource='';render();addLog('PV temporaires effacés.');ribbon('PV temporaires','PV temporaires effacés.')}
function updateDamagePreview(){let field=$('incomingDamage'),box=$('damagePreview');if(!field||!box)return;let amount=Math.max(0,Number(field.value)||0);if(!amount){box.className='damage-preview';box.textContent='Saisis les dégâts pour voir la répartition avant de les appliquer.';return}let absorbed=Math.min(state.tempHp||0,amount),hpLoss=Math.min(state.hp,Math.max(0,amount-absorbed));box.className='damage-preview';box.innerHTML='<strong>Aperçu :</strong> '+absorbed+' sur les PV temporaires · '+hpLoss+' sur les PV.'}
function quickIncomingDamage(amount){let field=$('incomingDamage');if(!field)return;field.value=amount;updateDamagePreview()}
function applyIncomingDamage(){let field=$('incomingDamage'),box=$('damagePreview'),amount=Math.max(0,Number(field?.value)||0);if(!amount)return;let beforeHp=state.hp,beforeTemp=state.tempHp,source=state.tempSource;applyDamage(amount);let absorbed=beforeTemp-state.tempHp,hpLoss=beforeHp-state.hp;if(field)field.value='';if(box){box.className='damage-preview result';box.textContent='Appliqué · '+absorbed+' PV temp absorbés'+(absorbed&&source?' ('+source+')':'')+' · '+hpLoss+' PV perdus · '+state.hp+'/'+(state.maxHp||MAXHP)+' PV restants.'}}function changeSup(d){if(window.IgorMRC)return window.IgorMRC.delta('sup',d);setResource('sup',Math.max(0,Math.min(igorPoolMax('sup'),state.sup+d)))}

function toggleLog(){$('log').classList.toggle('open')}async function resetAll(){if(!(await RPGDialogs.confirm('Réinitialiser tout le compagnon ?')))return;localStorage.removeItem(KEY);window.CompanionV3?.clearAll();location.reload()}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));b.classList.add('active');$(b.dataset.tab).classList.add('active')});
function switchCombatSubtab(id){document.querySelectorAll('[data-combat-subtab]').forEach(b=>{let on=b.dataset.combatSubtab===id;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))});document.querySelectorAll('[data-combat-pane]').forEach(p=>p.classList.toggle('active',p.dataset.combatPane===id));}
document.querySelectorAll('[data-combat-subtab]').forEach(b=>b.onclick=()=>switchCombatSubtab(b.dataset.combatSubtab));
$('incomingDamage').oninput=updateDamagePreview;
$('tempHpInput').onchange=e=>{if(window.IgorMRC){window.IgorMRC.set('tempHp',e.target.value);render();}else{state.tempHp=Math.max(0,Math.floor(Number(e.target.value)||0));state.tempSource=state.tempHp?'Manuel':'';render();}};

function chooseAttackTarget(onChoose, allowAnnounced) {
  const dialog = $('igorTargetPicker');
  if (dialog.open) return;
  const list = $('igorTargetChoices');
  const targets = window.RPGConnect.getTargets();
  const selected = RPGConnect.getStatus().target;
  list.replaceChildren();
  function addChoice(label, target = null) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.setAttribute('aria-pressed', String(!!target && target.id === selected?.id));
    const details = target ? [
      target.boss ? 'Boss' : '',
      ...target.conditions.map(condition => condition.name),
      Number.isFinite(target.healthGauge) ? 'Santé ' + target.healthGauge + ' %' : '',
    ].filter(Boolean) : [];
    if (details.length) {
      const summary = document.createElement('small');
      summary.textContent = details.join(' · ');
      button.append(document.createElement('br'), summary);
    }
    button.onclick = () => {
      if (!RPGConnect.selectTarget(target?.id ?? null)) {
        dialog.close();
        ribbon('Cible', 'Cette cible a quitté le combat.');
        return;
      }
      dialog.close();
      onChoose();
    };
    list.append(button);
  }
  targets.forEach((target, index) => {
    const duplicate = targets.filter(other => other.name === target.name).length > 1;
    addChoice(duplicate ? target.name + ' · ' + (index + 1) : target.name, target);
  });
  if (allowAnnounced) addChoice('Cible annoncée à la table');
  if (!list.childElementCount) {
    ribbon('Cible', 'Aucune cible disponible dans Encounter.');
    return;
  }
  dialog.showModal();
}
