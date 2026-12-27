// 第 16 段「證人」：提示清楚、第二段失敗從第二段接著、被抓不罰錢
import {make,step} from './base.mjs';let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};
const g=make(undefined,12),E=[];const e=g.onEvent;g.onEvent=(t,d)=>{E.push([t,d]);e?.(t,d)};const S=g.story;S.s.i=S.steps.findIndex(m=>m.id==='n8');S.s.called=true;S.unlock();g.gigs.foot={own:null};g.data.money=5000;const p=g.pl;Object.assign(p,{x:240,z:-30,yaw:0,vx:0,vz:0});step(g,30);if(!g.cur)g.accept('n8');step(g,5);
const see=v=>{g.met=99;g.lost=v?0:3;g.health=1};const obj=()=>g.state.objective;
for(let i=0;i<120;i++){g.bust=0;see(true);step(g)}ok('寫明慢慢開別停下',/慢慢開，別停下/.test(obj()),obj());
g.sight=()=>false;for(let i=0;i<120;i++){g.bust=0;see(false);step(g)}ok('跟丟寫計時暫停',/計時暫停/.test(obj()),obj());
for(let i=0;i<4;i++){g.bust=1;see(true);step(g)}ok('快被抓的提示與秒數',/倒車/.test(obj())&&/[45] 秒/.test(obj()),obj());g.bust=0;
const catchMe=()=>{const m=g.data.money;E.length=0;delete g.sight;for(let i=0;i<60*20&&g.cur;i++){g.bust=99;g.met=99;g.lost=0;step(g)}const b=E.find(q=>q[0]==='busted')?.[1];return{b,pay:g.data.money-m,cur:!!g.cur}};
let q=catchMe();ok('第一段被抓：失敗但不罰錢',!q.cur&&q.b?.free&&q.b.fine===0&&q.pay===0&&q.b.secs===6,q);
const back=()=>{for(let i=0;i<60*25&&!g.cur;i++){g.bust=0;step(g)}if(!g.cur)g.accept('n8');step(g,2)};
back();ok('第一段失敗從頭',g.cur?.n===0,g.cur?.n);g.cur.k=60;see(true);step(g,3);ok('進到第二段',g.beats.step?.on==='lose',g.cur?.n);
q=catchMe();ok('第二段被抓也不罰錢',!q.cur&&q.pay===0&&q.b.secs===3,q);back();const L=[];ok('從第二段接著，警察還在追',g.cur?.n===1&&g.heatP>=g.cur.m.heat,[g.cur?.n,g.heatP]);
for(let i=0;i<240&&g.cur;i++){if(S.line)L.push(S.line.text);g.bust=0;step(g)}ok('接著做的台詞',L.some(x=>/不用再引開/.test(x)),[...new Set(L)]);ok('不會馬上算甩掉',!!g.cur,g.cur?.n);
g.standDown(true);step(g,5);ok('甩掉就完成',!g.cur,g.cur?.n);g.setHeat(2);const m=g.data.money;g.bust=0;for(let i=0;i<600&&g.heatP>=1;i++){g.bust=99;step(g)}ok('平常被抓還是會罰',g.data.money<m,[m,g.data.money]);console.log('失敗',bad);process.exit(bad?1:0);
