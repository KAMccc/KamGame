import * as T from 'three'
import {water,plankton} from './water.js'
import {fishFactory} from './fish.js'
import {reef} from './reef.js'
import {length,random,clamp,zones,PULL} from './core.js'
import {realms} from './realms.js'
import {deepWater} from './deep.js'

export function createView(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  const scene=new T.Scene(),clock={value:0}
  const camera=new T.PerspectiveCamera(50,1,.1,3600),back=new T.PerspectiveCamera(50,1,.1,110)
  const rock=water(scene,clock)
  const world=realms(rock.uniforms.fbm,clock)
  reef(scene,rock);plankton(scene,clock)
  // Gameplay actors stay legible even at the near edge of a coral bed.
  renderer.autoClear=false
  const actors=new T.Scene(),hero=new T.Scene()
  const make=fishFactory(actors,clock),distant=fishFactory(scene,clock)
  const trail=wake(actors),deep=deepWater(scene,distant)
  const meals=Array.from({length:6},()=>make(0))
  let mealId=0,round=null,elapsed=10,zoom=1,depth=0
  function chomp(e){
    const m=meals[mealId++%meals.length]
    m.changeKind(e.k);m.meal={...e,age:0};elapsed=0
  }
  const player=fishFactory(hero,clock)(-1),mobs=[]
  const aura=divineAura(hero)
  const decor=[[1,-5.11,1.2,1.09,1],[1,-6.27,1.92,.74,1],[2,5.26,-.74,1.56,-1],
   [0,3.44,1.01,.76,-1],[0,4.61,1.53,.64,-1],[0,5.64,1.14,.52,-1],[0,4.2,.52,.52,-1],
   [3,-4.06,-1.39,1.16,1],[3,-5.2,-1.91,.85,1],[1,3.61,-1.61,.76,-1]].map(a=>[make(a[0]),...a.slice(1)])
  const rng=random(731), shoals=[]
  for(let i=0;i<5;i++)for(let j=0;j<24;j++){
    const mesh=distant(0)
    mesh.u.fade.value=.72+rng()*.19
    shoals.push([mesh,i*15-30+rng()*6,1.9*Math.sin(i*2)+rng()*2.5,-7-rng()*5,.29+rng()*.41,i%2?1:-1])
  }
  let aspect=1,baseZ=10.62,half=5,phase=0,bite=0
  function resize(){
    aspect=innerWidth/innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.7,Math.sqrt(2600000/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight,false)
    for(const cam of [camera,back]){cam.aspect=aspect;cam.updateProjectionMatrix()}
    baseZ=10.62*Math.max(1,Math.min(1.48,1/aspect))
  }
  resize();window.addEventListener('resize',resize)
  function draw(g,dt,menu=false,instant=false){
    const p=g.p,z=zones[g.zone],s=z.scale
    if(round!==g){round=g;elapsed=10;for(const m of meals)m.meal=null}
    const a=1-g.transition/PULL,q=a*a*(3-2*a)
    const old=zones[Math.max(0,g.zone-1)]
    depth=g.zone-1+q
    rock.uniforms.deep.value=Math.min(3,depth)
    const prev=old.scale*(1+.005*(old.end-old.start)/old.scale)
    const next=s+.005*(p.size-z.start)
    zoom=prev**(1-q)*next**q
    const finish=g.status==='won'?1:g.finale>0?1-g.finale/3.2:0
    zoom*=1+.16*finish
    clock.value+=dt
    const t=clock.value
    const follow=instant?1:1-Math.exp(-dt*(aspect<1?11:6))
    camera.position.x+=((menu?0:p.x*(aspect<1?1:.96+.04*finish))-camera.position.x)*follow
    camera.position.y+=((menu?0:p.y*(.425+.575*finish))-camera.position.y)*follow
    camera.position.z=menu?10.62:baseZ*zoom
    camera.near=zoom*.12;camera.far=zoom*72;camera.updateProjectionMatrix()
    world.update(depth,aspect,camera.position.x/zoom)
    back.position.set(camera.position.x/zoom,camera.position.y/zoom,menu?10.62:baseZ*(1+Math.min(depth,3)*.325))
    deep(Math.min(depth,3),t,dt)
    half=camera.position.z*Math.tan(Math.PI*50/360)
    for(const [obj,x,y,z,l,dir] of shoals){
      obj.swim(((x+dir*t*.51+45)%90+90)%90-45,y+.37*Math.sin(t*.89+x),z,l,dir,.1*Math.cos(t+x),t*4+x,dt)
    }
    for(const [obj,x,y,l,dir] of decor){
      obj.visible=menu
      if(!menu)continue
      const scale=Math.min(1,aspect/1.56)
      obj.swim((x+.29*Math.sin(t*.57+x))*scale,y+.24*Math.sin(t*.77+x),-.72,l*(.26+.74*scale),dir,.14*Math.cos(t+x),t*4+x,dt)
    }
    elapsed+=dt
    bite=clamp(elapsed/.078,0,1)*clamp((.38-elapsed)/.167,0,1)
    const fresh=1-clamp(Math.abs(a-.52)*4.4,0,1)
    player.changeKind(-(1+Math.round(depth)))
    const v=Math.hypot(p.vx,p.vy)
    phase+=dt*(4+1.6*v/s)/(1+.22*depth)
    const scale=menu?Math.min(4.32,aspect*5.35):length(p.size)*(1+.082*bite)
    const tilt=Math.atan2(p.vy,Math.abs(p.vx)+.9*s)*.7
    player.swim(menu?-.15:p.x,menu?.136*Math.sin(t*1.78)-.035:p.y,.26,scale,p.dir,menu?.047*Math.sin(t*1.4):tilt,phase,dt,instant)
    player.u.flash.value=!menu&&p.safe>0&&g.hp<3?.33*(.5+.5*Math.cos(t*20)):0
    aura(player,depth,t,scale)
    player.u.bite.value=bite
    player.u.flash.value=Math.max(fresh,player.u.flash.value)
    for(const m of meals){
      const e=m.meal
      m.visible=!!e&&e.age<.237&&!menu
      if(!m.visible)continue
      e.age+=dt
      const r=clamp(e.age/.237,0,1),b=r*r
      const x=p.x+p.dir*.46*scale*Math.cos(tilt),y=p.y+scale*(.46*Math.sin(tilt)-.05)
      m.swim(e.x*(1-b)+x*b,e.y*(1-b)+y*b,0,length(e.size)*Math.max(.001,(1-r)**1.5),e.dir,0,t*10,dt,true)
    }
    for(let i=g.fish.length;i<mobs.length;i++)mobs[i].visible=false
    if(menu)for(const obj of mobs)obj.visible=false
    else for(let f of g.fish){
      const obj=mobs[f.id]??=make(f.k)
      obj.changeKind(f.k)
      obj.visible=q>.51&&Math.abs(f.x-camera.position.x)<half*aspect+length(f.size)
      if(!obj.visible)continue
      obj.swim(f.x,f.y,-.18-.081*(f.id%4),length(f.size)*Math.min(1,(q-.51)*2.4),f.dir,f.vy*.33/s,t*(4.4-f.k*.32)+f.phase,dt,instant)
    }
    trail(p,scale,dt,instant||menu||g.transition>0,s)
    renderer.clear()
    if(depth<4)renderer.render(scene,back)
    if(depth>3)renderer.render(world.skyScene,back)
    renderer.clearDepth()
    renderer.render(actors,camera)
    renderer.clearDepth()
    renderer.render(hero,camera)
    if(depth>3)renderer.render(world.weather,back)
  }
  function project(x,y,z=0){
    const ratio=camera.position.z/(camera.position.z-z), unit=innerHeight/(2*half)*ratio
    return [innerWidth/2+(x-camera.position.x)*unit,innerHeight/2-(y-camera.position.y)*unit,unit]
  }
  return {draw,project,chomp,observe:()=>({zoom,depth,bite,form:player.u.kind.value,nose:new T.Vector3(1,0,0).applyQuaternion(player.quaternion)})}
}

function wake(scene){
  const n=76,geo=new T.BufferGeometry(),rng=random(62)
  const pos=new T.BufferAttribute(new Float32Array(n*3),3)
  const force=new T.BufferAttribute(new Float32Array(n),1)
  geo.setAttribute('position',pos)
  geo.setAttribute('power',force)
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{wakeScale:{value:1}},
    vertexShader:`uniform float wakeScale;attribute float power;varying float fade;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      fade=power;
      gl_PointSize=1.+power*119.*wakeScale/gl_Position.w;
    }`,
    fragmentShader:`varying float fade;
    void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.55,.95,1.,fade*(.35*(1.-smoothstep(.0,.48,r))+.67*exp(-abs(r-.38)*26.)));
    }`
  })
  const points=new T.Points(geo,mat)
  points.frustumCulled=false;scene.add(points)
  let cursor=0,count=0
  return (p,size,dt,reset,s)=>{
    mat.uniforms.wakeScale.value=s
    if(reset){force.array.fill(0);count=0}
    const speed=Math.hypot(p.vx,p.vy)
    for(let i=0;i<n;i++){
      pos.array[i*3+1]+=dt*.3*s
      force.array[i]=Math.max(0,force.array[i]-dt*1.53)
    }
    if(!reset&&speed>.7){
      count+=dt*(p.dash?106:16)
      while(count>=1){
        const back=size*(.32+.19*rng()),side=(rng()-.5)*size*.24
        pos.setXYZ(cursor,p.x+(-p.vx*back+p.vy*side)/speed,p.y-(p.vy*back+p.vx*side)/speed,.25)
        force.setX(cursor,(p.dash?.59:.21)+rng()*.38)
        cursor=(cursor+1)%n
        count--
      }
    }
    pos.needsUpdate=force.needsUpdate=true
  }
}

function divineAura(scene){
  const circle=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{t:{value:0},level:{value:0}},transparent:true,depthWrite:false,depthTest:true,
    blending:T.AdditiveBlending,vertexShader:`varying vec2 v;void main(){
      v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,fragmentShader:`varying vec2 v;uniform float t,level;
    float stroke(float r){return 1.-smoothstep(.0009,.0039,abs(length(v)-r));}
    void main(){
      float r=length(v),a=atan(v.y,v.x);
      float glow=stroke(.32)+stroke(.342)*.72+stroke(.415)*.62;
      glow+=stroke(.37)*smoothstep(.0,.45,cos(a*24.+t));
      float glyph=cos(a*12.-t*.8);
      glow+=.9*stroke(.395+.056*pow(max(.0,glyph),5.));
      glow+=.8*stroke(.431)*smoothstep(.88,.98,cos(a*48.+t*2.));
      glow+=.37*exp(-abs(r-.334)*20.);
      vec3 c=level>9.5?vec3(1.,.74,.29):vec3(.32,.81,1.);
      gl_FragColor=vec4(c,glow*min(1.,(level-5.)*.23));
    }`
  }))
  circle.frustumCulled=false
  circle.renderOrder=-1;scene.add(circle)
  return (player,level,t,size)=>{
    circle.visible=level>5
    circle.material.uniforms.t.value=t;circle.material.uniforms.level.value=level
    circle.position.copy(player.position);circle.position.z-=.23*size
    circle.scale.setScalar(size*(.64+.046*level))
  }
}
