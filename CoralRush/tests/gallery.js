// Isolated visual fixtures: never linked into the playable file.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {spawn,zones} from './src/core.js'
  import {createView} from './src/view.js'
  const v=createView(document.querySelector('canvas'))
  window.preview=(zone,open,dir=1,turn=0)=>{
    const g=spawn(71,zone),z=zones[zone]
    g.p.size=z.start+(z.end-z.start)*.66
    g.p.dir=dir
    g.p.x=z.scale*2.5
    if(zone===0)g.fish=[]
    v.draw(g,.03,false,true)
    if(open)v.chomp({x:-900000,y:0,k:1,size:.1,dir:-1})
    for(let i=0;i<8;i++){
      if(i===8-turn)g.p.dir=-dir
      v.draw(g,.017,false,false)
    }
  }
`},bundle:true,write:false,format:'iife'})
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 p.on('console',m=>console.log(m.text().slice(-1800)))
 p.on('pageerror',console.error)
 await p.setContent('<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>')
 await p.addScriptTag({content:bundle.outputFiles[0].text})
 for(let j=0;j<=10;j++){
   await p.evaluate(j=>preview(j,true),j)
   await p.screenshot({path:'../outputs/CoralRush/realm-'+j+'.jpg',quality:95})
 }
 await p.setViewportSize({width:2600,height:1700});await p.waitForTimeout(140)
 for(const [j,dir,turn] of [[0,1,0],[3,-1,0],[10,1,0],[10,-1,3],[6,1,3],[0,1,3]]){
   await p.evaluate(args=>preview(...args),[j,true,dir,turn])
   await p.screenshot({path:'../outputs/CoralRush/jaw-'+j+'-'+turn+'.jpg',quality:97,clip:{x:930,y:590,width:820,height:520}})
 }
}finally{await b.close()}
