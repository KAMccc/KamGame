import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,step,GOAL,STEP,X,Y,zones,PULL,VICTORY} from '../src/core.js'
import {play} from './strategy.js'
test('reproducible actions, locations and size',()=>{
 const a=spawn(314),b=spawn(314)
 for(let i=0;i<360;i++){ step(a,1,.1,i%3===0);step(b,1,.1,i%3===0) }
 assert.equal(JSON.stringify(a),JSON.stringify(b))
})
test('normal pursuit, defeat, new round',()=>{
 const win=play(1),loss=play(1,'danger')
 assert.equal(win.result,'won')
 assert.equal(win.size,VICTORY)
 assert.equal(loss.result,'lost')
 assert.equal(loss.hp,0)
 const g=spawn()
 assert.deepEqual([g.p.size,g.hp,g.food,g.status],[12,3,0,'playing'])
})
test('dash depletes, recovers and respects aquarium bounds',()=>{
 const g=spawn();g.fish=[]
 for(let i=0;i<125;i++)step(g,1,1,true)
 assert.ok(g.p.exhausted&&!g.p.dash)
 for(let i=0;i<320;i++)step(g,1,1,false)
 assert.deepEqual([g.p.boost,g.p.exhausted,g.p.x,g.p.y],[1,false,X,Y])
})
test('hit immunity, role reversal and one reward per catch',()=>{
 const g=spawn(),f=g.fish.find(f=>f.size===16)
 g.fish=[f];g.p.safe=0
 Object.assign(f,{x:0,y:0})
 step(g);step(g)
 assert.equal(g.hp,2);assert.equal(g.food,0)
 g.p.size=16
 step(g);step(g)
 assert.equal(g.food,1);assert.ok(g.p.size>16)
})
test('milestones heal and evolution preserves length and protects the player',()=>{
 const g=spawn(),f=g.fish[0];g.fish=[f];g.hp=2
 for(const cm of [22.06,35.98]){
   g.p.size=cm;Object.assign(f,{x:0,y:0});step(g)
   assert.equal(g.hp,3)
 }
 assert.equal(g.zone,1);assert.equal(g.p.size,36);assert.equal(g.food,2)
 assert.equal(g.transition,PULL);assert.equal(g.events.at(-1).type,'evolve')
 step(g,1,1);assert.equal(g.time,3*STEP);assert.equal(g.p.x,0);assert.equal(g.events.length,0)
})
test('boss remains dangerous until equal size, only a real boss catch wins',()=>{
 const g=spawn()
 for(const zone of zones.slice(0,-1)){
   g.p.size=zone.end-.05
   Object.assign(g.fish[0],{x:g.p.x,y:g.p.y})
   const index=g.zone
   step(g)
   if(zone.boss){
     assert.equal(g.zone,index)
     assert.equal(g.events.at(-1).type,'hunt')
     const foe=g.fish.find(f=>f.boss)
     Object.assign(foe,{x:g.p.x,y:g.p.y});step(g)
   }
   assert.equal(g.zone,index+1)
   assert.equal(g.hp,3)
   assert.equal(g.p.size,zones[index+1].start)
   while(g.transition>0)step(g)
 }
 assert.equal(g.zone,10)
 const boss=g.fish.find(f=>f.boss)
 g.fish=[g.fish[0],boss];g.fish[0].x=-12*zones.at(-1).scale
 g.hp=3;g.p.safe=0;g.p.size=GOAL-1
 Object.assign(boss,{x:0,y:0});step(g)
 assert.equal(g.hp,2);assert.equal(g.status,'playing')
 boss.x=12*zones.at(-1).scale
 Object.assign(g.fish[0],{x:0,y:0});step(g)
 assert.equal(g.p.size,GOAL);assert.equal(g.status,'playing')
 assert.equal(g.events.at(-1).type,'hunt')
 Object.assign(boss,{x:0,y:0});step(g)
 assert.equal(g.fish.some(f=>f.boss),false)
 assert.ok(g.finale>0);assert.equal(g.p.size,VICTORY)
 for(let i=0;i<200;i++)step(g,1,1)
 assert.equal(g.status,'won')
 const end=JSON.stringify(g);step(g,-1,0);assert.equal(JSON.stringify(g),end)
})
test('eleven different forms, valid sizes, and safe retries in each realm',()=>{
 assert.ok(zones.length>=11)
 assert.equal(new Set(zones.map(z=>z.form)).size,zones.length)
 for(const [i,z] of zones.entries()){
   const g=spawn(1,i)
   assert.equal(g.p.size,z.start)
   assert.ok(g.fish.every(f=>Number.isFinite(f.size)&&Number.isInteger(f.k)))
   assert.equal(g.fish.filter(f=>f.boss).length,z.boss?1:0)
   assert.equal(g.food,0);assert.equal(g.hp,3)
   for(let j=0;j<55;j++)step(g,-1,-1)
   assert.ok(g.p.dir===-1&&g.p.x<0&&g.p.y<0)
 }
})
