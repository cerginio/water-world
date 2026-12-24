import { mark } from '../../../../../shared/questLog.js';

// A reflection belongs to the story, not to the location of the walker.
export function reflect(log, input) {
  const text = input.trim();
  if (!text) return log;
  const at = new Date().toISOString();
  const card = {id:`c-${crypto.randomUUID()}`, text, prompt:null, bind:{kind:'none'}, created:at, updated:at};
  return Object.freeze({...log, cards:[...log.cards,card], tasks:mark(log,'note',{auto:true})});
}
