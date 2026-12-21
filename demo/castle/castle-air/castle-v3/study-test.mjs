import assert from 'node:assert/strict';
import { SPACES } from './plan.js';
import { createStudy, studySpaceAt } from './study.js';
const floor = id => { const s = SPACES.find(s => s.id===id); return [s.eye[0],s.y,s.eye[1]]; };
const gate = floor('gate'), court = floor('court'), outside = [500,10,500];
const hiddenId = SPACES.find(s => s.hidden).id, hidden = floor(hiddenId);
for (const [id,p] of [['gate',gate],['court',court],[hiddenId,hidden],[null,outside]]) assert.equal(studySpaceAt(p),id);
assert.notEqual(studySpaceAt([hidden[0],hidden[1]+4,hidden[2]]),hiddenId);

const study = createStudy(10);
study.sample(10,gate,true);
study.sample(5010,court,true); // Рівно 5 с — не зупинка.
study.sample(6010,outside,true);
study.sample(12010,court,true); // Коридор не рахується як інший простір.
study.sample(14010,hidden,true);
study.sample(20010,gate,true);
study.interrupt(21010,'background');
study.sample(500010,gate,true); // Пауза не є зупинкою або повторним входом.
study.sample(501010,hidden,true);
study.sample(502010,hidden,false);
study.sample(599010,hidden,true);
const report = JSON.parse(JSON.stringify(study.finish(600010)));
assert.deepEqual(report,{
  schemaVersion:1,durationMs:600000,hiddenSpacesFound:[hiddenId],events:[
    {type:'visit',atMs:0,space:'gate'},
    {type:'visit',atMs:5000,space:'court'},
    {type:'stop',atMs:6000,durationMs:6000,space:null},
    {type:'visit',atMs:14000,space:hiddenId},
    {type:'discovery',atMs:14000,space:hiddenId},
    {type:'stop',atMs:14000,durationMs:6000,space:hiddenId},
    {type:'return',atMs:20000,space:'gate'},
    {type:'background',atMs:21000},
    {type:'return',atMs:501000,space:hiddenId},
  ],
});
const movement = createStudy(0);
for (let t=0;t<=10000;t+=1000) movement.sample(t,[outside[0]+t/20000,10,500],true);
assert.deepEqual(movement.finish(10000).events,[]);
console.log('Study recorder: floor matching, stops >5 s, returns, discovery deduplication, interruptions and 600000 ms JSON PASS');
