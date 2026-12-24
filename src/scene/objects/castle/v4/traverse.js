import {local,world,places,towers} from './plan.js'

// The two opposed flights share a half-landing at +7 and a storey at -7.
function stair(s){
  const [x,z]=local(s.x,s.z)
  for(const ids of towers){
    const [,X,Y,Z]=places[ids[0]], u=x-X, v=z-Z
    if(Math.abs(u)<9 && v<-4 && v>-10 && s.y>=Y-.01 && s.y<=Y+6*(ids.length-1)+.01)
      return {u,v,X,Z,Y}
  }
}

// A virtual ramp only for the eye. Never write the view direction.
export function traversal(intervals,dryAt){
  let air, queued=false, correction=0, turn=0, side=0, steering=0
  function reset(){air=null;queued=false;correction=steering=turn=side=0}
  function guide(s,dt,intent){
    const t=stair(s), hint=intent.look?.yaw??0
    if(!api.assist || !t || !(intent.forward>0) || intent.strafe || intent.turn || hint*turn<0){
      steering=turn=side=0;return
    }
    const {u,v,X,Z}=t
    const [x,z]=local(s.x+Math.sin(s.yaw),s.z+Math.cos(s.yaw))
    const dx=x-X-u, dz=z-Z-v, sign=Math.sign(u)
    // Only round the end of the central partition on a deliberate turn.
    if(Math.abs(u)<5.55){steering=turn=side=0;return}
    if(!turn && sign*dx>.52 && Math.abs(hint)>.0005 && Math.abs(hint)<.35){
      const across=v>-7?-1:1
      if(Math.sign(hint)!==-sign*across)return
      turn=Math.sign(hint);side=across
    }
    if(!turn)return
    const goal=-7+1.5*side, offset=goal-v
    if(offset*side<.38 || sign*dx<-.25){steering=turn=side=0;return}
    const [tx,tz]=world(X+sign*7,Z+goal)
    const angle=Math.atan2(tx-s.x,tz-s.z)-s.yaw
    const delta=Math.atan2(Math.sin(angle),Math.cos(angle))
    if(delta*turn<0){steering=turn=side=0;return}
    steering+=Math.max(-12*dt,Math.min(12*dt,delta-steering))
    return {forward:intent.forward*Math.cos(steering),strafe:-intent.forward*Math.sin(steering)}
  }
  function eyes(s){
    const t=stair(s)
    if(!t){
      const [x,z]=local(s.x,s.z)
      const delta=2+.4*(z-46)-s.y
      correction=Math.abs(x+42)<1.6 && z>=46 && z<=66 && Math.abs(delta)<.1 ? delta : 0
      return
    }
    const dir=t.v>-7?1:-1
    const ramp=Math.max(0,Math.min(3,1.5+.3*dir*t.u))
    const phase=t.Y+(dir<0?3:0)+ramp
    const error=phase+6*Math.round((s.y-phase)/6)-s.y
    if(Math.abs(error)>.15){correction=0;return}
    correction=error
  }
  // Sweep strokes, wave lift and vertical commands through the same solids.
  function clear(x,y,z,height,radius){
    return !intervals(x,z,radius).some(([lo,hi])=>lo<y+height-1e-6 && hi>y+1e-6)
  }
  function swim(s,next,height,radius){
    const dx=next.x-s.x,dy=next.y-s.y,dz=next.z-s.z
    const count=Math.max(1,Math.ceil(Math.hypot(dx,dy,dz)/.08))
    let {x,y,z}=s
    for(let n=0;n<count;n++){
      const X=x+dx/count,Z=z+dz/count,Y=y+dy/count
      if((dx||dz) && clear(X,y,Z,height,radius)){x=X;z=Z}
      if(dy && clear(x,Y,z,height,radius))y=Y
    }
    return {x,y,z,moved:Math.hypot(x-s.x,z-s.z)}
  }
  function drop(x,y,z,height,radius,bed){
    const spans=intervals(x,z,radius)
    let floor=dryAt({x,y,z}) ? -Infinity : bed
    for(const [,hi] of spans)if(hi<=y && hi>floor)floor=hi
    if(!Number.isFinite(floor) || floor>y || spans.some(([lo,hi])=>lo<floor+height && hi>floor+1e-6))return null
    return {floor,dry:dryAt({x,y:floor+.1,z})}
  }
  const api={assist:true,swim,drop,clear,reset,guide,eyes,get offset(){return correction},get airborne(){return !!air},
    jump(){if(air||queued)return false;queued=true;return true},
    advance(s,dt,heading,height,radius,ground,water,enter){
      if(queued){
        reset()
        const speed=heading?.speed??0
        // Raise the arc only for a nearby lip. The limit is measured once
        // from take-off, never from a later position in the air.
        let rise=.78
        if(heading){
          for(let d=0;d<=speed*.42;d+=.08){
            for(const [,top] of intervals(s.x+d*heading.x,s.z+d*heading.z,radius)){
              const lip=top-s.y
              if(lip>0 && lip<height-1e-8)rise=Math.max(rise,lip+.24)
            }
          }
        }
        air={vx:(heading?.x??0)*speed,vz:(heading?.z??0)*speed,
          vy:Math.sqrt(28*Math.min(rise,height-1e-7)),limit:s.y+height-1e-7,hold:rise>=height ? .24 : 0}
      }
      if(!air)return
      const x0=s.x,z0=s.z
      // Bound the swept distance even on a long fall or a missed frame.
      while(dt>1e-8 && air){
        const h=Math.min(dt,.035/Math.max(1,Math.abs(air.vy)+1,Math.hypot(air.vx,air.vz)))
        dt-=h
        const x=s.x+air.vx*h,z=s.z+air.vz*h
        const spans=intervals(x,z,radius)
        const g=ground(x,z)
        const free=g && (g.height<=s.y+.001 || dryAt({x,y:s.y+.1,z})) && !spans.some(([lo,hi])=>lo<s.y+height-.00001 && hi>s.y+1e-9)
        if(free){s.x=x;s.z=z}
        const bed=free?g:ground(s.x,s.z)
        let floor=dryAt({x:s.x,y:s.y+.1,z:s.z}) ? -Infinity : bed?.height??-Infinity, roof=Infinity
        for(const [lo,hi] of free?spans:intervals(s.x,s.z,radius)){
          if(hi<=s.y+1e-9)floor=Math.max(floor,hi)
          if(lo>=s.y+height-.00001)roof=Math.min(roof,lo-height)
        }
        const crest=air.hold>0 && air.vy<=14*h && roof>=air.limit
        const next=crest?air.limit:s.y+(air.vy-7*h)*h
        if(crest){air.hold-=h;air.vy=0}
        else air.vy-=14*h
        s.y=Math.min(roof,next)
        if(next>=roof){air.vy=0;air.hold=0}
        const level=water(s.x,s.z)
        if(air.vy<0 && s.y<=level && floor<level-.5 && !dryAt({x:s.x,y:s.y+.1,z:s.z})){
          enter(s.x,s.z);air=null
        }else if(air.vy<=0 && s.y<=floor){
          s.y=floor;s.normal=floor===bed?.height?bed.normal:{x:0,y:1,z:0};air=null
        }
      }
      return Math.hypot(s.x-x0,s.z-z0)
    }
  }
  return api
}
