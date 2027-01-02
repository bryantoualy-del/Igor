/* Hostile saving throws. Native character profile and existing 3D dice stay authoritative. */
(()=>{'use strict';
 const api=window.CompanionAPI,bridge=window.__CompanionBridge;if(!api||!bridge)return;
 const key='rpg-player-saves:v1:'+bridge.id;
 let ledger;try{ledger=JSON.parse(localStorage.getItem(key)||'{}')}catch{ledger={}}
 let current=null,currentCombatId=null,localItem=null;
 const dialog=document.createElement('dialog');dialog.id='rpgPlayerSavePopup';dialog.innerHTML='<section style="padding:20px;max-width:440px"><h2>JET DE SAUVEGARDE</h2><p data-save-detail></p><label>Mode du jet <select data-save-mode><option value="normal">Normal</option><option value="adv">Avantage</option><option value="dis">Désavantage</option></select></label><label>Bonus circonstanciel confirmé à la table <input data-save-extra type="number" value="0" style="width:72px"></label><label data-save-aura-wrap hidden>Bénéficies-tu de l’Aura de protection de Zéphyr (à 3 m ou moins) ? <select data-save-aura><option value="">À confirmer pour ce jet</option><option value="no">Non</option><option value="yes">Oui · +4</option></select><small data-save-aura-hint></small></label><label>Dé physique (facultatif)<input data-save-manual placeholder="d20 ou deux d20 séparés par /" inputmode="numeric"></label><button type="button" data-local-aura hidden aria-pressed="false">+4 Aura</button><label data-local-bless hidden><span><input type="checkbox" data-save-bless> Bénédiction (+1d4)</span></label><button type="button" data-save-cancel hidden>Annuler</button><button type="button" data-save-roll>LANCER LE D20</button><p data-save-status></p></section>';document.body.append(dialog);
 const style=document.createElement('style');style.textContent='#rpgPlayerSavePopup{color:#f8eddb;background:#18212b;border:1px solid #d5a95f;border-radius:16px;max-width:calc(100vw - 32px)}#rpgPlayerSavePopup [hidden]{display:none!important}#rpgPlayerSavePopup{max-height:calc(100dvh - 32px);overflow:auto}#rpgPlayerSavePopup [data-local-aura]{justify-self:start;background:transparent;color:#d5a95f;border:1px solid #d5a95f}#rpgPlayerSavePopup [data-local-aura][aria-pressed=true]{background:#d5a95f;color:#111}#rpgPlayerSavePopup::backdrop{background:#0009}#rpgPlayerSavePopup section{display:grid;gap:12px}#rpgPlayerSavePopup label{display:grid;gap:5px}#rpgPlayerSavePopup select,#rpgPlayerSavePopup input{color:#f8eddb;background:#101923;border:1px solid #75858f;border-radius:7px;padding:8px}#rpgPlayerSavePopup button{padding:14px;color:#111;background:#d5a95f;border-radius:9px;font-weight:bold}';document.head.append(style);
 dialog.addEventListener('cancel',e=>{if(current?.request.local){current=null;localItem=null;}else e.preventDefault();});dialog.querySelector('[data-local-aura]').onclick=()=>{const button=dialog.querySelector('[data-local-aura]'),active=button.getAttribute('aria-pressed')!=='true';button.setAttribute('aria-pressed',String(active));dialog.querySelector('[data-save-aura]').value=active?'yes':'no';};dialog.querySelector('[data-save-cancel]').onclick=()=>{if(current?.request.local){current=null;localItem=null;dialog.close();}};
 const persist=()=>localStorage.setItem(key,JSON.stringify(ledger));
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const die=n=>{const x=new Uint32Array(1),limit=Math.floor(4294967296/n)*n;do{crypto.getRandomValues(x)}while(x[0]>=limit);return x[0]%n+1};
 const online=()=>window.RPGConnect?.getStatus().controlled;
 const effectsKey = key + ':manual-effects';
 let manualEffects = {};
 try { manualEffects = JSON.parse(localStorage.getItem(effectsKey) || '{}') || {}; } catch {}
 const combatSaves = document.querySelector('[data-combat-saves]');
 const summary = combatSaves?.querySelector('summary');
 function receivedBlessing() {
  const status = window.RPGConnect?.getStatus();
  if (!status?.connected || status.sessionMode !== 'table-free') return null;
  const context = window.RPGTable?.getContext();
  if (context?.stale) return null;
  const actor = context?.conditionActors?.find(row=>row.companionId===bridge.id);
  return actor?.conditions?.find(effect=>effect.origin==='rpg-table-blessing') || null;
 }
 function blessingActive() {
  const shared = receivedBlessing();
  return manualEffects.bless===true || Boolean(shared && shared.effectId!==manualEffects.disabledBlessing);
 }
 function updateEffectLabel() {
  if (!summary) return;
  const effects = [blessingActive() && 'Bénédiction', manualEffects.aura && 'Aura'].filter(Boolean);
  summary.textContent = ['Effets', ...effects].join(' · ');
 }
 let blessingToggle;
 function updateBlessing() {
  if (blessingToggle) blessingToggle.checked = blessingActive();
  updateEffectLabel();
 }
 window.addEventListener('rpg-table:context', () => queueMicrotask(updateBlessing));
 window.addEventListener('rpg-table:mode', () => queueMicrotask(updateBlessing));
 if (combatSaves) {
  const controls = document.createElement('div');
  for (const [id, label] of [['bless','Bénédiction (+1d4)'], ['aura','Aura de Zéphyr (+4 à 3 m)']]) {
   if (id === 'aura' && bridge.id === 'zephyr') continue;
   const row = document.createElement('label');
   const input = document.createElement('input');
   input.type = 'checkbox';
   if(id==='bless') blessingToggle=input;
   input.checked = id==='bless' ? blessingActive() : manualEffects[id] === true;
   input.addEventListener('change', () => {
    const shared = id==='bless' && receivedBlessing();
    if(shared) {
     manualEffects.bless=false;
     manualEffects.disabledBlessing=input.checked ? null : shared.effectId;
    } else manualEffects[id] = input.checked;
    try { localStorage.setItem(effectsKey, JSON.stringify(manualEffects)); } catch {}
    updateEffectLabel();
   });
   row.append(input, ' ' + label);
   controls.append(row);
  }
  combatSaves.append(controls);
  updateEffectLabel();
 }

 function send(item){if(!item.request.local&&!item.cancelled&&item.result&&item.finalized&&!item.ack&&online())api.emitLocal('player-save:result',item.result,item.request.requestId+':result')}
 function finish(item,result){if(item.request.local){if(item.finalized)return;item.finalized=true;if(current!==item)return;window.RPGPlayerSaves.lastLocal=result;localItem=null;current=null;if(dialog.open)dialog.close();queueMicrotask(next);return;}if(item.finalized)return;item.result={requestId:item.request.requestId,combatId:item.request.combatId,targetId:item.request.targetId,ability:item.request.ability,dc:item.request.dc,...result};item.finalized=true;persist();send(item);if(dialog.open)dialog.close();current=null;queueMicrotask(next)}
 function next(){if(current)return;const item=localItem||Object.values(ledger).find(x=>!x.cancelled&&!x.finalized&&x.request.combatId===currentCombatId);if(!item)return;current=item;if(item.request.quick){void quickLocal(item);return;}if(item.firstRoll&&item.indomitableDecision==null)return offerIndomitable(item);if(item.firstRoll&&item.indomitableDecision==='use')return reroll(item);if(item.result)return finish(item,item.result);const q=item.request,keys=new Set((q.conditions||[]).map(c=>norm(c.name)));
  if(['FOR','DEX'].includes(q.ability)&&['etourdi','paralyse','inconscient','petrifie'].some(k=>keys.has(k)))return finish(item,{automatic:true,rolls:[],modifier:0,penalties:[],total:0,success:false,mode:'auto-fail'});
  const native=bridge.saveProfile?.(q.ability,q),p=native&&bridge.id==='zephyr'?{...native,modifier:native.modifier-4}:native;if(!p||!Number.isFinite(p.modifier)){current=null;throw Error('Profil de JdS absent : demande conservée en attente')}
  dialog.querySelector('[data-save-detail]').textContent=bridge.name+' · '+q.source+' · '+q.ability+(q.local?'':' DD '+q.dc)+' · bonus '+(p.modifier>=0?'+':'')+p.modifier+(p.advantage?' · avantage':'')+(p.disadvantage?' · désavantage':'');
  const restrainedDex=q.ability==='DEX'&&keys.has('entrave'),adv=!!p.advantage,dis=!!p.disadvantage||restrainedDex;
  dialog.querySelector('[data-save-mode]').value=adv===dis?'normal':adv?'adv':'dis';dialog.querySelector('[data-save-extra]').value='0';const auraControl=dialog.querySelector('[data-save-aura-wrap]');auraControl.hidden=!q.local&&bridge.id==='zephyr';dialog.querySelector('[data-save-cancel]').hidden=!q.local;dialog.querySelector('[data-save-manual]').value='';dialog.querySelector('[data-save-aura]').value=q.local?(bridge.id==='zephyr'||manualEffects.aura?'yes':'no'):'';dialog.querySelector('[data-save-aura-hint]').textContent=bridge.id==='zephyr'?'Ton propre +4 est séparé du modificateur de base : il sera appliqué une seule fois si tu confirmes.':(q.conditions||[]).some(c=>c.effectKind==='auraProtection'&&Number(c.saveBonus)===4)?'Couverture indiquée par le MJ : oui, à confirmer pour ce jet.':'Couverture non indiquée par le MJ : confirme ta distance réelle.';
  dialog.querySelector('[data-save-status]').textContent=q.local?'Jet local · aucun effet sur Encounter.':'Jet obligatoire demandé par Encounter.';dialog.querySelector('[data-local-aura]').hidden=!q.local;dialog.querySelector('[data-local-bless]').hidden=!q.local;dialog.querySelector('[data-save-bless]').checked=q.local&&blessingActive();dialog.querySelector('[data-local-aura]').setAttribute('aria-pressed',String(q.local&&(bridge.id==='zephyr'||manualEffects.aura===true)));dialog.querySelector('h2').textContent='JET DE SAUVEGARDE';dialog.querySelector('[data-save-roll]').textContent='LANCER LE D20';dialog.querySelector('[data-save-aura-wrap]').hidden=!!q.local;if(!dialog.open)dialog.showModal();
 }
 dialog.querySelector('[data-save-roll]').onclick=async()=>{const item=current;if(!item||item.rolling)return;const extra=Number(dialog.querySelector('[data-save-extra]').value);if(!Number.isFinite(extra)||Math.abs(extra)>100){dialog.querySelector('[data-save-status]').textContent='Indique un bonus circonstanciel valide.';return}if(!current.request.local&&bridge.id!=='zephyr'&&!dialog.querySelector('[data-save-aura]').value){dialog.querySelector('[data-save-status]').textContent='Confirme Oui ou Non pour l’Aura sur ce jet.';return;}const physical=dialog.querySelector('[data-save-manual]').value.trim();const manual=physical?physical.split(/[/,;\s]+/).map(Number):null;if(manual&&(![1,2].includes(manual.length)||manual.some(n=>!Number.isInteger(n)||n<1||n>20))){dialog.querySelector('[data-save-status]').textContent='Saisis un ou deux d20 de 1 à 20.';return;}item.rolling=true;const q=item.request,native=bridge.saveProfile(q.ability,q),p=bridge.id==='zephyr'?{...native,modifier:native.modifier-4}:native,keys=new Set((q.conditions||[]).map(c=>norm(c.name))),selected=dialog.querySelector('[data-save-mode]').value,adv=selected==='adv'||!!p.advantage,dis=selected==='dis'||!!p.disadvantage||(q.ability==='DEX'&&keys.has('entrave')),mode=adv===dis?'normal':adv?'adv':'dis',rolls=manual||Array.from({length:mode==='normal'?1:2},()=>die(20)),natural=mode==='adv'?Math.max(...rolls):mode==='dis'?Math.min(...rolls):rolls[0],auraConfirmed=(!q.local&&bridge.id==='zephyr')||dialog.querySelector('[data-save-aura]').value==='yes',auraBonus=auraConfirmed?4:0,blessRoll=(q.local?dialog.querySelector('[data-save-bless]').checked:(q.conditions||[]).some(c=>c.effectKind==='bless'))?die(4):0,otherBonuses=(q.conditions||[]).reduce((n,c)=>n+(c.effectKind==='auraProtection'||bridge.id==='zephyr'&&c.origin==='rpg-zephyr-aura'?0:Number(c.saveBonus)||0),0),effectBonus=otherBonuses+auraBonus+blessRoll,modifier=p.modifier+extra+effectBonus,total=natural+modifier,success=total>=q.dc;
  // Store the result before 3D animation: a refresh or lost ACK cannot roll again.
  const rolled={requestId:q.requestId,combatId:q.combatId,targetId:q.targetId,ability:q.ability,dc:q.dc,rolls,natural,modifier,baseModifier:p.modifier,circumstantialModifier:extra,effectBonus,blessRoll,auraBonus,auraConfirmed,penalties:[],total,success,mode};const canIndomitable=!q.local&&bridge.id==='brackmard'&&!success&&bridge.read().indom>0; if(canIndomitable)item.firstRoll=rolled;else item.result=rolled;persist();if(dialog.open)dialog.close();
  if(!window.CompanionDiceEngine)await new Promise(resolve=>window.addEventListener('companiondice:ready',resolve,{once:true}));
  await window.CompanionDiceEngine.roll({label:'JdS '+q.ability+' · '+q.source,verdict:q.local?'JET DE SAUVEGARDE':success?'JET RÉUSSI':'JET RATÉ',rolls,chosen:natural,total,detail:'d20 '+rolls.join(' / ')+' → '+natural+' + '+p.modifier+(extra?' + '+extra+' circonstanciel':'')+(blessRoll?' + Bénédiction (1d4 = '+blessRoll+')':'')+(auraBonus?' + Aura de protection (+4)':'')+(otherBonuses?' + '+otherBonuses+' autres effets':'')+' = '+total+(q.local?'':' / DD '+q.dc),mode});if(canIndomitable){item.rolling=false;offerIndomitable(item)}else finish(item,item.result);
 };

 const indom=document.createElement('dialog');indom.id='brackIndomitablePopup';indom.className='rpg-brack-dialog';indom.innerHTML='<h2>INFLEXIBLE — LE NAIN REFUSE DE CÉDER</h2><p>Ton jet de sauvegarde a échoué. Veux-tu utiliser Inflexible pour relancer le d20 ?</p><p data-indom-detail></p><button data-indom-use>UTILISER INFLEXIBLE</button><button data-indom-pass>CONSERVER L’ÉCHEC</button>';document.body.append(indom);indom.addEventListener('cancel',e=>e.preventDefault());
 function offerIndomitable(item){current=item;indom.querySelector('[data-indom-detail]').textContent=item.firstRoll.total+' / DD '+item.request.dc+' · 1 utilisation au repos long · nouveau résultat obligatoire';if(!indom.open)indom.showModal();}
 function passIndomitable(){const item=current;if(!item||item.indomitableDecision!=null)return;item.indomitableDecision='pass';item.result={...item.firstRoll,indomitable:{used:false}};persist();indom.close();finish(item,item.result);}
 async function reroll(item){if(item.rerolling)return;item.rerolling=true;current=item;
  // Persist a consumption reservation before touching the native resource. Reload repairs it once.
  if(item.resourceBefore==null){item.resourceBefore=bridge.read().indom;persist();}
  if(bridge.read().indom===item.resourceBefore)window.RPGUndo?.track(item.request.requestId,()=>{bridge.read().indom=0;bridge.healthRefresh?.();api.sync()});
  if(!item.result){const first=item.firstRoll,mode=first.mode,rolls=Array.from({length:mode==='normal'?1:2},()=>die(20)),natural=mode==='adv'?Math.max(...rolls):mode==='dis'?Math.min(...rolls):rolls[0],total=natural+first.modifier;item.result={...first,rolls,natural,total,success:total>=item.request.dc,indomitable:{used:true,firstRoll:first}};persist();}
  if(indom.open)indom.close();if(dialog.open)dialog.close();const r=item.result;if(!window.CompanionDiceEngine)await new Promise(resolve=>window.addEventListener('companiondice:ready',resolve,{once:true}));await window.CompanionDiceEngine.roll({label:'Inflexible · JdS '+r.ability,verdict:r.success?'JET RÉUSSI':'JET RATÉ',rolls:r.rolls,chosen:r.natural,total:r.total,detail:'Nouveau résultat obligatoire · '+r.total+' / DD '+r.dc,mode:r.mode});if(typeof addLog==='function')addLog('Inflexible · 1 utilisation · '+r.total+' / DD '+r.dc);if(typeof ribbon==='function')ribbon('INFLEXIBLE · RÉSULTAT DÉFINITIF',r.total+' / DD '+r.dc+' · 1 utilisation consommée · conséquences Encounter en attente');finish(item,r);
 }
 indom.querySelector('[data-indom-use]').onclick=()=>{const item=current;if(!item||item.indomitableDecision!=null)return;if(bridge.read().indom<=0)return passIndomitable();item.indomitableDecision='use';persist();reroll(item)};indom.querySelector('[data-indom-pass]').onclick=passIndomitable;
 document.addEventListener('click',e=>{if(e.target.closest?.('[data-resolution-controls]'))return;if(!current?.firstRoll||current.finalized||e.target.closest('#brackIndomitablePopup'))return;const button=e.target.closest('button');if(button&&/repos|rest|undo|reset|fin de tour|inflexible/i.test(button.id+' '+button.textContent)){e.preventDefault();e.stopImmediatePropagation();}},true);

 function receive(type,q){if(type==='player-save:ack'){if(ledger[q.requestId]){ledger[q.requestId].ack=true;persist()}return true}if(type!=='player-save:request'||!q.requestId||!q.combatId||!q.targetId||!['FOR','DEX','CON','INT','SAG','CHA'].includes(q.ability)||!Number.isFinite(q.dc))return false;
  const old=ledger[q.requestId];if(old){if(old.firstRoll&&!old.finalized){next();return true}if(old.result&&!old.finalized&&current!==old)finish(old,old.result);else{send(old);next()}return true}
  if(current&&!current.request.local&&current.request.combatId!==q.combatId){current=null;if(dialog.open)dialog.close()}currentCombatId=q.combatId;ledger[q.requestId]={request:q};persist();next();return true;
 }
 function restore(payload){if(current&&!current.request.local&&current.request.combatId!==payload.combatId){current=null;if(dialog.open)dialog.close()}currentCombatId=payload.combatId;for(const q of payload.playerSavePending||[])receive('player-save:request',q);for(const item of Object.values(ledger))if(item.request.combatId===payload.combatId){if(item.firstRoll&&!item.finalized){next();continue}if(item.result&&!item.finalized&&current!==item)finish(item,item.result);else send(item)}next()}
 setInterval(()=>{for(const item of Object.values(ledger))send(item)},3000);
 window.RPGPlayerSaves={prepareLocal,prepareQuick,takeAttackBless,cancelRequests:ids=>{for(const item of Object.values(ledger))if(ids.includes(item.request.requestId)){item.cancelled=true;item.ack=true;item.finalized=true;if(current===item){current=null;if(dialog.open)dialog.close();if(indom.open)indom.close()}}persist()},receive,restore,pending:()=>Object.values(ledger).filter(x=>!x.result).map(x=>x.request)};


 // The voluntary header roll shares the native profile and queue, not Encounter's mandatory flow.
 async function quickLocal(item){
  const q=item.request,keys=new Set((q.conditions||[]).map(c=>norm(c.name)));
  if(['FOR','DEX'].includes(q.ability)&&['etourdi','paralyse','inconscient','petrifie'].some(k=>keys.has(k))){
   try{await window.RPGDialogs.alert('JdS '+q.ability+' · Échec automatique (état actif).');}
   finally{finish(item,{automatic:true,rolls:[],modifier:0,penalties:[],total:0,success:false,mode:'auto-fail'});}
   return;
  }
  const p=bridge.saveProfile(q.ability,q);
  const ownAura=bridge.id==='zephyr';
  const base=p.modifier-(ownAura?4:0),auraBonus=ownAura||manualEffects.aura===true?4:0,bless=blessingActive();
  const adv=q.mode==='adv'||!!p.advantage,dis=q.mode==='dis'||!!p.disadvantage||(q.ability==='DEX'&&keys.has('entrave'));
  const mode=adv===dis?'normal':adv?'adv':'dis',rolls=Array.from({length:mode==='normal'?1:2},()=>die(20));
  const natural=mode==='adv'?Math.max(...rolls):Math.min(...rolls);
  const total=natural+base+auraBonus;
  const result={rolls,natural,modifier:base+auraBonus,baseModifier:base,effectBonus:auraBonus,blessRoll:0,auraBonus,auraConfirmed:!!auraBonus,total,mode,provisional:bless,penalties:[]};
  try{await window.CompanionSaveUI.show({label:'JdS '+q.ability+' · Table Libre',mode,rolls,chosen:natural,total,verdict:bless?'Total provisoire':'Jet de sauvegarde',saveBreakdown:{base,aura:auraBonus,bless}});}
  finally{finish(item,result);}
 }
 function prepareQuick(ability,mode='normal'){
  if(current||!['FOR','DEX','CON','INT','SAG','CHA'].includes(ability))return false;
  localItem={request:{local:true,quick:true,mode,requestId:crypto.randomUUID(),combatId:'local',targetId:bridge.id,source:'Table Libre',ability,dc:0,conditions:api.getState().statuses.map(name=>({name}))}};
  next();return true;
 }

 function prepareLocal(ability){if(current||!['FOR','DEX','CON','INT','SAG','CHA'].includes(ability))return false;localItem={request:{local:true,requestId:crypto.randomUUID(),combatId:'local',targetId:bridge.id,source:'Table Libre',ability,dc:0,conditions:api.getState().statuses.map(name=>({name}))}};next();return true;}
 document.querySelector('[data-combat-saves]')?.addEventListener('click', event => {
  const button = event.target.closest('[data-combat-save]');
  if (button && prepareLocal(button.dataset.combatSave)) button.closest('details').open = false;
 });
 document.addEventListener('click',e=>{if(online())return;const el=e.target.closest?.('[data-v3-roll],[data-roll],[data-save],.save-test');if(!el)return;let label=el.dataset.v3Roll||el.dataset.roll||'',ability=null;if(/^JdS /i.test(label))ability=label.slice(4).toUpperCase();if(el.classList.contains('save-test'))ability=({str:'FOR',dex:'DEX',con:'CON',int:'INT',wis:'SAG',cha:'CHA'})[el.dataset.ability];if(el.hasAttribute('data-save'))ability=['FOR','DEX','CON','INT','SAG','CHA'][Number(el.dataset.save)];ability=({FORCE:'FOR',DEXTERITÉ:'DEX',CONSTITUTION:'CON',INTELLIGENCE:'INT',SAGESSE:'SAG',CHARISME:'CHA'})[ability]||ability;if(ability&&prepareLocal(ability)){e.preventDefault();e.stopImmediatePropagation();}},true);


 // Guided attacks use Encounter's own effects. Other attacks use the player's declaration.
 function takeAttackBless(){return !online()&&blessingActive()?die(4):0;}

window.RPGResolution.register('RPGPlayerSaves',{detach:()=>{const old=JSON.parse(JSON.stringify(Object.values(ledger)));window.RPGPlayerSaves.cancelRequests(Object.values(ledger).map(x=>x.request.requestId));return old;}});
})();

