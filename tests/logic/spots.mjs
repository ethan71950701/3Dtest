// 任務的起點與地面上的目的地不能落在坡道的開口或高架的橋面裡：玩家照地面開到不了，或因為高低差觸發不了
import {make,W,S} from './base.mjs';
const g=make(),near=(x,z)=>{let b=null;for(const w of W.WAYS){if(w.flat)continue;w.S.forEach(q=>{const d=Math.hypot(q.x-x,q.z-z);if(d<q.hw+1&&(!b||d<b.d))b={d,w:w.id,h:q.h,s:q.s|0,top:q.top}})}return b};let bad=0,n=0;
const all=new Map([...g.missions,...g.story.steps].map(m=>[m.id+(m.story?'*':''),m]));
for(const [id,m] of all)for(const [k,p] of [['起點',m],...(m.pts||[]).map((p,i)=>['點'+(i+1),p]),...(m.ways||[]).flatMap(w=>w.pts.map((p,i)=>[w.id+(i+1),p]))]){if(p.w||p.x===undefined)continue;n++;const q=near(p.x,p.z);if(q&&Math.abs(q.h)>.5&&q.top==null&&!(q.h>6)){bad++;console.log(' ✗',id,m.name,k,p.x|0,p.z|0,`在 ${q.w} 坡道裡，高度 ${q.h.toFixed(1)}`)}}
console.log('檢查',n,'失敗',bad);process.exit(bad?1:0);
