// 通緝提示：星等有升降才通知一次，不會每一幀重複跳
import {make,step} from './base.mjs';
const g=make(),L=[];const e=g.onEvent;g.onEvent=(t,d)=>{if(t==='heat')L.push(d.text);e?.(t,d)};let bad=0;const ok=(n,v,x)=>{if(!v)bad++;console.log(v?'OK':'FAIL',n,JSON.stringify(x))};
g.setHeat(2.05);ok('升到二級通知一次',L.length===1&&/通緝等級 2/.test(L[0]),L);
for(let i=0;i<300;i++)g.setHeat(g.heatP+.0001);ok('星等沒變就不通知',L.length===1,L.length);
g.setHeat(1.2);ok('降到一級通知一次',L.length===2&&/降至 1/.test(L[1]),L);g.setHeat(1.1);ok('同一級再降不通知',L.length===2,L.length);
g.setHeat(0);ok('解除也通知一次',L.length===3,L);console.log('失敗',bad);
