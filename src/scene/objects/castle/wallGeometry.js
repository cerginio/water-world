const EPS=1e-7;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
const offset=(p,d,t)=>[p[0]+d[0]*t,p[1]+d[1]*t];
const unit=(a,b)=>{const d=sub(b,a), n=Math.hypot(...d);return d.map(v=>v/n);};
const normal=d=>[-d[1],d[0]];
const seamKey=p=>p.map(x=>Math.round(x/EPS)).join(',');

// Clip a wall centreline against the window's clear zone, expanded by its
// thickness. Perpendicular walls that only end in the opening count too.
export function blocksWindow(a,b,w) {
  const u=unit(a,b), v=normal(u), d=dot(sub(b,a),u), margin=w.thick/2+.065;
  const local=p=>{const q=sub(p,a);return [dot(q,u),dot(q,v)];};
  const p=local(w.a), q=local(w.b);
  let first=0,last=1;
  const limits=[[-margin,d+margin],[-.65-margin,.65+margin]];
  for(let i=0;i<2;i++) {
    const [min,max]=limits[i], delta=q[i]-p[i];
    if(Math.abs(delta)<EPS) {if(p[i]<min||p[i]>max) return false;continue;}
    const lo=(min-p[i])/delta,hi=(max-p[i])/delta;
    first=Math.max(first,Math.min(lo,hi));last=Math.min(last,Math.max(lo,hi));
    if(first>last) return false;
  }
  return true;
}

/** @typedef {{a:number[],b:number[],thick:number,y:number,top:number}} WallRun */

// Use a common pair of offset-line intersections at an L joint. A branch at a
// T joint terminates on the receiving wall face instead of piercing it.
/** @param {WallRun[]} walls */
export function wallFootprints(walls) {
  const runs=walls.map(w=>{
    const d=unit(w.a,w.b),n=normal(d),half=w.thick/2;
    return {w,d,n,half,poly:[offset(w.a,n,half),offset(w.b,n,half),offset(w.b,n,-half),offset(w.a,n,-half)]};
  });
  /** @type {Map<string,{i:number,end:number}[]>} */
  const ends=new Map();
  for(const [i,{w}] of runs.entries()) for(const [end,p] of [w.a,w.b].entries()) {
    const key=seamKey(p);
    if(!ends.has(key)) ends.set(key,[]);
    ends.get(key).push({i,end});
  }
  const same=(a,b)=>Math.abs(a.y-b.y)<EPS&&Math.abs(a.top-b.top)<EPS;
  for(const [i,{w,d,n,half,poly}] of runs.entries()) for(const [end,p] of [w.a,w.b].entries()) {
    const incoming=end?d:d.map(x=>-x);
    const peers=ends.get(seamKey(p)).filter(q=>q.i!==i&&same(w,runs[q.i].w));
    const positive=end?1:0,negative=end?2:3;
    if(peers.length===1) {
      const peer=peers[0], other=runs[peer.i];
      const side=peer.end===end?-1:1, denom=cross(d,other.d);
      if(Math.abs(denom)>EPS) {
        const distance=(s)=>cross(sub(offset(p,other.n,s*side*other.half),offset(p,n,s*half)),other.d)/denom;
        const left=distance(1),right=distance(-1);
        if(Math.max(Math.abs(left),Math.abs(right))<=2*Math.max(w.thick,other.w.thick)) {
          poly[positive]=offset(poly[positive],d,left);
          poly[negative]=offset(poly[negative],d,right);
        }
      }
      continue;
    }
    for(const [j,other] of runs.entries()) {
      if(j===i||other.w.y>w.y+EPS||other.w.top<w.top-EPS) continue;
      const along=dot(sub(p,other.w.a),other.d);
      const signed=dot(sub(p,other.w.a),other.n), approach=dot(incoming,other.n);
      const length=dot(sub(other.w.b,other.w.a),other.d);
      if(along< -EPS||along>length+EPS||Math.abs(signed)>EPS||Math.abs(approach)<.35) continue;
      if(along<EPS||along>length-EPS) {
        const onward=along<EPS?other.d:other.d.map(x=>-x);
        if(!ends.get(seamKey(p)).some(({i:k,end:e})=>k!==i&&k!==j&&same(other.w,runs[k].w)&&
          dot(onward,runs[k].d)*(e?-1:1)<-.99999)) continue;
      }
      const trim=q=>offset(q,incoming,(-Math.sign(approach)*other.half-dot(sub(q,other.w.a),other.n))/approach);
      poly[positive]=trim(poly[positive]);poly[negative]=trim(poly[negative]);
      break;
    }
  }
  return runs.map(r=>r.poly);
}
