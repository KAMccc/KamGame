import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const js=await build({entryPoints:['src/app.js'],bundle:true,write:false,format:'iife',target:'es2020',minify:true,legalComments:'none'})
const html=read('src/page.html').replace('/*STYLE*/',()=>read('src/style.css')).replace('/*GAME*/',()=>js.outputFiles[0].text)
writeFileSync('index.html',html+'\n<!-- Three.js\n'+read('THREE-LICENSE.txt')+'-->\n')
