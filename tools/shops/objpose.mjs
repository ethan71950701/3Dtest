import fs from 'fs';import path from 'path';import * as THREE from 'three';import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
globalThis.window=globalThis;globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},style:{}})};
const load=f=>{const b=fs.readFileSync(f);return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')},RAW=process.argv[2],OUT=process.argv[3];
const clean=n=>n.replace('Bip01_','');
for(const a of fs.readdirSync(RAW).filter(d=>fs.existsSync(path.join(RAW,d,'m.fbx')))){const s=/^Male/.test(a)?'m':'f';
 for(const [nm,f,t] of [['wait','idle_waiting_01',3],['talk','gestic_talk_neutral_01',4],['text','cell_phone_textmessage',5],['listen','gestic_listen_neutral_01',2]]){
  const o=load(path.join(RAW,a,'m.fbx')),q=load(path.join(RAW,'anim',`${s}_${f}.fbx`)),mix=new THREE.AnimationMixer(q);mix.clipAction(q.animations[0]).play();mix.setTime(t);q.updateMatrixWorld(true);
  const src={};q.traverse(x=>{if(x.name&&!src[clean(x.name)])src[clean(x.name)]=x});let m;o.traverse(x=>{if(x.isSkinnedMesh)m=x});o.updateMatrixWorld(true);
  const order=[];o.traverse(x=>{if(x.isBone)order.push(x)});const W=new THREE.Quaternion(),P=new THREE.Quaternion();
  for(const b of order){const r=src[clean(b.name)];if(!r)continue;r.getWorldQuaternion(W);b.parent.updateWorldMatrix(true,false);b.parent.getWorldQuaternion(P);b.quaternion.copy(P.invert().multiply(W));b.updateMatrixWorld(true)}
  o.updateMatrixWorld(true);m.skeleton.update();const g=m.geometry,v=new THREE.Vector3(),mats=[].concat(m.material).map(x=>/body/.test(x.name)?'body':/head/.test(x.name)?'head':'opacity');let lo=1e9;const V=[],n=g.attributes.position.count;
  let cx=0,cz=0;for(let i=0;i<n;i++){v.fromBufferAttribute(g.attributes.position,i);m.applyBoneTransform(i,v);v.applyMatrix4(m.matrixWorld).multiplyScalar(.01);V.push([v.x,v.y,v.z]);lo=Math.min(lo,v.y);cx+=v.x/n;cz+=v.z/n}
  const out=['o p'];for(const p of V)out.push(`v ${(p[0]-cx).toFixed(4)} ${(p[1]-lo).toFixed(4)} ${(p[2]-cz).toFixed(4)}`);for(let i=0;i<n;i++)out.push(`vt ${g.attributes.uv.getX(i).toFixed(4)} ${g.attributes.uv.getY(i).toFixed(4)}`);
  for(const r of g.groups){out.push('usemtl '+mats[r.materialIndex]);for(let i=r.start;i<r.start+r.count;i+=3)out.push(`f ${i+1}/${i+1} ${i+2}/${i+2} ${i+3}/${i+3}`)}
  fs.writeFileSync(path.join(OUT,`${a}_${nm}.obj`),out.join('\n'));}
 console.log(a)}
