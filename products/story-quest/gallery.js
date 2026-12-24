import {createQuestLayer} from '../shared/questZones.js';
import {packZone} from '../shared/packZone.js';
import {renderZones} from '../shared/zones.js';
import {openQuestStore} from '../shared/questStore.js';
import data from '../shared/quests.json';
import ui from './ui-map.json';
import css from '../shared/shell.css?inline';
import {sayWithIcon} from '../shared/icons.js';

// Castle already owns the scene, story picker and weather.
export function mount({host,locale,changed}) {
  const layer=createQuestLayer({host,store:openQuestStore('story-quest'),data,locale});
  layer.on(changed);
  const render={pack:packZone({host}),quests:layer.quests,cards:layer.cards};
  const dialog=document.createElement('dialog');dialog.id='lagoonQuest';
  dialog.style.cssText='padding:0;border:0;margin:0 auto 0 0;width:min(360px,94vw);max-height:100dvh;background:#f2eee6;color:#18232d';
  const wrapper=document.createElement('div');dialog.append(wrapper);
  const root=wrapper.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent=css+`
    :host{--accent:#0369a1;--ink:#18232d;--ok:#15803d;--bad:#b91c1c;font:14px/1.4 system-ui}
    header{display:flex;align-items:center;justify-content:space-between;padding:8px;position:sticky;top:0;background:#f2eee6;z-index:1}
    header button{min-height:44px;min-width:44px;border:0;border-radius:12px;background:white;color:var(--ink)}
    .zones{padding:8px 10px 24px}`;
  const top=document.createElement('header'), zones=document.createElement('div');zones.className='zones';
  const shore=document.createElement('button'), exit=document.createElement('button');exit.textContent='×';exit.style.fontSize='24px';
  exit.onclick=()=>dialog.close();shore.onclick=async()=>{if((await host.call('walker.shore')).ok)dialog.close();};
  top.append('Story Quest',shore,exit);root.append(style,top,zones);
  dialog.onkeydown=e=>e.stopPropagation();dialog.onclick=e=>{if(e.clientX>dialog.getBoundingClientRect().right)dialog.close();};
  document.body.append(dialog);
  let lang;
  return {open(){
    if(lang!==locale()){
      lang=locale();sayWithIcon(shore,'toShore',{uk:'На берег',en:'To the shore',es:'A la orilla'}[lang]);
      exit.ariaLabel={uk:'Закрити',en:'Close',es:'Cerrar'}[lang];
      renderZones(zones,{...ui,zones:ui.zones.filter(z=>z.id in render)},{locale:lang,render});
    }
    if(!dialog.open) dialog.showModal();
  },active:()=>dialog.open,dispose:()=>dialog.remove()};
}
