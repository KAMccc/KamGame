import * as T from 'three'
import {random,clamp} from './core.js'

// A panorama of peaks, temples and pines. The sky, waterfalls, clouds and
// weather are animated separately, with the sun behind the ridgelines.
function panorama(foreground){
  const r=random(foreground?944:672)
  const canvas=document.createElement('canvas')
  canvas.width=3072;canvas.height=1280
  const c=canvas.getContext('2d')
  function polygon(points,col){
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.fillStyle=col;c.fill()
  }
  function line(x,y,a,b,width,col){
    c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  function pine(x,y,h){
    let a=x,b=y
    for(let i=1;i<=4;i++){
      const j=x-(i%2)*h*.146,k=y-i*h*.23
      line(a,b,j,k,h*(.074-.013*i),'#183149')
      a=j;b=k
      for(let s of [-1,1]){
        const d=(.2+r()*.25)*s*h*(1.18-i*.14)
        line(j,k,j+d,k-.06*h,h*.028,'#203448')
        for(let n=0;n<11;n++){
          c.fillStyle=n<7?'#102e40':'#35625e'
          c.beginPath()
          c.ellipse(j+d*(.51+r()*.84),k-h*(.055+r()*.09),h*(.035+r()*.118),h*(.013+r()*.04),0,0,6.29);c.fill()
        }
      }
    }
  }
  function tower(x,y,size,floors){
    c.save();c.translate(x,y);c.scale(size,size)
    for(let i=0;i<floors;i++){
      c.fillStyle='#251f37';c.fillRect(-29,-29,58,29)
      for(let j=-2;j<=2;j++){
        c.fillStyle=r()<.28?'#a96637':'#ffcf76';c.fillRect(j*10-3,-23,6,19)
        line(j*10,-24,j*10,-4,1,'#784339')
      }
      c.fillStyle='#a44e36';c.fillRect(-34,-3,68,4)
      for(let j of [-1,1]){
        c.beginPath();c.moveTo(0,-62);c.bezierCurveTo(j*13,-45,j*28,-32,j*59,-43)
        c.lineTo(j*48,-32);c.quadraticCurveTo(j*27,-24,0,-27)
        c.fillStyle='#142339';c.fill()
        c.strokeStyle='#f4b35d';c.lineWidth=1.8;c.stroke()
        line(j*51,-36,j*51,-21,1.2,'#e6a452')
        c.fillStyle='#ff9e41';c.fillRect(j*51-2,-22,4,6)
      }
      c.translate(0,-44);c.scale(.84,.89)
    }
    line(0,-7,0,-51,3,'#f4c978')
    c.restore()
  }
  function crag(x,y,w,h,air,temple){
    const left=[],right=[]
    for(let i=0;i<=48;i++){
      const t=i/48,k=air?Math.pow(1-t,.5):.52+.58*t
      left.push([x-w*k*(.84+r()*.19+.115*Math.sin(i*.51)),y+t*h])
      right.unshift([x+w*k*(.84+r()*.16+.14*Math.sin(i*.42)),y+t*h])
    }
    const fill=c.createLinearGradient(x-w,y,x+w,y+.27*h)
    fill.addColorStop(0,'#50828a');fill.addColorStop(.36,'#32556b')
    fill.addColorStop(.55,'#203955');fill.addColorStop(1,'#132b48')
    polygon([...left,...right],fill)
    c.save();c.clip()
    for(let i=0;i<90;i++){
      const a=x+(r()-.5)*w*2,b=y+r()*h
      line(a,b,a-w*.15,b+h*r()*.74,1+r()*w*.13,r()<.48?'#97e8d923':'#05172a38')
    }
    c.restore()
    const tw=w*(air?.84:.43)
    if(temple){
      tower(x,y+2,tw*.011,temple)
      tower(x-tw*.63,y+1,tw*.005,2)
      tower(x+tw*.64,y+2,tw*.0048,1)
    }
    for(let i=0;i<14;i++){
      const t=(r()-.5)*2
      if(temple&&Math.abs(t)<.42)continue
      pine(x+t*tw,y+4,tw*(.12+r()*.46))
    }
    if(air){
      const a=x+tw*.43
      const waterfall=c.createLinearGradient(0,y,0,y+h*1.72)
      waterfall.addColorStop(0,'#d2ffffc9');waterfall.addColorStop(.55,'#96eaf37a');waterfall.addColorStop(1,'#a0deff00')
      for(let j=0;j<17;j++){
        const u=a+r()*tw*.104
        line(u,y,u+r()*12,y+h*1.77,1+r()*2,waterfall)
      }
      for(let j=0;j<10;j++){
        const a=x+(r()-.5)*w*2.4,b=y+h*(.7+r()*.63),k=4+r()*14
        polygon([[a,b],[a+k,b-2],[a+k*.5,b+k*1.5]],'#324969')
      }
    }
  }
  if(!foreground){
    for(let j=0;j<3;j++)for(let i=0;i<19;i++){
      const x=i*185+r()*97-170,y=302+j*184+r()*421
      c.globalAlpha=.32+.21*j
      crag(x,y,48+r()*123,1350-y,false,0)
    }
  }else{
    for(const data of [[235,530,94,188,1,2],[682,436,122,215,1,5],[1050,981,143,340,0,3],[1555,842,78,126,1,2],[1975,1033,157,305,0,1],[2310,611,154,226,1,4],[2831,392,115,215,1,0]])crag(...data)
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=T.RepeatWrapping
  return map
}
const vertexShader=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const sky=`
varying vec2 vUv;
uniform sampler2D fbm,farHills,nearHills;
uniform vec3 zenith,mist,sun;
uniform float time,ratio,scroll,rain,night,temples,alpha,thunder,stage,sea;
float hash(vec2 p){return fract(sin(dot(p,vec2(56.13,37.907)))*42753.13);}
float cloud(vec2 p){
  float a=texture2D(fbm,p).r;
  a+=texture2D(fbm,p*2.01+.03*a).a*.48;
  a+=texture2D(fbm,p*4.23).g*.26;
  return a*.57;
}
float ring(float d,float r,float w){return 1.-smoothstep(w,w+.0018,abs(d-r));}
void main(){
  vec2 p=(vUv-.5)*vec2(ratio,1.);
  vec2 skyUV=p+vec2(scroll*.001,0.);
  float t=time*.014;
  float h=vUv.y;
  vec3 col=mix(mist,zenith,smoothstep(.15,1.,h));
  vec2 toSun=skyUV-vec2(.16*min(1.,ratio),.222);
  float d=length(toSun);
  float radius=.072+.044*night+.066*smoothstep(9.,10.,stage);
  float stars=0.;
  for(int i=0;i<2;i++){
    vec2 z=skyUV*float(99-i*52);
    z.y+=hash(vec2(floor(z.x),5.))*3.;z.x+=hash(vec2(floor(z.y),6.))*.9;
    float seed=hash(floor(z));
    stars+=step(.945,seed)*pow(max(0.,1.-length(fract(z)-.5)*6.),2.)*(.6+.4*sin(time*2.+seed*220.));
  }
  col+=stars*night*vec3(1.1,1.3,1.5);
  vec2 q=skyUV*vec2(.28,.64);
  float a=cloud(q+vec2(.18*t,.14));
  float b=cloud(q*vec2(1.74,2.2)-vec2(t*.2,a*.28));
  float belt=exp(-abs(skyUV.y-.145-.18*sin(skyUV.x*4.+t*3.))*9.);
  col+=night*vec3(.24,.18,.56)*belt*(a+b)*smoothstep(.33,.65,b);
  col+=sun*.48*exp(-max(.0,d-radius)*7.);
  col=mix(col,sun*(1.13+.17*a),1.-smoothstep(radius-.002,radius,d));
  if(stage>5.){
    float ang=atan(toSun.y,toSun.x)+time*.047;
    float arc=ring(d,radius+.017,.0006)+ring(d,radius+.045,.0011);
    arc+=ring(d,radius+.029,.002)*smoothstep(.76,.97,cos(ang*48.));
    arc+=ring(d,radius+.083,.003)*smoothstep(.976,1.,cos(ang*16.));
    col+=arc*sun*.74*temples;
  }
  float billows=smoothstep(.37,.71,a*.56+b*.69+rain*.074);
  col=mix(col,mix(zenith,mist,.45)+sun*.16*(1.-a),billows*(.33+.54*rain));
  if(thunder>.0){
    float pulse=pow(max(0.,cos(time*1.56)),32.)*thunder;
    float fork=.41+.16*h+.175*texture2D(fbm,vec2(h*.43,.17)).r+.047*texture2D(fbm,vec2(h*1.8,.21)).a;
    float delta=abs(p.x+mix(-1.,1.,step(.5,fract(time*.124+.24)))*(fork-.17));
    col+=vec3(.54,.67,1.)*pulse*(.15+exp(-delta*84.)+exp(-delta*565.))*smoothstep(.38,.79,h);
  }
  float aspect=min(ratio,2.35);
  vec2 layer=vec2(.5+(vUv.x-.5)*aspect/2.4,h);
  vec4 hills=texture2D(farHills,layer+vec2(scroll*.004+.13*stage,.08*(1.-temples)));
  vec4 island=texture2D(nearHills,layer+vec2(scroll*.008+.18*(stage-10.),.01*sin(t*5.)+.11*sin(stage*2.51)));
  col=mix(col,mix(mist,hills.rgb*(.86-.49*night),.77),hills.a*(1.-.63*sea));
  col+=.135*sun*exp(-d*4.);
  float fog=cloud(q*vec2(1.5,4.1)-vec2(t,.0));
  col=mix(col,mist,.84*smoothstep(.18,.72,fog+.26-h*.75));
  vec3 rock=island.rgb*(vec3(.64)+mist*.55)*(1.-.48*night);
  rock+=smoothstep(.63,.89,island.r)*sun*(.36+night);
  col=mix(col,rock,island.a*temples);
  vec2 wind=q*vec2(1.06,4.56)+vec2(t*.89,.0);
  float cloudTop=.19+.32*cloud(wind)-.16*cloud(wind*.53);
  float foam=cloud(wind*vec2(2.,2.7)+b*.128);
  float veil=1.-smoothstep(cloudTop-.19,cloudTop+.095,h-.12*(foam-.48));
  vec3 vapor=mix(zenith,mist,.38+foam*.62)+sun*.21*foam;
  col=mix(col,vapor,veil*(1.-sea));
  if(h<.4&&sea>0.){
    vec2 w=vec2(p.x,.018/(.405-h));
    float waves=cloud(w*vec2(.72,1.9)+t);
    vec3 water=mix(zenith*.48,mist*.87,waves);
    water+=sun*smoothstep(.48,.7,waves)*exp(-abs(toSun.x)*9.);
    col=mix(col,water,smoothstep(.0,.053,.4-h)*sea);
  }
  gl_FragColor=vec4(col,alpha);
}`
const particles=`
varying vec2 vUv;
uniform float time,ratio,rain,petals,alpha,stars;
float hash(vec2 p){return fract(sin(dot(p,vec2(23.3,65.18)))*15731.923);}
void main(){
  vec2 p=vUv*vec2(ratio,1.);
  float a=0.;
  if(rain>.0)for(int j=0;j<2;j++){
    float i=float(j);
    vec2 q=vec2(p.x-.19*p.y,p.y+time*(1.45+i*.74))*vec2(132.-i*55.,9.-i*3.);
    q.y+=hash(vec2(floor(q.x),37.))*6.;
    float rnd=hash(floor(q));
    vec2 f=fract(q)-.5;f.x+=.71*(rnd-.7);
    a+=step(.63,rnd)*max(0.,1.-abs(f.x)*9.)*max(0.,1.-abs(f.y)*5.)*.39*rain;
  }
  vec3 glow=vec3(.71,.92,1.)*a;
  vec2 q=(p+vec2(.04*time+.03*sin(p.y*6.+time),time*(.13*petals-.061*stars)))*vec2(12.,10.);
  q.y+=hash(vec2(floor(q.x),19.))*5.;
  float s=hash(floor(q));
  vec2 f=fract(q)-.5+vec2(s-.5,hash(floor(q)+23.)-.5)*.68;
  float angle=s*6.+time*1.7;
  f*=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
  float petal=1.-smoothstep(.034,.078,length(f*vec2(1.3+.57*cos(time*4.+s*9.),.66)));
  vec3 petalsColor=vec3(1.,.47,.69)*step(.42,s)*petal*petals;
  glow+=petalsColor;
  glow+=step(.59,s)*vec3(1.,.8,.37)*stars*exp(-length(f)*36.);
  gl_FragColor=vec4(glow,alpha);
}`
// Zenith, horizon, light, rain, night, temples, lightning, sea, petals, motes.
const palettes=[
  [0x163253,0x7b9aa9,0xb8d6de,1,.15,0,.64,1,0,0],
  [0x060c34,0x325588,0xaeeaff,0,1,0,0,1,0,.4],
  [0x278ab8,0xffdc98,0xffe992,0,0,1,0,0,0,.66],
  [0x98467a,0xffb690,0xffde9b,0,.16,1,0,0,1,.42],
  [0x151035,0x6e5eaf,0x9fa2fa,1,.83,.68,1,0,0,0],
  [0x030828,0x1c5185,0x72dfff,0,1,.34,0,0,0,1],
  [0x254395,0xffb777,0xffe59b,0,.68,1,0,0,0,1]
]
export function realms(fbm,clock){
  const skyScene=new T.Scene(),weather=new T.Scene()
  const keys=['zenith','mist','sun','rain','night','temples','thunder','sea','petals','stars']
  const u={time:clock,fbm,ratio:{},scroll:{},alpha:{},stage:{},farHills:{},nearHills:{}}
  keys.forEach((k,i)=>u[k]={value:i<3?new T.Color():0})
  for(const [scene,fragmentShader] of [[skyScene,sky],[weather,particles]]){
    const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:u,vertexShader,fragmentShader,depthWrite:false,depthTest:false,transparent:true,
      blending:scene===weather?T.AdditiveBlending:T.NormalBlending
    }))
    m.frustumCulled=false;scene.add(m)
  }
  const tmp=new T.Color()
  function update(depth,ratio,scroll){
    if(depth<=3)return
    if(!u.farHills.value){
      u.farHills.value=panorama(false)
      u.nearHills.value=panorama(true)
    }
    const level=clamp(depth-4,0,palettes.length-1)
    const lo=palettes[Math.floor(level)],hi=palettes[Math.ceil(level)],f=level%1
    u.stage.value=depth;u.alpha.value=clamp(depth-3,0,1)
    u.ratio.value=ratio;u.scroll.value=scroll
    keys.forEach((k,i)=>{
      if(i<3)u[k].value.setHex(lo[i],T.LinearSRGBColorSpace).lerp(tmp.setHex(hi[i],T.LinearSRGBColorSpace),f)
      else u[k].value=lo[i]+(hi[i]-lo[i])*f
    })
  }
  return {skyScene,weather,update}
}
