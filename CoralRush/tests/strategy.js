import {step,spawn,STEP,zones} from '../src/core.js'

export function play(seed,policy='nearest'){
  const g=spawn(seed)
  while(g.time<340 && g.status==='playing'){
    const {x,y,size}=g.p
    const dist=f=>Math.hypot(x-f.x,y-f.y)
    const target=g.fish.filter(f=>policy==='danger'?f.size>size:size>=zones[g.zone].end?f.boss:f.size<=size)
      .sort((a,b)=>dist(a)-dist(b))[0]
    if(!target){step(g);continue}
    const ax=target.x-x,ay=target.y-y
    const d=Math.max(.1,Math.hypot(ax,ay))
    for(let frame=0;frame<.14/STEP;frame++)step(g,ax/d,ay/d,policy==='dash')
  }
  return {seed,policy,result:g.status,size:g.p.size,food:g.food,hp:g.hp,time:Math.round(g.time)}
}
