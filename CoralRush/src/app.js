import {createView} from './view.js'
import {spawn,step,STEP,length,clamp,zones,PULL,VICTORY} from './core.js'
const unit=n=>n>=100000?'km':n>=100?'m':'cm'
const value=n=>Number((n>=100000?n/100000:n>=100?n/100:n).toFixed(n>=100&&n<10000||n>=100000?2:1))
const measure=n=>value(n)+' '+unit(n)
const $=s=>document.querySelector(s)
try{main()}catch(err){
  $('#loading').textContent='无法启动 3D 画面，请用开启硬件加速的新版 Chrome 或 Edge 打开。'
  console.error(err)
}

function main(){
  const view=createView($('#sea')),touch=matchMedia('(pointer:coarse)').matches
  const keys=new Set(),fx=$('#effects'),marks=new Map()
  const menu=$('#menu'),hud=$('#hud'),modal=$('#modal'),dash=$('#dash')
  const stick=$('#joystick'),pad=$('#joystick i')
  let g=spawn(),state='menu',sound=true,audio,acc=0,last=0,pointer=null,held=false,stickId=null,dashId=null
  let prevBonus=null
  let ox=0,oy=0,dx=0,dy=0,refresh=true
  const tips=touch?'拖动屏幕游动　·　按住闪电冲刺':'移动鼠标游动　·　按住左键冲刺'
  $('#tips').textContent=tips

  if(!document.fullscreenEnabled)$('#full').style.display='none'
  $('#full').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}
  }
  function ping(a,b,secs=.16,level=.06,delay=0){
    if(!sound || !window.AudioContext)return
    try{
      audio??=new AudioContext()
      if(audio.state==='suspended')audio.resume()
      const osc=audio.createOscillator(),amp=audio.createGain(),t=audio.currentTime+delay
      osc.connect(amp);amp.connect(audio.destination)
      osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+secs)
      amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(level,t+.017)
      amp.gain.exponentialRampToValueAtTime(.0001,t+secs)
      osc.start(t);osc.stop(t+secs)
    }catch{}
  }
  $('#audio').onclick=()=>{
    sound=!sound
    $('#audio use').setAttribute('href',sound?'#sound':'#mute')
    if(sound)ping(620,890)
    else audio?.suspend()
  }
  function resetInput(){
    keys.clear();pointer=null;held=false;stickId=dashId=null;dx=dy=0;stick.hidden=true
  }
  function change(next){
    state=next
    acc=0;last=0;refresh=true;resetInput()
    menu.hidden=next!=='menu'
    hud.hidden=next==='menu'
    modal.hidden=next==='menu'||next==='playing'
    $('#stop').hidden=next!=='playing'
    $('#full').hidden=next==='playing'
    dash.hidden=next!=='playing'||!touch
    if(next==='menu'||next==='playing'){
      fx.replaceChildren();marks.clear()
      return
    }
    const pause=next==='paused'
    $('h2').textContent=pause?'已暂停':next==='won'?'太虚神鲲 · 吞天证道':'被大鱼追上了'
    $('#result').textContent=measure(g.p.size)+'　·　已吞食 '+g.food+' 条鱼'
    $('#again').textContent=pause?'继续游戏':next==='lost'&&g.zone?'重试本境':'再玩一次'
    if(!pause)for(let i=0;i<4;i++){
      let a=(next==='lost'?[420,330,244,155]:[440,554,659,880])[i]
      ping(a,a*.985,.35,.07,.12*i)
    }
  }
  function start(){
    const level=state==='lost'?g.zone:0
    g=spawn(Math.floor(Math.random()*4294967295),level)
    const z=zones[level]
    $('#help').textContent=z.boss?'长到 '+measure(z.end)+'，吞噬'+z.boss:'吃小鱼，躲开红色 !　·　'+measure(z.end)+' 进化'
    change('playing')
    ping(340,820,.29)
  }
  $('#start').onclick=start
  $('#home').onclick=()=>{g=spawn();change('menu')}
  $('#again').onclick=()=>state==='paused'?change('playing'):start()
  const pause=()=>{if(state==='playing')change('paused')}
  $('#stop').onclick=pause
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('keydown',e=>{
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='KeyP'){
      if(state==='paused')change('playing')
      else pause()
    }else if(state==='playing'){
      if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
      keys.add(e.code);pointer=null
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('pointerdown',e=>{
    if(state!=='playing')return
    if(e.target.closest('#dash')){dashId=e.pointerId;return}
    if(e.target.closest('button'))return
    if(e.pointerType==='mouse'){
      if(e.button===0){held=true;pointer=[e.clientX,e.clientY]}
    }else if(stickId===null){
      stickId=e.pointerId;ox=e.clientX;oy=e.clientY
      stick.hidden=false;stick.style.left=(ox-48)+'px';stick.style.top=(oy-48)+'px'
      pad.style.transform=''
    }
  })
  window.addEventListener('pointermove',e=>{
    if(state!=='playing')return
    if(e.pointerType==='mouse'&&!e.target.closest('button'))pointer=[e.clientX,e.clientY]
    if(e.pointerId===stickId){
      const mx=e.clientX-ox,my=e.clientY-oy,n=Math.max(35,Math.hypot(mx,my))
      dx=mx/n;dy=-my/n
      pad.style.transform='translate('+dx*33+'px,'+(-dy*33)+'px)'
    }
  })
  function release(e){
    if(e.pointerId===dashId)dashId=null
    if(e.pointerId===stickId){stick.hidden=true;stickId=null;dx=dy=0}
    if(e.pointerType==='mouse')held=false
  }
  for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,release)
  function action(){
    const down=(a,b)=>Number(keys.has(a)||keys.has(b))
    let x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')
    let y=down('KeyW','ArrowUp')-down('KeyS','ArrowDown')
    if(!x&&!y){
      if(stickId!==null){x=dx;y=dy}
      else if(pointer){
        const [px,py,u]=view.project(g.p.x,g.p.y,.26)
        const radius=u*zones[g.zone].scale
        x=(pointer[0]-px)/radius;y=(py-pointer[1])/radius
        if(Math.hypot(x,y)<.15)x=y=0
      }
    }
    step(g,x,y,held||keys.has('Space')||dashId!==null)
    for(let e of g.events)feedback(e)
    if(g.status!=='playing')change(g.status)
  }
  function element(className,text=''){
    const el=document.createElement('span')
    el.className=className;el.textContent=text;fx.append(el);return el
  }
  function place(el,x,y){
    el.style.left=x+'px';el.style.top=y+'px'
  }
  function feedback(e){
    if(e.type==='evolve'||e.type==='hunt'){
      for(let [i,hz] of [392,494,587,784].entries())ping(hz,hz*1.01,.47,.085,i*.113)
      return
    }
    const [x,y,unit]=view.project(e.x,e.y)
    if(e.type==='eat'){
      view.chomp(e)
      ping(332+g.p.size*4/zones[g.zone].scale,940+g.p.size*6/zones[g.zone].scale,.165,.085)
      const pop=element('pop',e.boss?'突破成功':e.heal?'回复一颗 ♥':'+'+measure(e.gain))
      if(prevBonus&&prevBonus.isConnected&&!prevBonus.textContent.includes('♥'))prevBonus.remove()
      prevBonus=pop
      const [cx,cy]=view.project(g.p.x,g.p.y,.26),offset=length(g.p.size)*unit*.49+18
      place(pop,clamp(cx,80,innerWidth-80),cy-offset<50?cy+offset:cy-offset)
      pop.onanimationend=()=>pop.remove()
      for(let i=0;i<11;i++){
        const dot=element('spark'),a=i*Math.PI*2/11,l=24+Math.random()*55
        place(dot,x,y)
        dot.animate([{transform:'scale(1.4)'},{transform:'translate('+l*Math.cos(a)+'px,'+l*Math.sin(a)+'px) scale(.1)',opacity:0}],{duration:440,easing:'ease-out'}).onfinish=()=>dot.remove()
      }
    }else{
      ping(240,49,.43,.2)
      $('#shade').animate([{boxShadow:'inset 0 0 95px 24px #ff2446bd'},{boxShadow:'none'}],470)
    }
  }
  function status(){
    const z=zones[g.zone],n=g.p.size,hunt=n>=z.end
    $('#size').textContent=value(n)
    $('#units').textContent=unit(n)
    $('#target').textContent=g.finale||g.status==='won'?'完成':hunt?'吞噬霸主':measure(z.end)
    $('#region').textContent=(g.zone+1)+' / '+zones.length+'　'+z.name+' · '+z.form
    const banner=$('#evolve')
    banner.hidden=!g.transition&&!g.finale
    banner.textContent=g.finale?'吞天证道 · '+measure(VICTORY):'进化 · '+z.form
    banner.dataset.realm=g.finale?'太虚天宫':z.name
    banner.style.opacity=g.finale?1:Math.min(1,g.transition*3,(PULL-g.transition)*5)
    const boss=g.fish.find(f=>f.boss),label=$('#boss')
    label.hidden=!boss||g.transition>0
    if(!label.hidden){
      const [x,y,u]=view.project(boss.x,boss.y)
      label.textContent=(x<84?'◀ ':'')+(hunt?'吞噬霸主':z.boss+' · '+measure(z.end))+(x>innerWidth-84?' ▶':'')
      label.classList.toggle('ready',hunt)
      place(label,clamp(x,88,innerWidth-88),clamp(y-length(boss.size)*u*.25,innerWidth<660?98:126,innerHeight-38))
    }
    $('#life').textContent='♥'.repeat(g.hp)+'♡'.repeat(3-g.hp)
    $('#gain').style.width=Math.min(1,(n-z.start)/(z.end-z.start))*100+'%'
    $('#boost').style.width=g.p.boost*100+'%'
    $('#meter').style.color=g.p.exhausted?'#ff8175':'#fff498'
    $('#help').style.opacity=g.time<5?1:0
    for(let f of g.fish){
      const [x,y,u]=view.project(f.x,f.y,-.18-.081*(f.id%4))
      const d=Math.hypot(f.x-g.p.x,f.y-g.p.y)
      let mark=marks.get(f.id)
      if(g.transition||f.boss||f.size<=g.p.size||d>10*z.scale||x<0||x>innerWidth||y<0||y>innerHeight){
        if(mark)mark.hidden=true
        continue
      }
      if(!mark){mark=element('danger','!');marks.set(f.id,mark)}
      mark.hidden=false
      place(mark,x,Math.max(13,y-u*length(f.size)*(f.k>=4?.21:.29)-10))
    }
  }
  function frame(now){
    let dt=last?Math.min(.1,(now-last)/1000):0
    last=now
    if(state==='playing'){
      acc+=dt
      while(acc>=STEP&&state==='playing'){acc-=STEP;action()}
    }
    if(state==='playing'||state==='menu'||refresh){
      view.draw(g,dt,state==='menu',refresh)
      if(state!=='menu')status()
      refresh=false
    }
    requestAnimationFrame(frame)
  }
  window.addEventListener('resize',()=>{refresh=true;resetInput()})
  if(location.hash==='#qa')window.snapshot=()=>structuredClone({state,g:{...g,rng:null},view:view.observe(),stickId,dashId})
  change('menu');frame(0)

  $('#loading').hidden=true
}
