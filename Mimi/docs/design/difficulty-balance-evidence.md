# B 方案测算记录 · 第 4、5 关

2026-12-16 · [设计稿](difficulty-balance.md) · 0.5.0，ea067c3，Node 24.18.1。仅 D1 样例。下列数据来自固定种子下的离线重放和策略抽样，未采集真人数据。未改动运行文件。

## 1. 固定输入与压力

以[测试路线](../../tests/level-routes.cjs)为输入，使用[对局](../../assets/scripts/Session.ts)原样点击得到每步猫种、数量与鱼干奖励，再按 A 公共曲线、B 加成曲线分别计算。按原路径最后一击计算原始总伤，超出目标的部分只用于比对，游戏实际计入上限为目标值。三条样例均无伙伴触发。

| 路线 | 目标 / 限步 | 当前总伤 | A 总伤 | B 末步前 → 末步后 | B 用步 / 余步 |
| --- | --- | ---: | ---: | --- | --- |
| 4 石阵 | 90 / 17 | 94 | 89 | 84 → 97 | 7 / 10 |
| 5 追鱼 | 140 / 21 | 142 | 142 | 136 → 147 | 11 / 10 |
| 5 零鱼 | 140 / 21 | 140 | 141 | 139 → 147 | 12 / 9 |

- 第 4 关 A 在原路线末尾还差 1 点，仍有余步可继续。用 B 时奶牛 7 消、布偶 5 消、橘猫 10 消、奶牛 6 消共补 8 点。
- 第 5 关追鱼第 9 步从 71 到 123，含奶牛 10 消 22 点与一次性 30 点。零鱼倒数第二步还差 1 点。两条路线最终总伤碰巧相同，追鱼省一步。
- 第 4 关开局格 52 的猫头鹰抽到 22 只橘猫。现行 44，建议按公共 46，若带橘猫奖励则 49。第 5 关开局格 41 的兔子影响 5 只，由布偶出招。现行 10，建议公共 8，若带奖励则 9。两项属于待确认的伙伴建议。
- [关卡结算](../../assets/scripts/Levels.ts)额外核对了剩 8 点吃 15 点分段伤害归零、奖励仅末击触发。现行对局在剩 1 步、2 点、点格 71 时优先判胜。新规则在这些场景仅作离线推算。

## 2. 同频比较与实际出手机会

30 次操作中五档次数分别为 4、8、10、3、5。逐步保持 n 不变，假设每一步分别由指定猫完成，剔除鱼干和伤害溢出限制。偏差 = 该猫每步平均伤害 ÷ 四猫均值 − 1。强势机会按每步点击前该猫至少有一个能吃加成的合法连通组统计，同一步可同时出现多只猫的机会。

| 猫 | 同频总伤 / 30 步均值 | 偏差 | 可出手局面 | 其中有强势组 | 路线实际出手 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 橘猫 | 363 / 12.100 | +2.33% | 30 | 5 | 9 |
| 暹罗 | 344 / 11.467 | −3.03% | 30 | 15 | 9 |
| 奶牛 | 362 / 12.067 | +2.04% | 30 | 3 | 6 |
| 布偶 | 350 / 11.667 | −1.34% | 30 | 18 | 6 |

换猫 28 次 × 288 ms = 8064 ms 额外时长。首招以初始奶牛猫为准。当前按步数判负，时长只作体验参考，按[招式表](../../assets/scripts/Catalog.ts)保留原节奏。

**两次参数取舍**

- 将 8+ 奖励给布偶、4–5 给橘猫时，同一组 30 个决策里两者的强势机会分别为 0 和 7。互换后布偶有 18 次，橘猫 5 次。这是两关样例，后续观察其他固定盘面能否支持这一分配。
- 早期草案为暹罗 2–3 消 +1、橘猫 4–5 消 +2、奶牛 6–7 消 +2、布偶 8–9 消 +2 和 10+ 消 +3。用最终 B 第 5 关随机组选出的相同 5376 步数量复算，暹罗偏高 7.83%。去掉 2 消加成后为 +0.60%，同时收窄 4–5 消的奖励并交换橘猫与布偶区间。此处比较的是整组参数变化。

## 3. 策略压力测试

只看普通连通组，不点兔子或猫头鹰。每关固定开局与补猫随机序列，另用独立种子选择点击，三套伤害公式共享相同决策序列直至各自结束。全组选取与前三组选取各 256 条，始终点最大组按原扫描顺序破同分，仅一条。按组均匀抽取，和随机点格的概率不同。两关共 1026 条策略输入，每条测三套公式，共 3078 次离线模拟。无主动规划、无跨局学习。

| 关卡 / 策略 | 当前 | A | B | 读数 |
| --- | ---: | ---: | ---: | --- |
| 4 全组随机 | 51 | 51 | 73 | 256 条中成功条数 |
| 4 最大三组中随机 | 210 | 222 | 246 | 同上 |
| 5 全组随机 | 0 | 0 | 1 | 同上 |
| 5 最大三组中随机 | 73 | 86 | 110 | 同上 |
| 4 总点最大 | 13 步 | 12 步 | 10 步 | 单路线成功用步 |
| 5 总点最大 | 21 步 | 20 步 | 18 步 | 单路线成功用步 |

固定解余步没变，但偏好大组的策略明显更容易过关。第 4 关 B 的前三组策略有 246 条成功，第 5 关降至 110 条。不能把此结果当成真实首通率，也不能直接断言应加血。建议 D1 后结合其他伤害关，先检查石阵到混合关的落差与追鱼收益。

每组汇总 B 的全部实际出招（含失败局），用同一 n 序列替换猫种。按步加权，表中列相对四猫均值的偏差。每组各自检查，防止平均后掩盖偏科。

| 样本 | 步数 | 橘猫 | 暹罗 | 奶牛 | 布偶 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4 全组随机 | 4247 | −1.64% | +0.61% | +0.30% | +0.73% |
| 4 前三随机 | 3487 | −3.23% | +0.87% | +0.24% | +2.11% |
| 4 总点最大 | 10 | −0.29% | −1.45% | −1.45% | +3.19% |
| 5 全组随机 | 5376 | −1.64% | +0.60% | −0.19% | +1.23% |
| 5 前三随机 | 5124 | −2.45% | +0.61% | −0.54% | +2.38% |
| 5 总点最大 | 18 | −2.68% | −1.25% | +1.61% | +2.33% |

**易误读的地方**。第 4、5 关前三随机时，橘猫出现 8+ 机会分别为 155/3487、372/5124 步，奶牛出现 6–7 机会为 731/3487、254/5124 步。均值接近并不保证每只猫的高光频率相同。后续应按各关记录机会，尤其检查奶牛和橘猫，避免仅因一次大招伤害高便认定体验平衡。

## 4. 复现

在 Mimi 根目录用 PowerShell 将下方 JS 作为 UTF-8 输入传给 `node -`。复用[现有关卡测试](../../tests/levels.cjs)的内存打包方式，esbuild 关闭写入。可直接执行以下命令，先阅读下方代码。

```powershell
$OutputEncoding = [Text.Encoding]::UTF8
$source = Get-Content -Raw -Encoding UTF8 docs/design/difficulty-balance-evidence.md
[regex]::Match($source, '(?s)```js\r?\n(.*?)\r?\n```').Groups[1].Value | node -
```

输出的每步字段顺序是格号、猫、数量、原值、A、B、鱼奖励、三种累计。偏差数组顺序均为橘、暹罗、奶牛、布偶。脚本中 B 用于手点同色组，伙伴单独用 A。每猫逐一检查 2–81 消严格递增、分段守恒和跨猫两只差距。跨猫只差一只时特长允许追平或反超，见设计稿。

```js
const ok = require("node:assert/strict"), routes = require("./tests/level-routes.cjs");
const m = {exports:{}};
new Function("module","exports",require("esbuild").buildSync({
  stdin:{contents:["Board","Catalog","Grid","Levels","Session"].map(n=>'export * from "./assets/scripts/'+n+'"').join(";"),resolveDir:process.cwd()},
  bundle:true, platform:"node", format:"cjs", write:false
}).outputFiles[0].text)(m,m.exports);
const {LevelRun,levels,options,createSession,which,damage,marks,durations,artNames,names,cx,cy,piece}=m.exports;
function start(l){
  const run=new LevelRun(); run.index=l-1;
  const game=createSession({garden:true,levels:run}); game.init();
  const v=game.state,s=v.s;
  return {s,v,run,play(i){
    game.clickAt(cx(i),cy(i)); const a=v.attack; ok(a);
    const n=a.g.length,c=a.cat;
    ok.equal(a.d,damage(n)); ok.equal(a.hits.reduce((z,x)=>z+x.d,0),a.d);
    game.tick(3100);
    return {i,n,c,delay:a.delay,bonus:run.bonus,hp:s.hp,old:a.d};
  }};
}
const cases=[[4,routes[3]],[5,routes[4]],[5,routes.l5NoFish]];
const samples=cases.map(([l,path])=>{
  const g=start(l), rows=path.map(i=>{
    ok(!piece(g.s.b[i]));const opts=options(g.s).map(x=>[x.i,g.s.b[x.i],x.g.length]);
    return {...g.play(i),opts};
  });
  ok(g.v.won);ok(rows.every(r=>r.opts.some(x=>x[0]===r.i||x[1]===r.c&&x[2]===r.n)));return rows;
});
const A=n=>n>=10?2*n+2:[0,1,2,3,6,8,11,13,16,18][n];
const B=(n,c)=>A(n)+(n>=3 && c===[1,3,2,0,0][which(n)]?[1,1,2,2,3][which(n)]:0);
const cats=[0,1,2,3],sum=a=>a.reduce((x,y)=>x+y,0);
function split(n,c){
 const h=marks[c][which(n)].length,d=B(n,c);
 return Array.from({length:h},(_,i)=>Math.floor(d*(i+1)/h)-Math.floor(d*i/h));
}
for(const c of cats)for(let n=2;n<=81;n++){
 if(n<=79)ok(Math.max(...cats.map(j=>B(n,j)))<Math.min(...cats.map(j=>B(n+2,j)))); ok(B(n,c)>B(n-1,c)); ok.equal(sum(split(n,c)),B(n,c));
 if(c===0 && n<=12) console.log(n,"max vs next min",Math.max(...cats.map(c=>B(n,c))),Math.min(...cats.map(c=>B(n+1,c))));
}
console.log("320 monotone + split checks OK");
const ns=samples.flat().map(r=>r.n);
function report(ns,fn){
 const vals=cats.map(c=>sum(ns.map(n=>fn(n,c)))/ns.length);
 return vals.map(x=>[+x.toFixed(3),+(100*(4*x/sum(vals)-1)).toFixed(2)]);
}
for(const [k,rs] of samples.entries()){
 const totals=[0,0,0]; console.log(rs.map(r=>{
  [r.old,A(r.n),B(r.n,r.c)].forEach((v,i)=>totals[i]+=v+r.bonus);
  return [r.i,names[r.c],r.n,r.old,A(r.n),B(r.n,r.c),r.bonus,...totals].join("/");
 }).join(" "));
 ok.equal(totals[2],[97,147,147][k]);ok(totals[2]-B(rs.at(-1).n,rs.at(-1).c)<levels[cases[k][0]-1].damage);
}
console.log("fixed",report(ns,B),"switch ms",sum(samples.flat().map(r=>r.delay)));
console.log("occurrences",cats.map(c=>[samples.flat().filter(r=>r.c===c).length,samples.flat().filter(r=>r.opts.some(x=>x[1]===c)).length,samples.flat().filter(r=>r.opts.some(x=>x[1]===c&&B(x[2],c)>A(x[2]))).length]));
for(const [l,taps] of [[5,[2]],[5,[66]],[4,[19,0]],[5,[45,12]],[5,[66,45]],[5,[2,45]],[4,[52]],[5,[41]]]){
 const g=start(l);
 console.log(l,taps,taps.map(i=>{const partner=!!piece(g.s.b[i]),r=g.play(i);return [names[r.c],r.n,r.old,partner?A(r.n):B(r.n,r.c)]}));
}
for(const c of cats)console.log(names[c],[3,5,7,9,12].map((n,k)=>[artNames[c][k],B(n,c),split(n,c).join("+"),durations[c][k]]));
const run=new LevelRun(),s={hp:8};run.index=4;
split(7,2).forEach((d,i)=>s.hp=run.remaining(s,d,i===2));
ok.equal(s.hp,0);run.bonus=30;s.hp=40;
ok.equal(run.remaining(s,5,false),35);ok.equal(run.remaining(s,5,true),5);
const last=start(4); last.s.hp=2;last.s.moves=1;last.play(71);ok(last.v.won);
console.log("overflow, bonus and final move OK");
function sim(l,limit,mode,seed,fn) {
 const run=new LevelRun(),s={}; run.index=l-1;run.reset(s);
 let tot=0,counts=[0,0,0,0],dist=[],bonus=0, opp=[0,0,0,0],path=[],combo;
 for(let t=0;t<limit;t++){
   const arr=options(s);
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const width=mode==='all'?arr.length:mode==='max'?1:Math.min(3,arr.length);
   for(const c of cats)if(arr.some(o=>s.b[o.i]===c && B(o.g.length,c)>A(o.g.length)))opp[c]++;
   const big=arr.find(o=>s.b[o.i]===0 && o.g.length>=10);
   if(big&&!combo)combo=path.concat(big.i);
   const pick=arr[Math.floor(seed/4294967296*width)],plan=run.resolve(s,pick.i);
   const c=s.b[plan.i],n=plan.cells.length;
   path.push(pick.i);counts[c]++;dist.push(n);
   run.drop(s,plan.cells);bonus+=run.bonus;
   tot+=fn(n,c)+run.bonus;
   if(tot>=s.max)break;
   run.ensurePlayable(s);
 }
 return {win:tot>=s.max,steps:dist.length,dist,counts,tot,bonus,opp,combo};
}
const alt=(n,c)=>B(n,[3,1,2,0][c]);
console.log("swap opportunity",cats.map(c=>samples.flat().filter(r=>r.opts.some(x=>x[1]===c&&alt(x[2],c)>A(x[2]))).length));
const early=(n,c)=>A(n)+(n>=2&&c===[1,0,2,3,3][which(n)]?[1,2,2,2,3][which(n)]:0);
for(const l of [4,5])for(const mode of ['all','top3','max']){
 const N=mode==='max'?1:256;
 for(const fn of [damage,A,B]){
   const data=Array.from({length:N},(_,i)=>sim(l,levels[l-1].moves,mode,Math.imul(i+1,2654435761),fn));
   const ns=data.flatMap(d=>d.dist),wins=data.filter(d=>d.win);
   console.log(l,mode,fn.name,wins.length,N===1?data[0].steps:"");
   if(fn===B)console.log(cats.map(c=>sum(data.map(d=>d.opp[c]))),data.filter(d=>d.combo).length,data.filter(d=>d.combo).sort((x,y)=>x.combo.length-y.combo.length)[0]?.combo,ns.length,JSON.stringify(report(ns,B)),JSON.stringify(report(ns,early)));
 }
}
```
