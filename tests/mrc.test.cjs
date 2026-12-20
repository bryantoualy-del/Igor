const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const path=require('node:path');
const root=path.join(__dirname,'..');
function sandbox(saved=null){
  let mode='free',pending=false,storageOK=true,snapshot=saved,fx=0,rolls=0,events=[],requests=[];
  const ctx=vm.createContext({console,queueMicrotask,crypto:require('node:crypto').webcrypto,structuredClone,document:{querySelector:()=>null},localStorage:{getItem:()=>snapshot, setItem:(_,s)=>{snapshot=s;}},CompanionStorage:{blocked:false,block(){this.blocked=true;}},RPGDialogs:{confirm:async()=>true},RPGResolution:{free:()=>mode==='free'},RPGConnect:{getStatus:()=>({connected:true})},RPGResources:{clear(){}},CompanionAPI:{emitLocal:(...x)=>events.push(x)},RPGCorrections:{request:(...x)=>{requests.push(x);return true;}},triggerFX:()=>{fx++},addLog(){},ribbon(){},closeRibbon(){},$:()=>({hidden:false}),rnd:()=>{rolls++;return 5;},dice:()=>{rolls++;return {total:5}}});
  ctx.window=ctx;
  const run=source=>vm.runInContext(source,ctx);
  for(const name of ['mrc-core.js','igor-data.js'])run(fs.readFileSync(path.join(root,name),'utf8'));
  const code=fs.readFileSync(path.join(root,'igor.js'),'utf8').split("$('bladeCarried').onchange")[0];
  run(code);ctx.persist=()=>{if(storageOK)snapshot=JSON.stringify(run('state'));return storageOK;};
  run("render=()=>persist();report=()=>render();let pendingHit=null;window.__CompanionBridge={baseAc:s=>s.rpgBaseAc??(s.shield?22:19),pending:()=>pending()};");
  ctx.pending=()=>pending;
  run(fs.readFileSync(path.join(root,'igor-mrc.js'),'utf8'));
  return{run,api:ctx.IgorMRC,read:()=>JSON.parse(JSON.stringify(run('state'))),snapshot:()=>snapshot,events,requests,fx:()=>fx,rolls:()=>rolls,guide:()=>{mode='guided';},pending:()=>{pending=true;},failStorage:()=>{storageOK=false;}};
}
test('all seven native pools: independent current and max, no ability/roll/FX',async()=>{
 const x=sandbox();const keys=['sup','surge','second','hitDice','javelins','courage','ward'];const start=x.read();
 for(const k of keys){assert.equal(await x.api.editPool(k,2,3),true);assert.equal(x.api.delta(k,1),true);assert.equal(x.api.getPool(k).current,3);assert.equal(x.api.delta(k,1),false);assert.equal(x.api.set(k,1),true);assert.equal(x.api.getPool(k).current,1);assert.equal(x.api.getPool(k).max,3);}
 const s=x.read();assert.deepEqual(s.used,start.used);assert.equal(s.extraAction,start.extraAction);assert.equal(s.turn,start.turn);assert.equal(s.hp,start.hp);assert.equal(x.fx(),0);assert.equal(x.rolls(),0);
});
test('bounds and invalid values, health maximum, cancel contradictory edit',async()=>{
 const x=sandbox();assert.equal(x.api.set('turn',9),false);assert.equal(x.read().turn,1);assert.equal(x.api.set('hp',-1),false);assert.equal(x.api.set('hp',1.25),false);assert.equal(await x.api.editPool('hp',30,20),false);assert.equal(x.read().hp,76);assert.equal(await x.api.editPool('hp',20,30),true);assert.equal(x.read().maxHp,30);assert.equal(x.read().hp,20);assert.equal(x.api.set('tempHp',4,{source:'Test'}),true);assert.equal(x.read().tempSource,'Test');assert.equal(x.api.set('tempHp',0),true);assert.equal(x.read().tempSource,'');assert.equal(x.api.set('baseAc',23),true);assert.equal(x.api.set('acAdjustment',-2),true);assert.equal(x.read().rpgBaseAc,23);
});
test('correction of action economy and specific uses: no turn reset',()=>{
 const x=sandbox();assert.equal(x.api.set('action',false),true);assert.equal(x.read().attacksLeft,0);assert.equal(x.api.set('action',true),true);assert.equal(x.read().attacksLeft,2);assert.equal(x.api.set('extraAction',true),true);assert.equal(x.api.set('speechUsed',false),true);assert.equal(x.read().speechUsed,true);assert.equal(x.api.set('reaction',false),true);assert.equal(x.api.set('bonus',false),true);assert.equal(x.api.set('movementRemaining',3.5),true);assert.equal(x.read().rpgMovementRemaining,3.5);assert.equal(x.read().turn,1);assert.equal(x.fx(),0);assert.equal(x.rolls(),0);
});
test('specific banner, protection and personal conditions persist then expire',()=>{
 const x=sandbox();assert.equal(x.api.set('courageDuration',3),true);assert.equal(x.read().bannerOpen,true);assert.equal(x.read().courageUntil,4);assert.equal(x.api.set('protectBonus',5),true);assert.equal(x.api.set('protectDuration',2),true);assert.equal(x.api.replaceConditions(['Effrayé | 2','À terre']),true);x.run('nextTurn()');assert.equal(x.read().protectBonus,5);assert.deepEqual(x.read().rpgTableConditions,['Effrayé','À terre']);x.run('nextTurn()');assert.equal(x.read().protectBonus,0);assert.deepEqual(x.read().rpgTableConditions,['À terre']);assert.equal(x.api.set('bannerOpen',false),true);assert.equal(x.read().courageUntil,null);
});
test('dynamic pools drive native costs and restores, no javelin refill on rest',async()=>{
 const x=sandbox();assert.equal(await x.api.editPool('surge',2,2),true);x.run('actionSurge()');assert.equal(x.read().surge,1);x.run('actionSurge()');assert.equal(x.read().surge,1);x.run('state.extraAction=false; actionSurge()');assert.equal(x.read().surge,0);assert.equal(await x.api.editPool('sup',2,7),true);assert.equal(await x.api.editPool('hitDice',1,10),true);assert.equal(x.api.set('javelins',1),true);await x.run('finishRest(true)');assert.equal(x.read().sup,7);assert.equal(x.read().surge,2);assert.equal(x.read().hitDice,5);assert.equal(x.read().javelins,1);
});
test('reload preserves pool maxima and conditions',async()=>{
 const x=sandbox();await x.api.editPool('sup',4,7);x.api.replaceConditions(['Effrayé | 2']);x.api.set('speechUsed',false);const y=sandbox(x.snapshot());assert.equal(y.api.getPool('sup').max,7);assert.equal(y.api.getPool('sup').current,4);assert.equal(y.read().speechUsed,true);assert.deepEqual(y.read().rpgTableConditions,['Effrayé']);
});
test('guided routes supported corrections without local mutation and rejects advanced',async()=>{
 const x=sandbox();x.guide();const before=x.read();assert.equal(x.api.set('surge',0),true);assert.equal(x.requests.length,1);assert.equal(x.requests[0][0],'fougue');assert.deepEqual(x.read(),before);assert.equal(await x.api.editPool('surge',2,3),false);assert.equal(x.api.set('extraAction',true),false);assert.deepEqual(x.read(),before);
});
test('pending transaction and failed storage do not announce success',()=>{
 const x=sandbox();x.pending();assert.equal(x.api.set('sup',3),false);assert.equal(x.read().sup,5);assert.equal(x.events.length,0);const y=sandbox();y.failStorage();assert.equal(y.api.set('sup',3),false);assert.equal(y.read().sup,3);assert.equal(y.events.length,0);
});
