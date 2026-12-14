import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
const b=await chromium.launch({channel:'chrome'})
try{
 const page=await b.newPage({viewport:{width:1366,height:768}})
 page.on('console',m=>console.log(m.text().slice(-1300)))
 page.on('pageerror',console.error)
 await page.goto(pathToFileURL('index.html').href)
 await page.waitForTimeout(900)
 await page.screenshot({path:'../outputs/CoralRush/menu.jpg',quality:93})
 if(process.argv[2]){
 await page.click('#start')
 await page.waitForTimeout(520)
 await page.screenshot({path:'../outputs/CoralRush/game.jpg',quality:93})
 }
}finally{await b.close()}
