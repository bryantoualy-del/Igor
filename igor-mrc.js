/* Igor native adapter — MRC v1.1; no resource action, roll, FX or network override. */
(()=>{'use strict';
const core=window.RPGMRC;
const bridge=window.__CompanionBridge;
const pools={sup:'Supériorité · d8',surge:'Fougue',second:'Second souffle',hitDice:'Dés de vie · d10',javelins:'Javelines',courage:'Marque de courage',ward:'Bouclier de l’étendard'};
const aliases={superiorityDice:'sup',fougue:'surge',secondWind:'second',bannerCourage:'courage',bannerWard:'ward'};
const reverse=Object.fromEntries(Object.entries(aliases).map(([k,v])=>[v,k]));
const fields={hp:'PV',tempHp:'PV temporaires',baseAc:'CA de base',acAdjustment:'Ajustement CA',action:'Action principale',bonus:'Action bonus',reaction:'Réaction',movement:'Mouvement disponible',movementRemaining:'Mouvement restant (m)',extraAction:'Action supplémentaire Fougue',attacksLeft:'Frappes restantes',attacksMax:'Frappes prévues',speechUsed:'Chef inspirant disponible',bannerOpen:'Étendard déployé',courageDuration:'Courage : tours restants',wardDuration:'Bouclier : tours restants',protectBonus:'Bonus d’échange protecteur',protectDuration:'Échange : tours restants',dodging:'Esquive active'};
const booleanFields=new Set(['action','bonus','reaction','movement','extraAction','speechUsed','bannerOpen','dodging']);
const guidedKeys=new Set(['hp','tempHp','baseAc','acAdjustment','action','bonus','reaction','movement','movementRemaining',...Object.keys(pools)]);
let status, quick, advanced, running=false;
const own=()=>window.RPGResolution?.free()!==false||(!window.RPGConnect?.getStatus()?.connected&&!state.rpgHealthAuthorityActive);
const isPool=k=>Object.hasOwn(pools,k);
const has=k=>isPool(aliases[k]||k)||Object.hasOwn(fields,k)||k==='maxHp';
const getPool=k=>({current:state[k],max:igorPoolMax(k)});
function get(k){
  if(k==='baseAc')return bridge.baseAc(state);
  if(k==='acAdjustment')return state.rpgAcAdjustment||0;
  if(['action','bonus','reaction'].includes(k))return !state.used[k];
  if(k==='movement')return state.rpgMovementAvailable;
  if(k==='movementRemaining')return state.rpgMovementRemaining;
  if(k==='speechUsed')return !state.speechUsed;
  if(k==='courageDuration'||k==='wardDuration'||k==='protectDuration')return Math.max(0,(state[k.replace('Duration','Until')]||0)-state.turn);
  return state[k];
}
function say(message,ok=false){if(status){status.textContent=message;status.dataset.ok=ok?'1':'0';}const n=advanced?.querySelector('[data-mrc-note]');if(n){n.textContent=message;n.dataset.ok=ok?'1':'0';}}
function checkLocal(){if(!own())throw Error('En Guidé, les corrections nécessitent l’accord du MJ. Passe en Table Libre pour les capacités hors contrat.');if(bridge.pending?.()||typeof issuingOrder!=='undefined'&&issuingOrder)throw Error('Résous ou annule la transaction en cours avant de corriger.');if(window.CompanionStorage?.blocked)throw Error('Sauvegarde illisible. Exporte la sauvegarde de secours.');}
function transaction(key,before,after,apply){
  checkLocal();
  if(JSON.stringify(before)===JSON.stringify(after))return true;
  window.RPGResources?.clear();
  apply();
  state.log.unshift('T'+state.turn+' — Correction manuelle · '+(pools[key]||fields[key]||key)+' : '+JSON.stringify(before)+' → '+JSON.stringify(after));
  state.log=state.log.slice(0,100);
  window.__IgorMrcCorrection=true;
  const ok=render();
  if(ok){window.CompanionAPI?.emitLocal('correction:local',{key:reverse[key]||key,before,after,reason:'Contrôle manuel Igor'});say('Correction enregistrée',true);}
  else say('Non sauvegardé : modification conservée sur cette page, réessaie ou exporte.');
  // render queues saveState -> sync; release flag after that queued synchronization.
  queueMicrotask(()=>queueMicrotask(()=>{window.__IgorMrcCorrection=false;}));
  return !!ok;
}
function pool(k,patch){
  const before=getPool(k),after=core.updatePool(before,patch);
  return transaction(k,before,after,()=>{state[k]=after.current;state.mrcMax={...state.mrcMax,[k]:after.max};});
}
function set(k,v,options={}){
  k=aliases[k]||k;
  try{
    if(!has(k))throw Error('Ressource inconnue.');
    if(!own()){
      if(!guidedKeys.has(k))throw Error('Correction locale indisponible en Guidé · utiliser la Table Libre.');
      return window.RPGCorrections?.request(reverse[k]||k,booleanFields.has(k)?v:Number(v),'Correction manuelle Igor')||false;
    }
    if(isPool(k))return pool(k,{current:v});
    const old=get(k);
    if(booleanFields.has(k)){
      if(typeof v!=='boolean')throw Error('Etat vrai/faux attendu.');
    }else if(k==='movementRemaining'){
      if(v===''||v===null||typeof v==='boolean'||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1000)throw Error('Distance hors limites.');
      v=Number(v);
    }else{
      const min=k==='acAdjustment'?-50:k==='maxHp'?1:0;
      const max=k==='hp'?state.maxHp:k==='baseAc'||k==='protectBonus'?100:k==='acAdjustment'?50:k==='attacksLeft'?state.attacksMax:k==='attacksMax'?100:k==='maxHp'||k==='tempHp'?9999:1000;
      v=core.bounded(v,min,max,fields[k]||k);
    }
    if(k==='maxHp'&&state.hp>v)throw Error('Réduis d’abord les PV actuels ou confirme dans Modifier les limites.');
    if(k==='attacksMax'&&state.attacksLeft>v)throw Error('Réduis d’abord les frappes restantes.');
    return transaction(k,old,v,()=>{
      if(k==='baseAc')state.rpgBaseAc=v;
      else if(k==='acAdjustment')state.rpgAcAdjustment=v;
      else if(k==='tempHp'){state.tempHp=v;state.tempSource=v?(String(options.source||'Manuel').trim().slice(0,80)||'Manuel'):'';state.tempMetadata={};}
      else if(['action','bonus','reaction'].includes(k)){
        state.used[k]=!v;state[k+'Used']=v?'':'Correction manuelle';
        if(k==='action'){if(!v)state.attacksLeft=0;else if(!state.attacksLeft)state.attacksLeft=Math.min(ATTACKS,state.attacksMax);}
      }else if(k==='movement'){state.rpgMovementAvailable=v;if(v&&state.rpgMovementRemaining<=0)state.rpgMovementRemaining=SPEED;if(!v)state.rpgMovementRemaining=0;}
      else if(k==='movementRemaining'){state.rpgMovementRemaining=v;state.rpgMovementAvailable=v>0;}
      else if(k==='speechUsed')state.speechUsed=!v;
      else if(k==='courageDuration'||k==='wardDuration'||k==='protectDuration'){
        if(v>0&&k!=='protectDuration')state.bannerOpen=true;
        state[k.replace('Duration','Until')]=v?state.turn+v:null;
        if(!v&&k==='protectDuration')state.protectBonus=0;
      }else if(k==='bannerOpen'){state.bannerOpen=v;if(!v)state.courageUntil=state.wardUntil=null;}
      else if(k==='attacksLeft'){state.attacksLeft=v;state.used.action=v===0;state.actionUsed=v?'Attaquer':'Correction manuelle';}
      else if(k==='protectBonus'){state.protectBonus=v;state.protectUntil=v?(state.protectUntil>state.turn?state.protectUntil:state.turn+1):null;}
      else state[k]=v;
    });
  }catch(e){say(e.message);refresh();return false;}
}
function delta(k,d){const a=isPool(k)?getPool(k):null;return set(k,(a?a.current:get(k))+d);}
async function editPool(k,current,max){
  try{
    checkLocal();
    const before=k==='hp'?{current:state.hp,max:state.maxHp}:getPool(k);
    const after=core.updatePool(before,{current,max});
    if(k==='hp'&&!after.max)throw Error('Maximum PV supérieur à zéro requis.');
    if(after.max<before.max&&after.current<before.current&&!await RPGDialogs.confirm('Réduire le maximum et la valeur courante ?'))return false;
    // Confirmation asynchronous — never apply a stale edit to a changed pool.
    const now=k==='hp'?{current:state.hp,max:state.maxHp}:getPool(k);
    if(JSON.stringify(now)!==JSON.stringify(before))throw Error('Valeur modifiée entre-temps. Rouvre la ligne pour la corriger.');
    return k==='hp'?transaction('hp',before,after,()=>{state.maxHp=after.max;state.hp=after.current;}):pool(k,after);
  }catch(e){say(e.message);return false;}
}
function replaceConditions(names){
  try{checkLocal();if(!Array.isArray(names)||names.some(n=>typeof n!=='string'))throw Error('Etats invalides.');
    const values=names.map(raw=>{const [str,turns]=raw.split('|');const name=str.trim();if(!name)return null;if(name.length>120)throw Error('Nom d’état trop long.');return {name,until:turns?.trim()?state.turn+core.bounded(turns.trim(),1,1000,'Durée'):null};}).filter(Boolean);
    if(values.length>40)throw Error('40 états maximum.');
    const clean=[...new Map(values.map(x=>[x.name,x])).values()];
    return transaction('États personnels',{names:state.rpgTableConditions||[],until:state.mrcConditionUntil||{}},clean,()=>{state.rpgTableConditions=clean.map(x=>x.name);state.mrcConditionUntil=Object.fromEntries(clean.filter(x=>x.until).map(x=>[x.name,x.until]));});
  }catch(e){say(e.message);return false;}
}
function button(label,fn,aria){const b=document.createElement('button');b.type='button';b.textContent=label;if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;return b;}
function elem(tag,text){const e=document.createElement(tag);if(text!=null)e.textContent=text;return e;}
function row(key,label){
  const r=elem('div');r.className='igor-mrc-row';r.dataset.pool=key;
  const name=elem('span',label),v=elem('output');v.dataset.mrcValue=key;
  r.append(name,button('−',()=>delta(key,-1),'Retirer : '+label),v,button('+',()=>delta(key,1),'Ajouter : '+label));
  return r;
}
function refresh(){
  if(!quick)return;
  const customRoot=quick.querySelector('[data-mrc-custom-quick]');
  const customList=state.mrcCustom||[];
  const signature=JSON.stringify(customList.map(({id,name})=>[id,name]));
  if(customRoot&&customRoot.dataset.signature!==signature){customRoot.dataset.signature=signature;customRoot.replaceChildren();for(const e of customList){const r=elem('div');r.className='igor-mrc-row';r.dataset.customId=e.id;const change=d=>{try{const live=state.mrcCustom.find(x=>x.id===e.id);const after={...live,...core.updatePool(live,{current:live.current+d})};return transaction(e.name,live,after,()=>{state.mrcCustom=state.mrcCustom.map(x=>x.id===live.id?after:x);});}catch(err){say(err.message);return false;}};r.append(elem('span',e.name),button('−',()=>change(-1),'Retirer : '+e.name),elem('output'),button('+',()=>change(1),'Ajouter : '+e.name));customRoot.append(r);}}
  for(const r of quick.querySelectorAll('[data-custom-id]')){const e=customList.find(x=>x.id===r.dataset.customId);r.querySelector('output').textContent=e.current+' / '+e.max;const bs=r.querySelectorAll('button');bs[0].disabled=!own()||e.current<=0;bs[1].disabled=!own()||e.current>=e.max;}
  for(const r of quick.querySelectorAll('[data-pool]')){
    const k=r.dataset.pool,p=isPool(k)?getPool(k):{current:get(k),max:k==='hp'?state.maxHp:9999};
    r.querySelector('output').textContent=k==='tempHp'?String(p.current):p.current+' / '+p.max;
    const bs=r.querySelectorAll('button');bs[0].disabled=p.current<=0;bs[1].disabled=p.current>=p.max;
  }
  for(const b of quick.querySelectorAll('[data-mrc-toggle]')){
    const k=b.dataset.mrcToggle,available=get(k);b.textContent=fields[k]+' · '+(available?'✓':'—');b.setAttribute('aria-pressed',String(available));b.disabled=!own()&&!guidedKeys.has(k);
  }
  if(advanced?.open&&advanced.dataset.mode!==String(own())){advanced.close();say('Mode changé · rouvre les corrections.');}
}
function numberInput(value,max=9999,min=0){const input=elem('input');input.type='number';input.inputMode='decimal';input.min=min;input.max=max;input.value=value;return input;}
function buildAdvanced(){
  advanced.replaceChildren();advanced.dataset.mode=String(own());
  const top=elem('header');top.append(elem('h2','Édition des ressources'),button('Fermer',()=>advanced.close()));advanced.append(top);
  const note=elem('p',own()?'Corrections indépendantes des actions et des jets. Les limites ne changent que sur validation.':'Guidé : le MJ garde la main sur les corrections prévues par le contrat.');note.dataset.mrcNote='';note.setAttribute('role','status');advanced.append(note);
  for(const k of ['hp',...Object.keys(pools)]){
    const p=k==='hp'?{current:state.hp,max:state.maxHp}:getPool(k),r=elem('div');r.className='igor-mrc-edit';
    const current=numberInput(p.current),max=numberInput(p.max,9999,k==='hp'?1:0);current.setAttribute('aria-label','Courant · '+(pools[k]||fields[k]));max.setAttribute('aria-label','Maximum · '+(pools[k]||fields[k]));max.disabled=!own();
    r.append(elem('strong',pools[k]||fields[k]),current,max,button('Appliquer',async()=>{if(running)return;running=true;try{const ok=own()?await editPool(k,current.value,max.value):set(k,current.value);if(ok&&own()){const now=k==='hp'?{current:state.hp,max:state.maxHp}:getPool(k);current.value=now.current;max.value=now.max;}}finally{running=false;}}));advanced.append(r);
  }
  for(const [k,label] of Object.entries(fields)){
    if(k==='hp')continue;
    const r=elem('div');r.className='igor-mrc-edit single';
    const control=booleanFields.has(k)?elem('select'):numberInput(get(k),9999,k==='acAdjustment'?-50:0);
    if(booleanFields.has(k)){for(const [v,t] of [['true','Oui'],['false','Non']]){const o=elem('option',t);o.value=v;control.append(o);}control.value=String(get(k));}
    if(k==='movementRemaining')control.step='any';
    control.setAttribute('aria-label',label);control.disabled=!own()&&!guidedKeys.has(k);
    const apply=button('Appliquer',()=>{if(set(k,booleanFields.has(k)?control.value==='true':control.value)&&own())control.value=get(k);});apply.disabled=control.disabled;
    r.append(elem('strong',label),control,apply);advanced.append(r);
  }
  if(own()){
    const cond=elem('div');cond.className='igor-mrc-custom';cond.append(elem('h3','États personnels'));
    const names=elem('textarea');names.rows=3;names.value=(state.rpgTableConditions||[]).map(n=>n+(state.mrcConditionUntil?.[n]>state.turn?' | '+(state.mrcConditionUntil[n]-state.turn):'')).join('\n');names.setAttribute('aria-label','États, un par ligne · nom | tours restants');names.placeholder='À terre\nEffrayé | 2';
    cond.append(names,button('Appliquer les états',()=>replaceConditions(names.value.split('\n'))));advanced.append(cond);
    const custom=elem('div');custom.className='igor-mrc-custom';custom.append(elem('h3','Ressources personnelles'));
    for(const entry of state.mrcCustom||[]){
      const r=elem('div');r.className='igor-mrc-edit';
      const n=numberInput(entry.current),m=numberInput(entry.max),name=elem('input');name.value=entry.name;name.maxLength=80;name.setAttribute('aria-label','Nom');
      n.setAttribute('aria-label','Courant '+entry.name);m.setAttribute('aria-label','Maximum '+entry.name);
      r.append(name,n,m,button('Appliquer',async()=>{try{const live=state.mrcCustom.find(x=>x.id===entry.id);if(!live)throw Error('Ressource retirée');const p=core.updatePool(live,{current:n.value,max:m.value});const title=name.value.trim();if(!title)throw Error('Nom obligatoire');if(p.max<live.max&&p.current<live.current&&!await RPGDialogs.confirm('Réduire cette réserve et sa valeur courante ?'))return;if(state.mrcCustom.find(x=>x.id===entry.id)!==live)throw Error('Ressource modifiée entre-temps.');const next={...live,name:title,...p};transaction(entry.name,live,next,()=>{state.mrcCustom=state.mrcCustom.map(x=>x.id===entry.id?next:x);});buildAdvanced();}catch(e){say(e.message);}}),button('Retirer',async()=>{if(!await RPGDialogs.confirm('Retirer '+entry.name+' ?'))return;transaction(entry.name,entry,null,()=>{state.mrcCustom=state.mrcCustom.filter(x=>x.id!==entry.id);});buildAdvanced();}));custom.append(r);
    }
    const add=elem('div');add.className='igor-mrc-edit';const name=elem('input');name.placeholder='Nouvelle ressource';name.maxLength=80;const n=numberInput(1),m=numberInput(1);n.setAttribute('aria-label','Courant');m.setAttribute('aria-label','Maximum');
    add.append(name,n,m,button('Ajouter',()=>{try{if(!name.value.trim())throw Error('Nom obligatoire');if(state.mrcCustom.length>=50)throw Error('50 ressources personnelles maximum.');const p=core.updatePool({current:0,max:0},{current:n.value,max:m.value});const next={id:crypto.randomUUID(),name:name.value.trim(),...p};transaction(next.name,null,next,()=>{state.mrcCustom=[...state.mrcCustom,next];});buildAdvanced();}catch(e){say(e.message);}}));custom.append(add);advanced.append(custom);
  }
}
function mount(){
  const combat=document.querySelector('#combat');if(!combat)return;
  const wrapper=elem('details');wrapper.className='igor-mrc-quick';wrapper.id='igor-manual-resources';const heading=elem('summary','Corriger les ressources');wrapper.append(heading);quick=elem('div');quick.className='igor-mrc-grid';for(const [k,label] of Object.entries({hp:'PV',tempHp:'PV temporaires',...pools}))quick.append(row(k,label));const customRoot=elem('div');customRoot.className='igor-mrc-custom-quick';customRoot.dataset.mrcCustomQuick='';quick.append(customRoot);wrapper.append(quick);
  const toggles=elem('div');toggles.className='igor-mrc-toggles';for(const k of ['action','bonus','reaction','movement','extraAction','speechUsed','bannerOpen','dodging']){const b=button(fields[k],()=>set(k,!get(k)));b.dataset.mrcToggle=k;toggles.append(b);}quick.append(toggles);
  status=elem('p');status.className='igor-mrc-status';status.setAttribute('role','status');wrapper.append(button('Modifier les limites et autres états',()=>{buildAdvanced();advanced.showModal();}),status);
  combat.querySelector('.combat-subtabs').before(wrapper);
  advanced=elem('dialog');advanced.id='igor-mrc-advanced';document.body.append(advanced);
  window.IgorMRC.refresh();window.addEventListener('rpg-table:mode',refresh);window.addEventListener('rpg-resolution:change',refresh);
}
window.IgorMRC=Object.freeze({version:'1.1.0',getPool,get,has,own,set,delta,editPool,replaceConditions,refresh});
mount();
})();
