import * as T from 'three'
import {random} from './core.js'

const tau=Math.PI*2, {sin,cos,PI}=Math
const color=hex=>[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255]
const ground=(x,z)=>-5.22+.26*sin(x*1.12+z*.57)+.28*cos(x*.62-z*.21)+.07*sin(x*2.47-z*1.3)

export function reef(scene,material){
  const r=random(272),pick=a=>a[Math.floor(r()*a.length)]
  let vertices=[],colors=[],ids=[],flex=[]
  function patch(n,m,rgb,fn){
    const start=flex.length
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){
      const [x,y,z,ao=1,wind=0]=fn(i/n,j/m)
      vertices.push(x,y,z);flex.push(wind)
      colors.push(rgb[0]*ao,rgb[1]*ao,rgb[2]*ao)
      let a=start+(n+1)*j+i
      if(i*j) ids.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
    }
  }
  function flush(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
    g.setIndex(ids);g.computeVertexNormals()
    scene.add(new T.Mesh(g,material))
    vertices=[];colors=[];ids=[];flex=[]
  }
  function rock(x,y,z,w,h,d,far=false){
    const tint=pick([0x23686c,0x23556c,0x31485f,0x33586c,0x3c7180])
    patch(far?16:22,far?9:14,color(tint),(u,v)=>{
      const a=u*tau,b=(v-.5)*PI,k=cos(b)**.66*(1+.13*sin(5*a+b*6+x)+.09*cos(a*3-b*7+z)+.063*sin(12*a+7*b))
      return [x+w*cos(a)*k,y+h*(sin(b)+k*.08*sin(3*a+b*14)),z+d*sin(a)*k,.29+v*.71+.16*sin(a*9+b*33)]
    })
  }
  function grass(x,y,z,h,num){
    const rgb=color(pick([0x1cc591,0x379873,0x2ac487,0x68c555,0x159e94]))
    for(let i=0;i<num;i++){
      let a=tau*r(),l=h*(.29+r()*.8),w=(.02+r()*.044)*l,dx=(r()-.5)*l*1.26
      patch(2,7,rgb,(u,v)=>{
        let t=(u-.5)*2*w*Math.pow(1-v,.52)
        return [x+dx*v+sin(a+v*7)*v*.104+t*cos(a),y+v*l,z+sin(a)*(.3*v+t),(.34+.72*v)*(u==.5?1.32:.93),.117*v*v]
      })
    }
  }
  function tubes(x,y,z,h){
    const col=color(pick([0xb15bef,0xef50a9,0xf78126,0x8456fa]))
    for(let i=0;i<10;i++){
      let a=i*2.4,l=h*(.37+.62*r()),w=h*(.056+r()*.074),dx=.39*h*cos(a)*r(),dz=.38*h*sin(a)
      patch(12,7,col,(u,v)=>{
        const j=Math.round(v*7),t=[0,.32,.67,.95,1,.99,.91,.53][j]
        const rad=w*[.61,.91,.87,1.06,1,.77,.73,.58][j]*(1+.054*sin(6*tau*u))
        return [x+dx*(.4+t)+cos(u*tau)*rad,y+t*l+.02*cos(u*tau),z+dz*(.4+t)+sin(u*tau)*rad,[.25,.74,.98,1.15,1.84,1.52,.43,.08][j]]
      })
    }
  }
  function shelf(x,y,z,h){
    const col=color(pick([0xf56a39,0xffad41,0xf97682,0x9f69fd]))
    for(let i=0;i<11;i++){
      const a=i*2.4,l=h*(.21+.27*r()),t=i/11
      patch(21,5,col,(u,v)=>{
        const b=u*tau,k=l*v*(1+.133*sin(7*b+a)+.065*sin(13*b-a))
        return [x+cos(a)*h*(.49-.31*t)+cos(b)*k,y+h*t*.77+v*l*(.35+.114*sin(5*b+a)),z+sin(a)*h*.38+sin(b)*k,
          .43+.46*v+(v===1?.68:0)+.12*cos(5*b)]
      })
    }
  }
  function fan(x,y,z,h){
    const col=color(pick([0xff335e,0xff5946,0xff795e,0xf33d9c,0xffb034,0xf84276]))
    function branch(x,y,z,a,l,w,level){
      const xx=x+sin(a)*l,yy=y+cos(a)*l,zz=z+(r()-.5)*l
      const light=1.23-level*.215
      patch(6,3,col,(u,v)=>{
        const rad=w*(1-v*.4)*(level==0&&v==1?.21:1)
        return [x+(xx-x)*v+cos(a)*cos(tau*u)*rad,y+(yy-y)*v-sin(a)*cos(tau*u)*rad,z+(zz-z)*v+sin(tau*u)*rad,
          light+.22*v+(level===0&&v===1?.64:0)]
      })
      if(!level)return
      branch(xx,yy,zz,a*.71+r()*.53-.24,l*(.58+r()*.28),w*.71,level-1)
      for(let s of [-1,1]){
        const f=r()*.54+.41
        branch(x+(xx-x)*f,y+(yy-y)*f,z+(zz-z)*f,a*.76+s*(.38+r()*.61),l*(.44+r()*.41),w*.62,level-1)
      }
    }
    for(let i=-2;i<=2;i++)branch(x,y,z,i*.53,h*(.29+.176*r()),h*.049,3)
  }
  function bed(x,y,z,h){
    rock(x,y-.25*h,z,h,.52*h,h*.72)
    for(let i=0;i<6;i++){
      const a=i*2.4,dx=cos(a)*h*.73,dz=sin(a)*h*.47
      const spawn=i===0?fan:pick([tubes,grass,fan,shelf,grass])
      spawn(x+dx,y-.07*h,z+dz,(.36+r()*.57)*h,19)
    }
    pick([tubes,shelf,fan])(x,y+.12*h,z,h*.78)
  }
  patch(260,96,color(0xc6debc),(u,v)=>{
    const x=(u-.5)*78,z=7-v*31
    return [x,ground(x,z),z,.86+.09*sin(x*8+z*13+sin(x*2.38))]
  })
  for(let i=-22;i<=22;i++){
    const x=i*2.17,z=-13-r()*12,h=3+r()*8.7
    rock(x,-6,z,2+r()*3,h,3,true)
    for(let j=0;j<6;j++)rock(x+r()*3,-7+r()*h,z+2,r()*2+1,r()*3,1.75,true)
  }
  flush()
  for(let i=-8;i<=8;i++){
    let x=i*4.68
    let h=1.4+3.65*Math.abs(sin(x*.18))
    rock(x,-5.6,-8,3.76,h,2.46)
    bed(x,-5.6+h*.91,-7,1.48)
    for(let j=0;j<5;j++)rock(x+r()*3,-5.11,-6+r()*3,1+r(),.46+r()*1.52,1.15)
    if(i%3==0)flush()
  }
  for(let i=-6;i<=6;i++){
    let x=i*5.4
    for(let j=0;j<5;j++)grass(x+r()*4,-5.45,-2-r()*2,.73+r()*2.17,14)
    bed(x+1,-4.88,-2.5,1.26+r())
    bed(x-1,-5.12,1.15,1.16+r()*.57)
    if(i%2==0)flush()
  }
  for(let x of [-26,-17,-9,9,16,26]){
    rock(x,-4.31,-3,2.29,3.34,2.41)
    bed(x,-1.42,-2.5,2.09)
    bed(x-Math.sign(x)*1.12,-3.53,-1.66,1.72)
    grass(x-.44,-1.34,-3,2.18,24)
    flush()
  }
  for(let sign of [-1,1]){
    for(let i=0;i<5;i++){
      const x=(27.6+.73*sin(i*4))*sign,y=-4+i*1.91
      rock(x,y,-2.47,2.59,2.31,2.7)
      bed(x-1.34*sign,y+.73,-1.17,1.07)
    }
    flush()
  }
  bed(-6.47,-3.89,1.03,1.71)
  bed(6.55,-4.1,.93,2.11)
  flush()
}
