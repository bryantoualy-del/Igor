(()=>{'use strict';const {q,qa,icon,goldIcon,car,manual}=window.TabletSocle,nav=q('nav.tabs'),opts=window.COMPANION_V3.social;
const names=['Force','Dextérité','Constitution','Intelligence','Sagesse','Charisme'];
q('.soc-top').append(car(Object.keys(opts.scores).map((id,i)=>({name:names[i],abbr:id,score:opts.scores[id],check:opts.abilities[id],save:opts.saves[id],saveProf:['FOR','CON'].includes(id)})),(a,kind,mode)=>kind==='test'?window.IgorCheck(a.abbr):window.RPGPlayerSaves.prepareQuick(a.abbr,mode)));
const combat=q('[data-tab=combat]',nav),social=q('[data-v3-tab=social]',nav),journal=q('[data-v3-tab=notes]',nav),group=q('[data-rpg-group-tab]',nav),rpg=q('.rpg-connect-launch',nav);
const powers=document.createElement('button');powers.type='button';powers.className='tab';combat.after(powers);powers.onclick=()=>{combat.click();q('[data-combat-subtab=resources]').click()};
for(const [b,path,label] of [[combat,'nav.combat.png','Combat'],[powers,'nav.grimoire.webp','Sorts & pouvoirs'],[social,'nav.social.webp','Social'],[journal,'nav.journal.webp','Journal'],[group,'nav.group.webp','Groupe']])if(b)b.innerHTML=icon(path)+label;
if(rpg)nav.append(rpg);nav.classList.add('soc-mainnav');q('.combat-subtabs').classList.add('soc-context');
function refresh(){const sub=q('.combat-subtab.active')?.dataset.combatSubtab;const active=document.body.classList.contains('rpg-group-visible')?group:social.classList.contains('active')?social:journal.classList.contains('active')?journal:sub==='resources'||sub==='maneuvers'?powers:combat;[combat,powers,social,journal,group].filter(Boolean).forEach(b=>b===active?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'))}
document.addEventListener('click',()=>queueMicrotask(refresh));refresh();
const bar=q('#cc-turnbar-standard');if(bar){bar.classList.add('soc-turn');const next=q('.cc-turn-next',bar);if(next){next.classList.add('soc-next');bar.append(next)}
for(const [sel,file] of [['.cc-turn-action','action.economy.main.png'],['.cc-turn-bonus','action.economy.bonus.png'],['.cc-turn-reaction','action.economy.reaction.png'],['.cc-turn-conc','action.concentration.png']]){const n=q(sel+' .cc-turn-icon',bar);if(n)n.innerHTML=icon(file)}
for(const [sel,file] of [['.cc-turn-move','dash'],['.cc-turn-next','end-turn'],['.cc-turn-rest','short-rest']]){const n=q(sel+' .cc-turn-icon',bar);if(n)n.innerHTML=goldIcon('actions',file)}
q('.cc-turn-round .cc-turn-icon',bar)?.remove();q('.cc-turn-damage .cc-turn-icon',bar)?.remove();}
manual(q('#manualRoll'));const editor=qa('#combat details').find(x=>x.querySelector('summary')?.textContent.includes('Corriger les ressources'));if(editor)q('[data-combat-pane=resources]').prepend(editor);
})();
