// 試音失敗後從斷掉的那一家接著走；放棄或完成後就從頭
import {make,step,tp,V,G} from './base.mjs';let bad=0;const ok=(n,v,x)=>{if(!v){bad++;console.log(' ✗',n,JSON.stringify(x))}};
const g=make();g.story.s.i=g.story.steps.findIndex(m=>m.id==='n5');g.story.s.called=true;g.story.unlock();g.gigs.foot={own:null};step(g,30);g.accept('n5');step(g,5);
ok('第一次從第一家開始',g.cur?.n===0&&/陶/.test(g.state.objective),[g.cur?.n,g.state.objective]);g.beats.next();step(g,5);const o=g.state.objective;g.fail('車輛損毀');ok('失敗',!g.cur);step(g,60*10);
ok('重來時接在第二家',g.cur?.n===1&&/程家/.test(g.state.objective),[g.cur?.n,g.state.objective,o]);const L=[];for(let i=0;i<900;i++){if(g.story.line)L.push(g.story.line.text);step(g)}ok('不重播開場與第一家',L.some(x=>/接著走/.test(x))&&!L.some(x=>/鞋一雙都沒丟/.test(x)),[...new Set(L)]);
g.abort();step(g,5);g.accept('n5');step(g,5);ok('放棄後從頭',g.cur?.n===0,g.cur?.n);console.log('失敗',bad);process.exit(bad?1:0);
