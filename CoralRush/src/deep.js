import * as T from 'three'
import {random} from './core.js'

// A broken two-masted ship gives the later schools a stationary size reference.
export function deepWater(scene,make){
  const wreck=new T.Group(),dark=new T.MeshBasicMaterial({color:0x40668c}),wood=new T.MeshBasicMaterial({color:0x527499})
  const light=new T.MeshBasicMaterial({color:0xfac97f})
  const box=new T.BoxGeometry()
  function beam(x,y,w,h,a=0,mat=dark,z=.05){
    const mesh=new T.Mesh(box,mat)
    mesh.scale.set(w,h,.14);mesh.position.set(x,y,z)
    mesh.rotation.z=a;wreck.add(mesh)
  }
  for(let i=0;i<7;i++){
    beam(0,.17*i,6.2+.35*i,.159,0,i%2?wood:dark)
  }
  for(let i=-5;i<=5;i++)beam(i*.61,.71,.16,.12,0,i%4?dark:light,.17)
  beam(-2.96,1.39,1.68,.67,.06,wood)
  for(let i=0;i<4;i++)beam(-3.48+i*.35,1.42,.21,.24,0,i%2?light:dark,.14)
  for(let x of [-1.31,1.48]){
    const h=x<0?4.3:3.18
    beam(x,h*.5+1,.122,h)
    for(let i=0;i<3;i++)beam(x,h+1-.77*i,1.63+i*.42,.079,-.09+i*.09)
    for(let a of [-.41,.41])beam(x+Math.sin(a)*h*.54,1+h*.46,.029,h*1.09,a)
  }
  beam(4,1.28,2.86,.096,.307)
  wreck.rotation.z=-.22
  scene.add(wreck)
  const rng=random(48),schools=[]
  for(let i=0;i<4;i++){
    const giant=make(7+i%2)
    giant.u.fade.value=.83
    schools.push(giant)
  }
  const spots=[]
  for(let i=0;i<2300;i++){
    const x=(rng()-.5)*84
    spots.push(x,-6.5+Math.sin(.78*x)*.68+rng()**3*2.8,rng()*6-4)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(spots,3))
  const sparks=new T.Points(geo,new T.PointsMaterial({size:.095,color:0x27e7ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  scene.add(sparks)
  return (depth,t,dt)=>{
    wreck.visible=depth>1.32
    wreck.position.set(-3.5,-8.45-Math.abs(2-depth)*2.64,-3.47)
    wreck.scale.setScalar(Math.min(1,(depth-1.32)*1.92)*1.04/(1+Math.max(0,depth-2)*.84))
    if(!wreck.visible)wreck.scale.setScalar(.01)
    sparks.position.y=-Math.max(0,depth-2)*2.58
    sparks.material.opacity=Math.max(0,depth-1)*(.28+.087*Math.sin(t*3))
    schools.forEach((mesh,i)=>{
      mesh.visible=depth>1.05
      const dir=i%2?1:-1
      mesh.swim(((i*22+t*dir*.94+147)%92+92)%92-46,3.7+1.4*Math.sin(i*3+t*.24),-13-i,
        Math.max(0,depth-1)*(4.2+i*.57),dir,.067*Math.cos(i+t),t*1.55+i,dt)
    })
  }
}
