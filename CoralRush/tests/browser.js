import {zones,VICTORY} from '../src/core.js'
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const url=(process.env.GAME_URL||pathToFileURL('index.html').href)+'#qa'
const evidence=process.env.QA_OUTPUT||'../outputs/CoralRush'
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
function listen(page){
 page.on('requestfailed',r=>errors.push([r.url(),r.failure()?.errorText]))
 page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>errors.push(e.message))
}
const snap=(p,name)=>p.screenshot({path:evidence+'/'+name+'.jpg',quality:94})
const check=async (p,state)=>{await p.waitForFunction(s=>window.snapshot().state===s,state,{timeout:3500})}
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 listen(p)
 let capture=null
 if(process.argv.includes('--record')){
   const {spawn}=await import('node:child_process')
   const {once}=await import('node:events')
   let encoder,done
   const session=await p.context().newCDPSession(p)
   let t0=-1,last=-1
   session.on('Page.screencastFrame',({data,sessionId,metadata})=>{
     session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
     if(!encoder)return
     if(t0<0)t0=metadata.timestamp
     const ms=Math.round((metadata.timestamp-t0)*30)
     if(ms<=last)return
     const jpeg=Buffer.from(data,'base64')
     for(let i=last;i<ms;i++)encoder.stdin.write(jpeg)
     last=ms
   })
   capture=async start=>{
     if(start){
       t0=-1;last=-1
       encoder=spawn(process.env.FFMPEG||'ffmpeg',['-v','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-movflags','faststart','../outputs/CoralRush/Kun-run.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
       done=once(encoder,'exit')
       await session.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:1280,maxHeight:720,everyNthFrame:2})
     }else{
       await session.send('Page.stopScreencast');encoder.stdin.end();encoder=null
       const [exit]=await done;assert.equal(exit,0)
     }
   }
 }
 const response=await p.goto(url)
 if(process.env.GAME_SHA256){
   const {createHash}=await import('node:crypto')
   assert.equal(createHash('sha256').update(await response.body()).digest('hex'),process.env.GAME_SHA256)
 }
 console.log('QA target',url, browser.version())
 await check(p,'menu');await snap(p,'desktop')
 await p.click('#start')
 await p.mouse.move(1030,350);await p.mouse.down()
 await p.waitForFunction(()=>window.snapshot().g.food>0,null,{timeout:3600})
 await p.mouse.up()
 assert.ok(await p.evaluate(()=>snapshot().g.p.boost<1))
 await p.keyboard.press('Escape')
 await check(p,'paused')
 const t=await p.evaluate(()=>snapshot().g.time)
 await p.waitForTimeout(220)
 assert.equal(await p.evaluate(()=>snapshot().g.time),t)
 await p.click('#again');await check(p,'playing')
 await p.keyboard.down('s');await p.waitForTimeout(1050);await p.keyboard.up('s')
 await snap(p,'bottom')
 await p.click('#stop');await p.click('#home')
 await p.click('#start')
 await p.keyboard.down('a')
 for(const [key,sign] of [['w',1],['s',-1]]){
   await p.keyboard.down(key);await p.waitForTimeout(320)
   const {g,view}=await p.evaluate(()=>snapshot())
   assert.ok(g.p.x<0&&g.p.vx<0&&g.p.vy*sign>0&&view.nose.x<0&&view.nose.y*sign>0)
   await snap(p,'left-'+key)
   await p.keyboard.up(key)
 }
 await p.keyboard.up('a')
 let keys=[]
 async function auto(goal){
   let mid=false,seen=new Set()
   let begin=Date.now()
   if(capture&&goal==='won')await capture(true)
   while(Date.now()-begin<240000){
     let {state,g,view}=await p.evaluate(()=>snapshot())
     if(state!=='playing'){
       console.log({goal,seed:g.seed,state,size:g.p.size,hp:g.hp,time:g.time,food:g.food,elapsedMs:Date.now()-begin})
       for(const k of keys)await p.keyboard.up(k)
       keys=[];await snap(p,state)
       if(capture&&goal==='won')await capture(false)
       if(state==='won'){assert.ok(mid&&seen.has('victory'));assert.equal(g.p.size,VICTORY);assert.ok(seen.has(10))}
       return state
     }
     if(!mid&&g.p.size>22&&view.bite>.87){mid=true;await snap(p,'mid')}
     if(g.finale||g.transition>0){
       const label=g.finale?'victory':'pull'+g.zone
       if(!seen.has(label)&&(g.finale>0&&g.finale<2.5||g.transition>0&&g.transition<.44)){
         console.log(label,g.time);await snap(p,label);seen.add(label)
       }
       await p.waitForTimeout(85);continue
     }
     if(!seen.has(g.zone)&&g.p.size>zones[g.zone].start*1.45){
       console.log('time',g.time,'stage',g.zone,'size',g.p.size,'zoom',view.zoom,'form',view.form)
       assert.equal(view.form,-1-g.zone)
       assert.ok(view.zoom>=zones[g.zone].scale)
       await snap(p,'stage'+g.zone);seen.add(g.zone)
     }
     if(g.p.size>2600&&!seen.has('giant')){await snap(p,'giant');seen.add('giant')}
     const dist=f=>Math.hypot(f.x-g.p.x,f.y-g.p.y)
     const target=g.fish.filter(f=>g.p.size>=zones[g.zone].end?f.boss:(f.size<=g.p.size)===(goal==='won')).sort((a,b)=>dist(a)-dist(b))[0]
     const x=target.x-g.p.x,y=target.y-g.p.y
     const next=goal==='won'?['Space']:[]
     if(Math.abs(x)>.44*Math.abs(y))next.push(x>0?'d':'a')
     if(Math.abs(y)>.44*Math.abs(x))next.push(y>0?'w':'s')
     for(const k of keys)if(!next.includes(k))await p.keyboard.up(k)
     for(const k of next)if(!keys.includes(k))await p.keyboard.down(k)
     keys=next;await p.waitForTimeout(91)
   }
   throw Error('play timed out')
 }
 if(!process.argv.includes('--short')){
   assert.equal(await auto('lost'),'lost')
   await p.click('#again');await check(p,'playing')
   let state=await auto('won')
   if(state==='lost'){await p.click('#again');state=await auto('won')}
   assert.equal(state,'won')
   await p.click('#again');await check(p,'playing')
   const reset=await p.evaluate(()=>snapshot())
   console.log('restart before paint',reset.g.zone,reset.g.food,reset.view.form)
   assert.equal(reset.g.zone,0)
   assert.equal(reset.g.food,0)
   await p.waitForFunction(()=>snapshot().view.form===-1&&document.querySelector('#size').textContent==='12',null,{timeout:1300})
 }
 await p.close()
 const m=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 listen(m);await m.goto(url);await check(m,'menu')
 await snap(m,'mobile')
 await m.tap('#start');await check(m,'playing')
 const session=await m.context().newCDPSession(m)
 const input=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 await input('touchStart',[{x:76,y:510,id:1}])
 await input('touchMove',[{x:172,y:510,id:1}])
 await input('touchStart',[{x:172,y:510,id:1},{x:332,y:776,id:2}])
 await m.waitForFunction(()=>snapshot().g.p.x>.55,null,{timeout:2600})
 assert.ok(await m.evaluate(()=>snapshot().g.p.dash))
 await m.waitForFunction(()=>snapshot().g.food>0,null,{timeout:3500})
 assert.ok(await m.evaluate(()=>snapshot().g.p.size>12))
 await snap(m,'touch')
 await input('touchCancel',[])
 assert.ok(await m.evaluate(()=>snapshot().stickId==null&&snapshot().dashId==null))
 for(let [width,height] of [[320,568],[360,640],[412,915],[390,620],[568,320],[844,390],[390,844]]){
   await m.setViewportSize({width,height});await m.waitForTimeout(100)
   const rects=await m.evaluate(()=>['#stop','#audio','#dash','#meter','#stats'].map(s=>document.querySelector(s).getBoundingClientRect().toJSON()))
   console.log('mobile rects',width,height,rects.map(r=>[r.x,r.y,r.width,r.height]))
   for(const r of rects)assert.ok(r.left>=0&&r.right<=width&&r.bottom<=height&&r.top>=0)
 }
 await m.tap('#stop');await check(m,'paused')
 await m.tap('#home');await check(m,'menu')
 await m.close()
 assert.deepEqual(errors,[])
 console.log('Chrome desktop and mobile emulation passed')
}finally{await browser.close()}
