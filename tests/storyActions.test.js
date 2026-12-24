import { it, expect } from 'vitest';
import { createLog, tick } from '../shared/questLog.js';
import { storyActions } from '../src/scene/objects/castle/v4/storyActions.js';

const screen = {x:-39, y:2, z:-22};
const story = {log:createLog({story:'A'}), root:{children:[{},{}]}};
it('keeps only the journal away from the screen, including upstairs', () => {
  for (const p of [{...screen,x:-52}, {...screen,y:10}]) {
    expect(storyActions(p,story)).toMatchObject({journal:true,monitor:false,frame:false,inspect:false});
  }
  expect(storyActions(screen,null)).toMatchObject({journal:false,monitor:true,frame:false});
  for(const a of [storyActions(null,story),storyActions(screen,story,true)]) {
    expect(a).toMatchObject({journal:false,monitor:false,frame:false,inspect:false});
  }
});
it('offers frame search only for the current search step on a multi-frame screen', () => {
  expect(storyActions(screen,story)).toMatchObject({step:'find',inspect:true,progress:'0/5'});
  expect(storyActions(screen,{...story,root:{children:[{}]}}).inspect).toBe(false);
  const log = tick(story.log,'find');
  expect(storyActions(screen,{...story,log})).toMatchObject({inspect:false,frame:true,step:'water',progress:'1/5'});
  expect(storyActions(screen,{...story,log:tick(log,'find',false)}).inspect).toBe(true);
});
