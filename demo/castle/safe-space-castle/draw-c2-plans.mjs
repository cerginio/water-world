// Regenerate the current as-built floor plans from walkable slabs and wall sections.
import { readFile, writeFile } from 'node:fs/promises';
import { castleLayout, PLAN, planPoint } from '../../../src/scene/objects/castle/layout.js';

const layout=castleLayout(()=>({height:.2}));
const fmt=v=>Number(v.toFixed(5));
const [left,top]=planPoint(-4,-5), [right,bottom]=planPoint(28,22);
for(let n=0;n<5;n++) {
  const level=`P${n}`, y=(n-1)*PLAN.rise;
  const phase=n<4?'C3':'C2';
  const floors=layout.surfaces.filter(p=>p.id.startsWith(level)&&p.kind==='floor'&&Math.abs(p.at(0,0)-y)<1e-6);
  const walls=layout.walls.filter(w=>w.id.startsWith(level)&&Math.abs(w.y-y)<1e-6&&!w.id.includes('stair-rail'));
  const doors=layout.doors.filter(d=>d.level===level);
  const windows=layout.windows.filter(w=>Math.abs(w.y-(y+1.15))<1e-6);
  const edges=(items)=>items.map(({a,b})=>`    <line x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}"/>`).join('\n');
  const architecture=phase==='C3'?`\n  <g stroke="#40798c" stroke-width=".22"><title>Віконні прорізи</title>\n${edges(windows)}\n  </g>${n===1?`\n  <g stroke="#9f7749" stroke-width=".12" stroke-dasharray=".30 .20"><title>Арки над проходами</title>\n${edges(layout.arcades)}\n  </g>`:''}`:'';
  const approach=layout.surfaces.find(p=>p.kind==='approach');
  const marks=[...floors,...(n===1?[approach]:[])].map(p=>`<polygon points="${p.poly.map(q=>q.map(fmt).join(',')).join(' ')}"/>`);
  const height=(n===1?PLAN.approachEnd+2:bottom)-top;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="880" height="${Math.round(880*height/(right-left))}" viewBox="${left} ${top} ${right-left} ${height}">
  <title>${level} — Safe Space Castle, ${phase}</title>
  <desc>Світле — підлога та площадки на цьому рівні. Темне — стіни й огородження. Коричневе — дверні отвори. X на схід, Z на південь.</desc>
  <rect x="${left}" y="${top}" width="${right-left}" height="${height}" fill="#faf8f3"/>
  <text x="${left+1}" y="${top+2.6}" font-size="1.5" font-family="sans-serif">${level} · ${fmt(y)} м · план реалізації ${phase}</text>
  <g fill="#d5ded5" stroke="#d5ded5" stroke-width=".01">
    ${marks.join('\n    ')}
  </g>
  <g stroke="#52606b">
    ${walls.map(w=>phase==='C3'
      ?`<polygon points="${w.poly.map(p=>p.map(fmt).join(',')).join(' ')}" fill="#52606b" stroke="none"/>`
      :`<line x1="${fmt(w.a[0])}" y1="${fmt(w.a[1])}" x2="${fmt(w.b[0])}" y2="${fmt(w.b[1])}" stroke-width="${w.thick}"/>`).join('\n    ')}
  </g>
  <g fill="#a16a38">
${doors.map(d=>`    <circle cx="${fmt(d.center[0])}" cy="${fmt(d.center[1])}" r=".19"><title>${d.id}</title></circle>`).join('\n')}
  </g>${architecture}
</svg>\n`;
  const url=new URL(`diagrams/${phase}-${level}.svg`,import.meta.url);
  if(process.argv.includes('--check')) {
    if(await readFile(url,'utf8')!==svg) throw Error(`Outdated: ${url.pathname}`);
  } else await writeFile(url,svg);
}
