import * as T from 'three'
import {random} from './core.js'

function noiseTexture(){
  const r=random(32), width=256, texels=new Uint8Array(width*width*4)
  const lerp=(a,b,f)=>a+(b-a)*(f*f*(3-2*f))
  for(let c=0;c<4;c++){
    const field=new Float32Array(width*width)
    for(let n=4;n<=256;n*=2){
      const table=Float32Array.from({length:n*n},()=>r()-.5)
      const at=(i,j)=>table[i%n+j%n*n]
      for(let i=0;i<field.length;i++){
        const x=(i%width)*n/width,y=Math.floor(i/width)*n/width,a=x|0,b=y|0
        const v=lerp(lerp(at(a,b),at(a+1,b),x-a),lerp(at(a,b+1),at(a+1,b+1),x-a),y-b)
        field[i]+=v*Math.pow(4/n,c==2?.22:.83)
      }
    }
    for(let i=0;i<field.length;i++)texels[4*i+c]=Math.min(255,Math.max(0,128+field[i]*169))
  }
  const t=new T.DataTexture(texels,width,width)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter
  t.generateMipmaps=true;t.needsUpdate=true;return t
}
const shared=`
uniform float time;
uniform sampler2D fbm;
uniform float deep;
float rays(vec2 uv){
  float x=(uv.x-.05)/(1.26-uv.y);
  float a=texture2D(fbm,vec2(x*.83,time*.023)).r;
  float b=texture2D(fbm,vec2(x*1.63,-time*.009)).g;
  float c=texture2D(fbm,vec2(x*3.1,.23+time*.012)).a;
  return pow(a*b*.85+.43*c,2.);
}
float caustic(vec2 p){
  vec2 d=texture2D(fbm,p*.091+vec2(time*.016,.0)).rg;
  vec2 uv=p*.187+d*.226;
  vec2 a=texture2D(fbm,uv+vec2(.006,.013)*time).rg;
  vec2 b=texture2D(fbm,uv.yx-vec2(.018,.006)*time).ga;
  float v=min(abs(a.x-b.x),abs(a.y-b.y));
  return .067/(.067+v*3.);
}
`
export function water(scene,clock){
  const uniforms={deep:{value:0},time:clock,fbm:{value:noiseTexture()}}
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 screen;
    void main(){screen=position.xy;gl_Position=vec4(screen,1.,1.);}`,
    fragmentShader:shared+`
    varying vec2 screen;
    void main(){
      vec2 uv=screen*vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1])+cameraPosition.xy*.027;
      float horizon=uv.y+.063;
      vec2 sun=vec2(.055,.594);
      float glow=exp(-length((uv-sun)*vec2(1.65,1.6))*2.);
      float ray=rays(uv);
      vec3 col=mix(vec3(.008,.129,.321),vec3(.0,.668,.84),smoothstep(-.56,.71,uv.y));
      col+=vec3(.004,.11,.131)*texture2D(fbm,uv*.67).g;
      col+=vec3(.025,.19,.176)*glow;
      col+=vec3(.327,.672,.58)*ray*max(.1,uv.y+.63);
      if(horizon>.008){
        vec2 q=vec2(uv.x,.48)/horizon;
        vec3 a=texture2D(fbm,q*.69+time*.025).rgb;
        vec3 b=texture2D(fbm,q*.93-a.rg*.112-time*.018).rgb;
        float s=pow(clamp(a.g*.71+b.g*.61+.19*(b.b-.5),0.,1.),3.);
        float bright=smoothstep(.069,.59,horizon);
        col+=bright*(s+.11)*vec3(.05,.29,.27);
        vec2 p=q*vec2(.69,1.32)+.116*b.rg;
        vec3 fine=texture2D(fbm,p*.92-.012*time).rgb;
        float waves=.42*fine.r+.22*fine.b+.34*b.g;
        float shine=smoothstep(.49,.69,waves);
        float highlight=pow(1.-abs(2.*fract(waves*4.)-1.),5.);
        col+=smoothstep(.22,.58,horizon)*((shine-.63)*vec3(.15,.32,.27)
              +highlight*vec3(.22,.29,.27)*(.38+shine));
        col+=bright*(.19+s)*vec3(.92,1.,.93)*pow(glow,1.1);
        col+=bright*vec3(.63,.98,.91)*pow(s,6.)*.39;
      }
      col+=vec3(1.,1.,.83)*pow(glow,2.8);
      float dusk=max(0.,1.-abs(deep-1.));
      col=mix(col,col*vec3(1.28,.63,.73)+vec3(.88,.26,.04)*glow,dusk*.89);
      float d=deep/3.;
      vec3 abyss=vec3(.009,.022,.115)+vec3(.048,.155,.44)*smoothstep(-.52,.36,uv.y);
      abyss+=vec3(.012,.49,.53)*glow+vec3(.13,.45,.57)*ray*max(.17,uv.y+.59);
      abyss+=vec3(.126,.024,.189)*texture2D(fbm,uv+time*.004).g;
      col=mix(col,abyss+.26*col*max(0.,uv.y+.37),d);
      gl_FragColor=vec4(col,1.);
    }`.replace('varying vec2 screen;', 'uniform mat4 projectionMatrix; varying vec2 screen;')
  }))
  sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky)
  const reefMat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      uniform float time,deep;
      attribute float flex;
      varying vec3 wp,c,N;
      void main(){
        wp=position;wp.y-=deep*2.08;
        wp.x+=flex*(sin(wp.x*1.38+wp.y+time*1.61)+.35*cos(time*2.+wp.z));
        N=normal;c=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:shared+`
      varying vec3 wp,c,N;
      void main(){
        vec3 n=normalize(N);
        if(dot(n,cameraPosition-wp)<0.)n=-n;
        vec2 uv=wp.xz+wp.yy*vec2(.58,1.14);
        float light=max(0.,dot(n,normalize(vec3(.39,.93,.27))));
        float glint=caustic(uv*.7);
        float grain=texture2D(fbm,uv*.54).b;
        float patchiness=texture2D(fbm,uv*.102).a;
        float rough=mix(.59,1.17,grain)*(.72+patchiness*.6);
        vec3 col=c*(vec3(.53,.618,.69)+light*vec3(.63,.61,.54))*rough;
        col+=light*glint*(.27+c*.66)*vec3(.53,1.,.89);
        col+=pow(1.-abs(dot(n,normalize(cameraPosition-wp))),3.)*vec3(.035,.083,.109);
        float depth=max(0.,-wp.z-.38);
        float mist=1.-exp(-depth*(.091+smoothstep(6.,18.,depth)*.035));
        vec3 fog=mix(vec3(.012,.227,.442),vec3(.004,.665,.824),smoothstep(-7.,6.,wp.y));
        col=mix(col,fog,mist);
        vec2 screen=(wp.xy-cameraPosition.xy)/(cameraPosition.z-wp.z)+cameraPosition.xy*.027;
        col+=rays(screen)*vec3(.23,.48,.49)*(.15+mist);
        col=mix(col,vec3(.016,.033,.12)+col*vec3(.39,.45,.78),deep*.31);
        gl_FragColor=vec4(col,1.);
      }`})
  return reefMat
}

export function plankton(scene,clock){
  const rng=random(5334),points=[],sizes=[]
  for(let i=0;i<1950;i++){
    points.push((rng()-.5)*74,rng()*16-8,rng()*15-11)
    sizes.push(rng()**3*4+1)
  }
  for(let j=0;j<14;j++)for(let i=0;i<16;i++){
    points.push((j-7)*4.83+1.8+rng()*.6,rng()*15-8,rng()*3-2)
    sizes.push(-3-rng()**2*13)
  }
  let geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('size',new T.Float32BufferAttribute(sizes,1))
  const mat=new T.ShaderMaterial({uniforms:{time:clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    attribute float size;
    varying float s;
    uniform float time;
    void main(){
      vec3 p=position;
      p.x+=sin(time*.75+p.y+p.z)*.156;
      p.y=mod(p.y+8.+time*(size<0.?.58:.066),16.)-8.;
      s=size;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      gl_PointSize=abs(size)*11./gl_Position.w;
    }`,
    fragmentShader:`
    varying float s;
    void main(){
      vec2 a=gl_PointCoord-.5;
      float d=length(a);
      float v=s>0.?pow(max(0.,1.-d*2.),2.)*.7:
       .41*exp(-abs(d-.414)*32.)+.85*exp(-length(a+vec2(.17,.28))*13.)+.14*exp(-length(a-vec2(.14,.3))*8.);
      gl_FragColor=vec4(.61,.933,1.,v);
    }`})
  scene.add(new T.Points(geo,mat))
}
