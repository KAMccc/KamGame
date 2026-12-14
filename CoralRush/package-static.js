// The server expects the manifest outside public/ and matching release identities.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'

const game='coral-rush'
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
if(execFileSync('git',['status','--porcelain','--','.'],{encoding:'utf8'}).trim())
  throw Error('Commit the game sources before packaging.')
await import('./build.js')
const createdAt=new Date().toISOString()
const release=createdAt.slice(0,19).replace(/[-:]/g,'')+'Z-'+sourceRevision.slice(0,12)
const out=resolve('../outputs/CoralRush/releases',release)
mkdirSync(resolve(out,'..'),{recursive:true})
mkdirSync(out)
const bundle=join(out,'bundle'),root=join(bundle,'public')
mkdirSync(root,{recursive:true})
const write=(file,obj)=>writeFileSync(file,JSON.stringify(obj,null,2)+'\n',{flag:'wx'})
const meta={game,release,sourceRevision,createdAt,title:'大鱼吃小鱼 · Coral Rush'}
copyFileSync('index.html',join(root,'index.html'))
write(join(root,'release.json'),meta)
const files=['public/index.html','public/release.json'].map(path=>{
  const f=join(bundle,path)
  return {path,bytes:readFileSync(f).length,sha256:digest(f)}
})
write(join(bundle,'manifest.json'),{format:1,...meta,files})
const archive=join(out,game+'-'+release+'.tar.gz')
execFileSync('tar',['-czf',archive,'-C',bundle,'manifest.json',...files.map(f=>f.path)])
const packaged={...meta,archive,packageSha256:digest(archive),files}
write(join(out,'package.json'),packaged)
console.log(JSON.stringify(packaged,null,2))
