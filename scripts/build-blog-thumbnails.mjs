import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {verifySpacePhoto} from './validate-space-photos.mjs';

const root=path.resolve(import.meta.dirname,'..');
const plan=JSON.parse(fs.readFileSync(path.join(root,'content/blog-thumbnail-plan.json'),'utf8'));
const contentPath=path.join(root,'content/blog-posts.json'),data=JSON.parse(fs.readFileSync(contentPath,'utf8'));
const scratch=path.join(root,'.openai','photo-thumbnails');fs.mkdirSync(scratch,{recursive:true});
const selected=process.argv.find(a=>a.startsWith('--post='))?.slice(7);
const W=1500,H=1000,font='Noto Sans CJK KR',b=plan.brand;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const artPath=path.join(root,plan.art.src),artBytes=fs.readFileSync(artPath),artDigest=sha(artBytes),artUri='data:image/png;base64,'+artBytes.toString('base64');
const rect=(x,y,w,h,fill,rx=0,other='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${other}/>`;
let textId=0;
const text=(x,y,value,size=90,fill=b.ivory,weight=800,other='')=>`<text id="type-${++textId}" x="${x}" y="${y}" fill="${fill}" font-family="${font}" font-size="${size}" font-weight="${weight}" letter-spacing="-2" ${other}>${esc(value)}</text>`;
const cache=new Map();
function photoUri(id){
  if(cache.has(id))return cache.get(id);
  const photo=verifySpacePhoto(id,{root}),png=path.join(scratch,id+'.png');
  const result=spawnSync('magick',[path.join(root,'public',photo.src.slice(1)),png],{encoding:'utf8'});
  if(result.status!==0)throw Error(result.stderr||'Cannot prepare a verified photograph.');
  const value={photo,uri:'data:image/png;base64,'+fs.readFileSync(png).toString('base64')};cache.set(id,value);return value;
}
function photo(id,x,y,width,height,position='xMidYMid',clip=''){
  return `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${photoUri(id).uri}" preserveAspectRatio="${position} slice" ${clip?`clip-path="url(#${clip})"`:''}/>`;
}
function icon(index,x,y,size=250){
  if(index===undefined)return '';
  const col=index%3,row=Math.floor(index/3);
  const clipId=`icon-bound-${index}`;
  return `<defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><circle cx="${x+size/2}" cy="${y+size/2}" r="${size/2}"/></clipPath></defs><circle cx="${x+size/2}" cy="${y+size/2}" r="${size/2}" fill="${b.ivory}" fill-opacity=".97"/><g clip-path="url(#${clipId})"><image x="${x-col*size}" y="${y-row*size}" width="${size*3}" height="${size*2}" href="${artUri}"/></g>`;
}
function heading(entry,x,firstY,gap,color,size=100){
  const max=Math.max(...entry.headline.map(line=>[...line].length));
  const adjusted=Math.min(size,max>13?80:max>11?88:max>10?94:size);
  return entry.headline.map((line,i)=>text(x,firstY+i*gap,line,adjusted,color,800)).join('');
}
function compose(entry){
  textId=0;
  let body=`<defs><linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#162015" stop-opacity="0"/><stop offset=".54" stop-color="#162015" stop-opacity="0"/><stop offset=".72" stop-color="#162015" stop-opacity=".28"/><stop offset="1" stop-color="#162015" stop-opacity=".94"/></linearGradient><clipPath id="window"><rect x="28" y="28" width="1444" height="700" rx="32"/></clipPath><clipPath id="inset"><rect x="1038" y="113" width="384" height="262" rx="15"/></clipPath></defs>`;
  body+=rect(0,0,W,H,b.ivory);
  if(entry.layout==='photo-window'){
    body+=photo(entry.photo,28,28,1444,700,'xMidYMid','window');
    body+=rect(68,692,204,18,b.orange,9);
    body+=heading(entry,72,808,101,b.deepKhaki,85)+icon(entry.icon,1190,741,244);
  }else if(entry.layout==='photo-card'){
    body+=photo(entry.photo,0,0,W,710);
    body+=rect(0,710,W,16,b.orange);
    body+=heading(entry,74,817,104,b.deepKhaki,86)+icon(entry.icon,1194,735,244);
  }else{
    body+=photo(entry.photo,0,0,W,H,entry.photo==='resident-office-2f'?'xMaxYMid':'xMidYMid');
    if(entry.layout==='photo-ribbon'){
      body+=rect(42,711,1120,247,b.ivory,28);
      body+=rect(42,740,14,186,b.orange,7);
      body+=heading(entry,82,810,105,b.deepKhaki,94)+icon(entry.icon,1198,712,246);
    }else if(entry.layout==='photo-band'){
      body+=`<path d="M0 695 H1080 L1175 1000 H0 Z" fill="${b.khaki}"/>`;
      body+=rect(68,736,134,12,b.orange,6);
      body+=heading(entry,68,837,104,b.ivory,91)+icon(entry.icon,1190,735,250);
    }else{
      body+=rect(0,0,W,H,'url(#shade)');
      body+=heading(entry,74,806,112,b.ivory,106);
      if(entry.layout==='photo-collage'){
        if(!entry.secondaryPhoto)throw Error(entry.slug+': collage needs a second actual photograph.');
        body+=rect(1024,99,412,290,b.ivory,23);
        body+=photo(entry.secondaryPhoto,1038,113,384,262,'xMidYMid','inset');
        const secondary=verifySpacePhoto(entry.secondaryPhoto,{root});
        const secondaryLabel=(secondary.floor?secondary.floor.replace('F','층')+' ':'')+secondary.label;
        body+=rect(1038,393,384,52,b.khaki,13)+text(1230,429,secondaryLabel,23,b.ivory,600,'text-anchor="middle"');
      }else body+=icon(entry.icon,1180,692,260);
    }
  }
  body+=rect(60,54,357,64,b.ivory,32,'fill-opacity=".96"');
  body+=`<circle cx="96" cy="86" r="13" fill="${b.orange}"/>`+text(122,98,'맨써드림스페이스',28,b.deepKhaki,700);
  const labelWidth=Math.max(218,[...entry.label].length*29+74);
  body+=rect(W-labelWidth-60,54,labelWidth,64,b.khaki,32)+text(W-labelWidth/2-60,98,entry.label,28,b.ivory,700,'text-anchor="middle"');
  if(entry.layout==='photo-card'||entry.layout==='photo-window')body+=text(76,975,'실제 맨써 공간에서 찾는 나의 다음 시작',22,b.khaki,500);
  else body+=text(74,978,'실제 공간 사진 · 맨써컴퍼니',23,b.ivory,500,'opacity=".88"');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;
}
const receiptPath=path.join(root,'content/blog-thumbnail-provenance.json');
const receipt=fs.existsSync(receiptPath)?JSON.parse(fs.readFileSync(receiptPath,'utf8')):{version:1,generatedBy:'scripts/build-blog-thumbnails.mjs',thumbnails:[]};
let count=0;
for(const entry of plan.entries){
  if(selected&&entry.slug!==selected)continue;
  const post=data.posts.find(p=>p.slug===entry.slug);if(!post||post.status!=='published')throw Error(entry.slug+': missing published article.');
  if(entry.headline.length!==2)throw Error(entry.slug+': use two concise headline lines.');
  const svgPath=path.join(scratch,entry.slug+'.svg'),pngPath=path.join(scratch,entry.slug+'.png');
  fs.writeFileSync(svgPath,compose(entry));
  let result=spawnSync('inkscape',[svgPath,'--export-filename='+pngPath],{encoding:'utf8'});if(result.status!==0)throw Error(result.stderr);
  const src=`/assets/blog/${entry.slug}/thumbnail-khaki-orange-v1.webp`,output=path.join(root,'public',src.slice(1));
  fs.mkdirSync(path.dirname(output),{recursive:true});
  result=spawnSync('magick',[pngPath,'-strip','-quality','88',output],{encoding:'utf8'});if(result.status!==0)throw Error(result.stderr);
  const ids=[entry.photo,...(entry.secondaryPhoto?[entry.secondaryPhoto]:[])],sources=ids.map(id=>{const p=verifySpacePhoto(id,{root});return {sourcePhotoId:id,src:p.src,sha256:p.sha256};});
  const main=verifySpacePhoto(entry.photo,{root}),floor=main.floor?main.floor.replace('F','층')+' ':'';
  const sourceLabel=entry.secondaryPhoto?`${floor}${main.label}·${verifySpacePhoto(entry.secondaryPhoto,{root}).label} 실제 사진`:`${floor}${main.label} · 실제 공간 사진`;
  post.thumbnail={src,width:W,height:H,kind:'thumbnail',origin:'official-photo-editorial-design',sourcePhotoId:entry.photo,sourcePhotoIds:ids,sourcePage:main.sourcePage,sourceLabel,alt:`${floor}${main.label}의 실제 사진에 ‘${entry.headline.join(' / ')}’ 제목을 배치한 블로그 썸네일`,caption:`맨써드림스페이스 ${floor}${main.label}의 실제 모습으로 구성한 주제 안내입니다.`,disclosure:entry.icon===undefined?'공식 실제 사진에 제목을 배치한 편집 썸네일':'공식 실제 사진에 제목과 별도 안내 일러스트를 배치한 편집 썸네일'};
  const item={postSlug:entry.slug,src,width:W,height:H,layout:entry.layout,headline:entry.headline,brand:plan.brand,sources,art:entry.icon===undefined?null:{src:plan.art.src,sha256:artDigest,origin:plan.art.origin,icon:entry.icon},sha256:sha(fs.readFileSync(output))};
  receipt.thumbnails=receipt.thumbnails.filter(t=>t.postSlug!==post.slug).concat(item);count++;
}
receipt.thumbnails.sort((a,b)=>a.postSlug.localeCompare(b.postSlug));
fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n');fs.writeFileSync(contentPath,JSON.stringify(data,null,2)+'\n');
console.log(JSON.stringify({thumbnails:count,brand:{khaki:b.khaki,orange:b.orange},actualPhotos:'verified',articleImages:'preserved'}));
