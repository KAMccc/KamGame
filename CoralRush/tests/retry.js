import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

// Fixture for mobile HUD and retries. No level selector or cheats in index.html.
const src=readFileSync('src/app.js','utf8').replace("  change('menu');frame(0)",`
  window.testStage=i=>{g=spawn(42,i);change('playing')}
  window.testDefeat=()=>{g.hp=0;g.status='lost';change('lost')}
  change('menu');frame(0)`)
const out=await build({stdin:{contents:src,resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife'})
const html=readFileSync('src/page.html','utf8').replace('/*STYLE*/',()=>readFileSync('src/style.css','utf8')).replace('/*GAME*/',()=>out.outputFiles[0].text)
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({hasTouch:true,isMobile:true,viewport:{width:360,height:760}})
 p.on('pageerror',console.error)
 await p.setContent(html)
 for(let i of [4,8,10]){
   await p.evaluate(i=>testStage(i),i);await p.waitForTimeout(320)
   await p.evaluate(()=>testDefeat())
   assert.equal(await p.textContent('#again'),'重试本境')
   await p.tap('#again');await p.waitForTimeout(180)
   const hud=await p.evaluate(()=>[document.querySelector('#region').innerText,document.querySelector('#help').innerText,document.querySelector('#size').innerText])
   console.log('retry',hud)
   assert.ok(hud[0].startsWith((i+1)+' / 11'))
   assert.ok(!hud[1].includes('36 cm'))
   await p.screenshot({path:'../outputs/CoralRush/retry'+i+'.jpg',quality:95})
 }
}finally{await b.close()}
