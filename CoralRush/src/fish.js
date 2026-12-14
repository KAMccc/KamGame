import * as T from 'three'

// Each species is one skinned surface with paired eyes and individually ribbed fins.
function model(k) {
  const shark=k>=4||k<=-3, hero=k<0, giant=k<=-4||k>=7
  const height=[.158,.238,.216,.286,.115,.107,.127,.153,.164,.167,.15,.151,.171][k]||[0,.214,.19,.136,.155,.13,.159,.115,.147,.131,.167,.16][-k]
  const PI=Math.PI,positions=[],coords=[],indices=[],jaw=[]
  function grid(n,m,type,fn){
    const base=positions.length/3
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      const [x,y,z,side=0]=fn(u,v)
      positions.push(x,y,z);coords.push(u,v,type);jaw.push(side)
      if(i&&j){let a=base+j*(n+1)+i;indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1)}
    }
  }
  const start=shark?-.34:-.311
  const h=t=>height*(.145*(1-t)+Math.pow(Math.max(0,Math.sin(Math.PI*t**1.34)),.64)*(.84+.123*t))
  const radius=shark?.77:k===3?.315:.535
  // The two half-shells have distinct vertices at the lip seam.
  for(const side of [1,-1])grid(hero?64:32,hero?22:11,0,(u,v)=>{
    const t=1-(1-u)**1.55,a=(v-.5)*PI+(side<0?PI:0)
    return [start+t*(.5-start),Math.cos(a)*h(t)+.015*Math.sin(t*5),Math.sin(a)*h(t)*radius,side]
  })
  // Bridge the two lips across the width of each jaw, leaving the sides open.
  // Sample exactly the same longitudes as the skin to keep both rims welded.
  if(hero)for(const side of [-1,1])grid(24,14,side===1?7:8,(u,v)=>{
    const t=1-(1-(40+24*u)/64)**1.55
    return [start+t*(.5-start),.015*Math.sin(t*5),h(t)*radius*(v*2-1),side]
  })
  grid(15,24,1,(u,v)=>{
    const w=2*v-1
    if(shark){
      const reach=Math.abs(w), x=-.323-.17*reach**1.3
      return [x+(.06-u*.104)*(1-.94*reach),w*(w<0?.14:.2),0]
    }
    const spread=k===0?.132:.145
    return [start+.078-u*(.265-(hero?.068*w*w:.032*Math.cos(w*3)+.033)), .016+w*(.028+u*(spread-.028))+.017*u*u,.008*Math.sin(v*12)*u]
  })
  function fin(x1,y1,x2,y2,x3,y3,x4,y4,type=2,z=.002){
    grid(20,6,type,(u,v)=>{
      const c=1-u, r=c*c*c,s=3*u*c*c,t=3*u*u*c,q=u**3
      return [T.MathUtils.lerp(x1,x4,u)*(1-v)+(r*x1+s*x2+t*x3+q*x4)*v,
        T.MathUtils.lerp(y1,y4,u)*(1-v)+(r*y1+s*y2+t*y3+q*y4)*v,z]
    })
  }
  if(k<=-5){
    const rank=-k-5
    const crest=[.083,.16,.095,.17,.19,.11,.22][rank]
    const plumes=[5,3,6,7,5,4,8][rank]
    for(let i=0;i<plumes;i++){
      const t=i/plumes,x=.244-.45*t,y=h((x-start)/(.5-start))
      fin(x-.141,y*.43,x-.285,y+crest*(1.1-t*.75),x-.127,y+.047,x+.017,y*.77,2,.002+i*.0019)
    }
    fin(-.254,-.029,-.48,-.20,-.14,-.17,.038,-.065)
    // Swept, paired wing fins and two flexible barbels.
    for(const side of [-1,1]){
      const layers=[1,2,4,3,3,4,6][rank]
      for(let j=0;j<layers;j++){
        const spread=.193+(layers-j)*.048
        grid(26,8,9,(u,v)=>{
          const span=u*(.24+.05*(layers-j)),arc=Math.sin(u*Math.PI)
          const width=(v-.5)*(.043+arc*.071)*(1-u**3)
          return [.198-span-.105*arc, -.022-spread*u*.53+width-.061*arc+j*.049*u,
             side*(height*.685+spread*u*.84)]
        })
      }
      grid(44,5,10,(u,v)=>{
        const a=v*PI*2,w=.006*(1-u*.91),l=rank>=3?.87:.56
        return [.398-u*l,-.042-.135*Math.sin(PI*u)+u*.051*Math.sin(11*u)+w*Math.sin(a),
          side*(.068+.181*Math.sin(u*2.91)+w*Math.cos(a))]
      })
      if(rank>=2){
        for(let j=0;j<(rank===6?3:2);j++){
          grid(18,8,11,(u,v)=>{
            const a=v*PI*2,r=(1-u)*.023
            return [.323-.124*u+.044*Math.sin(u*4)-j*.042+r*Math.cos(a),
              .068+(.147-j*.03+(rank===6?.059:0))*u+.017*Math.sin(u*7+j),side*(.049+u*.078+r*Math.sin(a))]
          })
        }
      }
      grid(34,6,12,(u,v)=>{
        const w=(v-.5)*(.036+.041*Math.sin(u*PI))*(1-u*u)
        return [-.245-u*(rank>=5?.46:.343),side*(.049+u*.159+.039*Math.sin(u*5))+w,0]
      })
    }
  }else if(k>=10){
    for(let i=0;i<6;i++){
      const x=.25-i*.088,y=h((x-start)/(.5-start))
      fin(x-.12,y*.53,x-.12,y+.245-i*.022,x-.07,y+.164-i*.019,x+.012,y*.62,2,.002+i*.002)
    }
    for(let side of [-1,1]){
      grid(28,8,11,(u,v)=>{
        const a=v*PI*2,r=.024*(1-u)
        return [.27-.08*u+.115*Math.sin(u*3.79)+r*Math.cos(a),.087+u*.17,side*(.063+.041*u+r*Math.sin(a))]
      })
      fin(-.258,-.043,-.473,-.186,-.16,-.21,.049,-.068)
    }
  }else if(giant||k===-2){
    for(let i=0;i<7;i++){
      const x=.18-.057*i,b=height*(1-.097*i),top=b+.142-.013*i
      fin(x-.09,b*.74,x-.176,top+.041,x-.09,top,x+.017,b*.79)
    }
    fin(-.25,-.043,-.41,-.227,-.29,-.19,.056,-.092)
  }else if(shark){
    fin(-.121,.079,-.08,.137,-.116,.351,.138,.068)
    fin(-.285,.037,-.28,.087,-.278,.119,-.21,.052)
    fin(-.19,-.053,-.23,-.14,-.19,-.12,-.08,-.043)
  }else{
    fin(-.239,.06,-.241,height*1.44,.026,height*1.41,.1,height*.73)
    fin(-.017,height*.81,.036,height*1.58,.201,height*1.45,.288,height*.71)
    fin(-.24,-.052,-.247,-height*1.41,-.10,-height*1.36,.055,-height*.75)
    fin(.073,-height*.77,.037,-height*1.53,.125,-height*1.36,.195,-height*.71)
  }
  for(let side of [-1,1]){
    grid(14,12,3,(u,v)=>{
      const w=(v-.5)*2
      return [(shark?.185:.168)-u*(shark?.253:.225-w*w*.067),-.026-u*(shark?.129:.069)+w*(shark?.047*(1-u*.94):.024+u*.052),side*(height*radius*.88+u*(shark?.211:.073))]
    })
    const ex=hero?(shark?.35:.381):shark?.363:.378,ey=hero?.046:shark?.019:height*.185
    let er=hero?(shark?.027:.039):shark?.016:.036
    const ez=h((ex-start)/(.5-start))*radius*.92
    for(let i=0;i<3;i++){
      grid(18,10,4+i,(u,v)=>{
        const a=Math.PI*2*u,b=Math.PI*(v-.5),r=er*[1,.782,.19][i]
        return [ex+Math.cos(a)*Math.cos(b)*r+i*.003-(i==2?.012:0),
          ey+Math.sin(b)*r+(i==2?.012:0), side*(ez+[0,.46,.961][i]*er+.65*r*Math.cos(b)*Math.sin(a))]
      })
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('jaw',new T.Float32BufferAttribute(jaw,1))
  geo.setAttribute('part',new T.Float32BufferAttribute(coords,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  return geo
}
const vertexShader=`
attribute vec3 part;
attribute float jaw;
uniform float phase, bite, kind;
varying vec3 xyz,n,attr,wp;
void main(){
  attr=part;
  xyz=position;
  vec3 p=position;
  float bend=sin(phase+4.8*p.x);
  p.z+=bend*(.012+.32*pow(max(.0,.29-p.x),2.));
  if(part.z==3.)p.z+=.036*sign(position.z)*sin(phase*1.2)*part.x;
  if(part.z==9.)p.y+=.059*sin(phase*.64+part.x*4.)*part.x;
  if(part.z==10.||part.z==12.)p.y+=.054*sin(phase*.78+part.x*6.)*part.x;
  float hinge=max(0.,p.x-.348)*bite;
  p.y+=hinge*(.435*jaw-.215);
  float smile=sin(3.141593*clamp((p.x-.325)/.175,0.,1.));
  if(kind<0.&&(jaw!=0.||part.z==7.))p.y-=.026*smile*(1.-.72*bite)*exp(-20.*abs(p.y+.015));
  p.x-=hinge*(.133-.092*jaw);
  if(part.z>=4.&&part.z<7.)p.y=.046+(p.y-.046)*(1.-.34*bite)+.009*bite;
  n=normalMatrix*normal;
  vec4 w=modelMatrix*vec4(p,1.);
  wp=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragmentShader=`
uniform float kind,time,flash,fade,bite;
varying vec3 xyz,n,attr,wp;
float ink(float d,float w){return 1.-smoothstep(w-.003,w+.003,abs(d));}
void main(){
  vec3 N=normalize(n);
  if(N.z<0.)N=-N;
  float x=xyz.x,y=xyz.y,u=attr.x,v=attr.y;
  vec3 black=vec3(.047,.057,.096),ivory=vec3(1.,1.,.965);
  vec3 orange=vec3(1.,.39,.033);
  vec3 base=orange;
  if(kind==0.) base=vec3(.037,.85,1.);
  if(kind==1.) base=vec3(1.,.827,.035);
  if(kind==2.) base=vec3(.084,.37,1.);
  if(kind==3.) base=vec3(1.,.86,.32);
  if(kind>=4.) base=kind==4.?vec3(.29,.57,.695):vec3(.24,.307,.48);
  if(kind==6.)base=vec3(.08,.63,.69);
  if(kind==7.)base=vec3(.28,.21,.64);
  if(kind==8.)base=vec3(.055,.31,.56);
  if(kind==9.)base=vec3(.49,.047,.23);
  if(kind==-2.)base=vec3(1.,.27,.028);
  if(kind==-3.)base=vec3(.09,.46,.89);
  if(kind==-4.)base=vec3(.052,.21,.384);
  bool crown=kind<=-4.||kind>=7.;
  vec3 accent=kind==9.?vec3(1.45,.145,.083):kind==-4.?vec3(1.48,.854,.192):vec3(.12,1.11,1.31);
  if(kind==10.){base=vec3(.18,.27,.07);accent=vec3(1.21,.93,.25);}
  if(kind==11.){base=vec3(.32,.04,.46);accent=vec3(1.33,.26,.76);}
  if(kind==12.){base=vec3(.135,.03,.23);accent=vec3(1.52,.29,.12);}
  if(kind==-5.){base=vec3(.018,.26,.39);accent=vec3(.14,1.19,1.05);}
  if(kind==-6.){base=vec3(.49,.63,.98);accent=vec3(.93,1.21,1.3);}
  if(kind==-7.){base=vec3(.01,.385,.312);accent=vec3(.76,1.24,.78);}
  if(kind==-8.){base=vec3(.76,.084,.201);accent=vec3(1.33,.68,.28);}
  if(kind==-9.){base=vec3(.255,.07,.625);accent=vec3(.68,.83,1.58);}
  if(kind==-10.){base=vec3(.043,.086,.263);accent=vec3(.16,1.21,1.45);}
  if(kind==-11.){base=vec3(.065,.25,.44);accent=vec3(1.52,.93,.31);}
  vec3 gold=vec3(1.27,.796,.291);
  vec3 col=base;
  if(attr.z<.5){
    float stripe=min(min(abs(x-.279+.85*y*y-.11*y),abs(x-.007+.081*exp(-145.*y*y)+.14*y)*.84),abs(x+.245)*1.67);
    if(kind<=-5.){
      float ridge=y+.026*sin(13.*x+kind)+.013*cos(23.*x);
      col=mix(base*.43,base*1.44,smoothstep(-.12,.12,y));
      float belly=1.-smoothstep(-.091,-.054,ridge);
      col=mix(col,vec3(.81,.947,.986),belly);
      float swirl=sin(x*25.+3.*sin(y*23.+x*6.)+kind);
      float wave=.018*swirl;
      float mask=1.-smoothstep(.164,.317,x);
      col+=accent*.51*ink(ridge-wave,.005)*mask;
      col=mix(col,accent,ink(ridge+.043,.007)*mask);
      col+=gold*.81*ink(ridge+.032,.002)*mask;
      vec2 st=vec2(x*31.,y*42.);
      st.x+=.5*mod(floor(st.y),2.);
      float star=1.-smoothstep(.008,.16,length(fract(st)-.5));
      col+=star*accent*(.66+.44*sin(14.*x+time*2.))*smoothstep(.012,.09,y)*mask;
      col+=gold*ink(y-.091+.041*sin(15.*x),.004)*smoothstep(.17,.26,x)*(1.-smoothstep(.31,.35,x));
    }else if(crown){
      float ridge=y-.035*sin(10.*x)+.027*cos(22.*x);
      col=mix(base*.45,base*1.35,smoothstep(-.1,.08,y));
      col=mix(col,kind>=9.?vec3(.92,.29,.23):vec3(.47,.88,.94),1.-smoothstep(-.086,-.05,ridge));
      float bands=sin(38.*x+abs(ridge)*29.);
      col=mix(col,accent,.88*ink(bands,.22)*smoothstep(-.034,.08,ridge)*(1.-smoothstep(.222,.31,x)));
      col=mix(col,accent,ink(ridge+.034,.006)*(.92-.91*smoothstep(.31,.42,x)));
      col+=accent*.83*ink(sin(x*72.),.4)*ink(ridge-.006,.006);
    }else if(kind==-3.||kind==6.){
      col=mix(ivory,base,smoothstep(-.055,-.005,y));
      col=mix(col,black,.74*ink(sin(33.*x-15.*y),.41)*smoothstep(-.03,.08,y));
      col=mix(col,vec3(1.,.71,.09),ink(y+.02-.019*sin(20.*x),.009));
    }else if(kind==-2.){
      col=mix(base,vec3(1.,.84,.06),smoothstep(-.08,.1,y));
      col=mix(col,vec3(.72,.074,.045),ink(sin(28.*x-y*12.),.5));
      col=mix(col,ivory,ink(y+.05*cos(7.*x),.014));
    }else if(kind<0.){
      col=mix(vec3(.981,.218,.02),vec3(1.,.595,.028),smoothstep(-.08,.19,y));
      col=mix(col,black,ink(stripe,.065));
      col=mix(col,ivory,ink(stripe,.048));
    }else if(kind==0.){
      col=mix(vec3(.08,.24,.62),vec3(.04,.91,1.),smoothstep(-.06,.10,y));
      col=mix(col,ivory,ink(y-.012-.046*sin(5.*x),.012));
      if(x<-.16)col=orange;
    }else if(kind==1.){
      col=mix(vec3(1.,.48,.006),base,smoothstep(-.18,.154,y));
      col=mix(col,ivory,.4*ink(y-.014,.005));
    }else if(kind==2.){
      col=mix(col,black,ink(y-.06-.084*sin(7.*x),.049));
      col=mix(col,black,ink(x+.1+.52*y,.036)*step(y,.064));
      if(x<-.205)col=vec3(1.,.77,.05);
    }else if(kind==3.){
      col=mix(col,ivory,smoothstep(-.1,.1,y));
      col=mix(col,black,ink(sin((x+.25*y+.5*y*y)*14.),.551));
    }else{
      col=mix(col,ivory,1.-smoothstep(-.058,-.013,y+.018*sin(x*16.)));
      for(int i=0;i<4;i++) col=mix(col,black,.71*ink(x-.215+.02*float(i)+y*.21,.003)*ink(y,.036));
    }
    // scale rows and a soft gill line
    vec2 cell=vec2(x*55.+.5*mod(floor(y*68.),2.),y*68.);
    float scales=sin(6.283*cell.x+cos(6.283*cell.y));
    col*=1.+.044*scales*(1.-smoothstep(.21,.32,x));
    float mouth=y+.054+(.456-x)*.32-7.*(.46-x)*(.46-x);
    if(kind>=4.)mouth=y+.039+.22*(.421-x)-3.1*(.45-x)*(.45-x);
    if(kind<0.){
      float seam=.015*sin(5.*(x+(kind<=-3.?.34:.311))/(kind<=-3.?.84:.811));
      col=mix(col,vec3(.43,.107,.127),ink(y-seam,.005)*smoothstep(.35,.38,x));
    }else col=mix(col,black,.93*ink(mouth,kind<4.?.004:.006)*smoothstep(kind>=4.?.285:.399,kind>=4.?.308:.422,x));
    col*=1.-.19*ink(x-.218-y*y*1.7,.004)*ink(y,.109);
  }else if(attr.z<3.5){
    float edge=attr.z<1.5?max(u,abs(v-.5)*2.):attr.z>2.5?max(u,abs(v-.5)*2.):v;
    if(kind==2.&&attr.z<1.5)col=vec3(1.,.81,.07);
    if(kind==0.&&attr.z<1.5)col=orange;
    if(crown||kind==-3.){
      col=mix(base,black,.49*edge);
      col=mix(col,kind==-3.?vec3(1.,.67,.06):accent,smoothstep(.63,.91,edge));
    }else if(kind<0.||kind==3.||kind==2.){
      col=mix(col,black,smoothstep(.65,.81,edge));
      col=mix(col,ivory,smoothstep(.928,.99,edge));
    }
    if(kind<4.)col*=.91+.105*cos((abs(attr.z-2.)<.5?u:v)*104.);
  }else if(attr.z<4.5)col=vec3(1.,.77,.3);
  else if(attr.z<5.5)col=vec3(.017,.03,.07);
  else if(attr.z<6.5)col=vec3(1.3);
  else if(attr.z<8.5){
    if(bite<.018||x<.337)discard;
    float rim=abs(v*2.-1.);
    col=mix(vec3(.55,.104,.137),vec3(.96,.28,.327),smoothstep(.35,.97,rim));
    if(attr.z>7.5)col+=vec3(.22,.17,.125)*smoothstep(.25,.9,u);
    gl_FragColor=vec4(col,1.);return;
  }else if(attr.z<9.5||attr.z>11.5){
    col=mix(base,accent,u*u+.15*sin(26.*v+u*6.));
    col=mix(col,gold,1.-smoothstep(.0,.09,min(v,1.-v)));
    col+=.11*vec3(1.)*cos(42.*v);
  }else col=mix(gold,ivory,u*u);
  float lit=dot(N,normalize(vec3(.25,.83,.6)));
  float rim=pow(1.-max(.0,N.z),3.);
  float glint=pow(max(.0,dot(N,normalize(vec3(.18,.52,1.)))),44.);
  col*=.79+.34*lit;
  col+=vec3(.09,.168,.217)*(rim+.41)+glint*.32;
  col+=vec3(.33,.52,.56)*max(0.,N.y)*pow(.5+.5*sin(x*17.+y*5.+time*1.6+sin(y*8.-time)),9.)*.48;
  col=mix(col,vec3(.93,1.,1.),flash);
  col=mix(col,vec3(.02,.49,.66),fade);
  gl_FragColor=vec4(col,1.);
}`
export function fishFactory(scene,clock){
  const shapes={}
  return k=>{
    const uniforms={kind:{value:k},time:clock,phase:{value:0},flash:{value:0},bite:{value:0},fade:{value:0}}
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide})
    const obj=new T.Mesh(shapes[k]??=model(k),mat)
    scene.add(obj)
    obj.changeKind=next=>{
      if(uniforms.kind.value===next)return
      uniforms.kind.value=next;obj.geometry=shapes[next]??=model(next)
    }
    let yaw=null
    obj.swim=(x,y,z,size,dir,tilt,phase,dt,instant=false)=>{
      const target=dir>0?-.18:Math.PI+.18
      if(yaw===null||instant)yaw=target
      yaw+=Math.atan2(Math.sin(target-yaw),Math.cos(target-yaw))*Math.min(1,dt*12)
      obj.position.set(x,y,z)
      obj.scale.setScalar(size)
      obj.rotation.set(0,yaw,tilt,'YXZ')
      uniforms.phase.value=phase
    }
    obj.u=uniforms
    return obj
  }
}
