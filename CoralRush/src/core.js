export const STEP=1/60, UNIT=.105, X=23, Y=3.65, PULL=1.65
// Sizes are always centimetres. A zone expands the playable water, never rescales the player.
export const zones=[
  {name:'珊瑚浅滩',form:'小丑鱼',start:12,end:36,scale:1,types:[0,1,2,3,4,5],sizes:[6,10,16,23,32,44]},
  {name:'蓝湾海峡',form:'焰尾鲷',start:36,end:144,scale:3,types:[1,2,3,4,5,6],sizes:[16,28,46,72,108,138]},
  {name:'沉船峡谷',form:'雷纹鲨',start:144,end:720,scale:12,types:[2,3,4,5,6,7],sizes:[66,114,184,290,450,645]},
  {name:'无尽深渊',form:'日冕巨鲲',boss:'深渊霸主',start:720,end:3600,scale:56,types:[4,5,6,7,8,9],sizes:[340,580,950,1560,2380,3600]}
]
// New realms open after the first abyssal guardian. Dimensions are still in cm.
for(const [name,form,end,boss] of [
  ['风雨东海','沧浪灵鲲',12000],
  ['月照寒潭','望月银鲲',40000],
  ['蓬莱云海','青霄羽鲲',140000,'守山灵兽'],
  ['桃源仙境','赤霞仙鲲',480000],
  ['九霄雷池','渡劫雷鲲',1600000,'九霄雷兽'],
  ['北冥星河','北冥玄鲲',5400000],
  ['太虚天宫','太虚神鲲',18000000,'混沌巨兽']
]){
  const start=zones.at(-1).end
  zones.push({name,form,start,end,boss,scale:start/13,types:[4,6,7,8,5,boss?({140000:10,1600000:11,18000000:12})[end]:9],
    sizes:[.43,.78,1.29,1.86,2.38].map(r=>Math.round(start*r)).concat(end)})
}
export const GOAL=zones.at(-1).end,VICTORY=GOAL*1.25
const speeds=[1.14,1.05,1.4,1.35,1.55,1.7]
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0; return seed/4294967296}
}
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export const length=cm=>UNIT*cm
export function spawn(seed=328,zone=0){
  const g={seed,rng:random(seed),time:0,hp:3,food:0,status:'playing',fish:[],events:[],zone,transition:0,finale:0,
    p:{x:0,y:0,vx:0,vy:0,dir:1,size:zones[zone].start,boost:1,exhausted:false,safe:3.6,dash:false}}
  populate(g)
  return g
}
function populate(g){
  const z=zones[g.zone],s=z.scale
  g.fish=[]
  const counts=z.boss?[20,16,7,4,2,1]:[24,19,8,5,3,2]
  for(let [tier,n] of counts.entries())for(let i=0;i<n;i++){
    const f={id:g.fish.length,tier,k:z.types[tier],size:z.sizes[tier],boss:!!z.boss&&tier===5}
    reset(g,f,true)
    g.fish.push(f)
  }
  const spots=[[0,2.65,.2],[1,3.52,.77],[2,-3.4,1.4],[3,-2.8,-1.7],
    [counts[0],5.2,-1.5],[counts[0]+1,-5,.3],[counts[0]+counts[1],6.7,2.05],[counts[0]+counts[1]+8,-7,-1.7]]
  if(z.boss)spots.push([g.fish.length-1,6.9,-1.65])
  for(let [i,x,y] of spots)Object.assign(g.fish[i],{x:g.p.x+x*s,y:clamp(g.p.y+y*s,-Y*s,Y*s),dir:-Math.sign(x)})
}
function reset(g,f,first){
  const r=g.rng,s=zones[g.zone].scale
  f.x=(r()-.5)*2*X*s
  if(Math.abs(f.x-g.p.x)<s*(first&&f.tier<2?5:10))
    f.x=(first?Math.sign(f.x||1):g.p.x>0?-1:1)*(10+r()*12)*s
  f.y=(r()-.5)*2*Y*s
  f.phase=r()*6.28
  f.dir=r()<.5?-1:1
  f.pace=.82+r()*.32
  f.vy=0
}
function evolve(g){
  g.zone++
  g.transition=PULL
  Object.assign(g.p,{vx:0,vy:0,dash:false,boost:1,exhausted:false,safe:3.6})
  g.hp=3
  populate(g)
  g.events.push({type:'evolve',zone:g.zone})
}
export function step(g,ax=0,ay=0,boost=false){
  if(g.status!=='playing')return
  g.events.length=0
  const {p,fish}=g,dt=STEP,z=zones[g.zone],s=z.scale
  g.time+=dt
  if(g.finale>0){
    g.finale=Math.max(0,g.finale-dt)
    if(!g.finale)g.status='won'
    return
  }
  if(g.transition>0){g.transition=Math.max(0,g.transition-dt);return}
  p.safe=Math.max(0,p.safe-dt)
  const mag=Math.hypot(ax,ay)
  if(!Number.isFinite(mag))ax=ay=0
  else if(mag>1){ax/=mag;ay/=mag}
  p.dash=boost&&!p.exhausted&&mag>.05
  p.boost=clamp(p.boost+(p.dash?-.52:.25)*dt,0,1)
  if(!p.boost)p.exhausted=true
  if(p.boost>.29)p.exhausted=false
  const speed=(4.2*s+.021*p.size)*(p.dash?1.86:1)
  p.vx+=(ax*speed-p.vx)*.155
  p.vy+=(ay*speed-p.vy)*.155
  if(Math.abs(p.vx)>.04*s)p.dir=Math.sign(p.vx)
  p.x=clamp(p.x+p.vx*dt,-X*s,X*s)
  p.y=clamp(p.y+p.vy*dt,-Y*s,Y*s)
  for(const f of fish){
    const dx=f.x-p.x,dy=f.y-p.y,d=Math.hypot(dx,dy)/s
    const prey=f.size<=p.size,hunt=!prey&&d<(f.boss?5:2.85)&&!p.safe
    const flee=prey&&d<1.95&&!f.boss
    if((hunt||flee||f.boss&&d>9)&&Math.abs(dx)>.42*s)f.dir=Math.sign(dx)*(flee?1:-1)
    const v=s*speeds[f.tier]*f.pace*(hunt?1.28:flee?1.32:1)
    f.vy+=((hunt?clamp(-dy*1.6,-1.4*s,1.4*s):Math.sin(g.time*1.05+f.phase)*.52*s)-f.vy)*.06
    f.x+=dt*f.dir*v
    f.y=clamp(f.y+dt*f.vy,-Y*s,Y*s)
    if(Math.abs(f.x)>X*s){f.dir=f.x>0?-1:1;f.x=clamp(f.x,-X*s,X*s)}
    const l=length(p.size),m=length(f.size)
    const rx=(l+m)*.411,ry=l*(g.zone>=2?.17:.215)+m*(f.k>=4?.14:.215)
    if((dx/rx)**2+(dy/ry)**2>1)continue
    if(prey){
      if(p.size>=z.end&&!f.boss)continue
      const gain=f.boss?(z.end===GOAL?VICTORY-GOAL:0):Math.min(z.end-p.size,Math.max(.55,2.18*f.size/p.size)*s*(1+Math.min(g.zone,4)*.28))
      const heal=g.hp<3&&[.42,.82].some(r=>{const n=z.start+(z.end-z.start)*r;return p.size<n&&p.size+gain>=n})
      if(heal)g.hp++
      p.size+=gain;g.food++
      g.events.push({type:'eat',id:f.id,x:f.x,y:f.y,k:f.k,size:f.size,dir:f.dir,gain,heal,boss:f.boss})
      if(f.boss){
        if(g.zone<zones.length-1){evolve(g);return}
        g.fish=fish.filter(other=>other!==f)
        Object.assign(p,{vx:0,vy:0,dash:false,safe:0})
        g.finale=3.2
        return
      }
      reset(g,f,false)
      if(p.size>=z.end){
        if(!z.boss)evolve(g)
        else g.events.push({type:'hunt'})
        return
      }
    }else if(!p.safe){
      g.hp--;p.safe=3.35
      p.vx=-Math.sign(dx||1)*7*s;p.vy=-Math.sign(dy)*3*s
      f.dir=Math.sign(dx||1)
      g.events.push({type:'hit',x:p.x,y:p.y})
      if(!g.hp){g.status='lost';return}
    }
  }
}
