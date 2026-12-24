import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {verifySpacePhoto} from './validate-space-photos.mjs';

// Render exact Korean information graphics; actual facility photography stays unchanged.
const root = path.resolve(import.meta.dirname, '..');
const plan = JSON.parse(fs.readFileSync(path.join(root, 'content/blog-image-plan.json'), 'utf8'));
const scratch = path.join(root, '.openai', 'blog-media-v2');
const cardsOnly = process.argv.includes('--cards-only');
const coversOnly = process.argv.includes('--covers-only');
const actualSpaceOnly = process.argv.includes('--actual-space-only');
if(cardsOnly && coversOnly)throw new Error('Choose either --cards-only or --covers-only.');
const selected = process.argv.find(argument => argument.startsWith('--post='))?.slice(7);
const series = process.argv.find(argument => argument.startsWith('--series='))?.slice(9);
fs.mkdirSync(scratch, {recursive:true});
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const font = 'Noto Sans CJK KR';
const W = 1500, H = 1000;
let textId = 0;
const rect = (x,y,w,h,fill,rx=0,other='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${other}/>`;
const text = (x,y,value,size=60,fill='#20352F',weight=700,other='') => `<text id="label-${++textId}" x="${x}" y="${y}" fill="${fill}" font-family="${font}" font-size="${size}" font-weight="${weight}" letter-spacing="-1.5" ${other}>${esc(value)}</text>`;
function wrap(value, limit=10) {
  const lines = []; let line = '';
  for (const word of String(value).split(' ')) {
    if ((line ? line.length + 1 : 0) + word.length <= limit) { line += (line ? ' ' : '') + word; continue; }
    if (line) { lines.push(line); line = ''; }
    if (word.length > limit) {
      const chars = [...word]; while (chars.length > limit) lines.push(chars.splice(0,limit).join(''));
      line = chars.join('');
    } else line = word;
  }
  if (line) lines.push(line);
  return lines;
}
const lines = (x,y,values,size=60,fill='#20352F',weight=700,gap=1.35,other='') => values.map((value,i) => text(x,y+i*size*gap,value,size,fill,weight,other)).join('');
function contrast(hex) {
  const c = hex.replace('#','');
  const [r,g,b] = [0,2,4].map(i => parseInt(c.slice(i,i+2),16));
  return r*.299+g*.587+b*.114 > 155 ? '#172F2A' : '#FFFFFF';
}
function svg(contents) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${contents}</svg>`;
}
function card(post, image) {
  const t = post.theme, ink = '#20352F', paper = '#FFFCF6';
  if(image.layout==='guide-cover') {
    const fg=contrast(t.background), headline=image.headline.flatMap(line=>wrap(line,13));
    if(headline.length>3)throw new Error(`${post.slug}: cover headline is too long.`);
    let body=rect(0,0,W,H,t.background)+rect(0,0,22,H,t.accent);
    body+=text(84,102,'맨써컴퍼니',36,fg,700);
    body+=text(84,168,post.cover.kicker.split(' / ')[0],30,fg,500,'opacity=".8"');
    body+=text(1418,104,String(post.number-11).padStart(2,'0')+' / 30',30,fg,500,'text-anchor="end" opacity=".65"');
    body+=lines(80,316,headline,91,fg,700,1.25);
    image.items.forEach((label,i)=>{
      const x=84+(i%2)*674,y=614+Math.floor(i/2)*130;
      body+=rect(x,y,650,108,i===0?t.accent:'#FFFCF6',20);
      body+=text(x+28,y+69,String(i+1).padStart(2,'0'),29,i===0?contrast(t.accent):ink,500,'opacity=".6"');
      body+=text(x+92,y+69,label,43,i===0?contrast(t.accent):ink,700);
    });
    body+=text(84,941,'실제 공간 사진 5장 · 인포그래픽 5장으로 읽는 이용 안내',27,fg,500,'opacity=".8"');
    return svg(body);
  }
  if(image.layout==='guide-grid'||image.layout==='guide-steps') {
    let body=rect(0,0,W,H,paper)+rect(0,0,18,H,t.background);
    body+=text(72,83,'맨써컴퍼니  /  '+post.cover.kicker.split(' / ')[0],28,ink,500);
    const heading=wrap(image.title,20),size=heading.length>1?56:74;
    if(heading.length>2)throw new Error(`${post.slug}: infographic heading is too long.`);
    body+=lines(72,heading.length>1?155:190,heading,size,ink,700,1.2);
    body+=rect(72,244,1356,3,t.background);
    image.items.forEach((label,i)=>{
      const grid=image.layout==='guide-grid',x=grid?72+(i%2)*690:72,y=grid?280+Math.floor(i/2)*292:274+i*146;
      const width=grid?666:1356,height=grid?270:128,fill=i===0?t.background:'#EEEFE7',fg=i===0?contrast(t.background):ink;
      body+=rect(x,y,width,height,fill,24);
      body+=text(x+32,y+(grid?66:78),String(i+1).padStart(2,'0'),grid?34:42,fg,500,'opacity=".6"');
      const wrapped=wrap(label,grid?12:20),fontSize=grid?50:56;
      body+=lines(x+(grid?32:128),y+(grid?145:79)-(wrapped.length-1)*(grid?10:28),wrapped,fontSize,fg,700,1.25);
    });
    body+=rect(72,899,1356,2,'#CED4CB');
    body+=text(72,953,'본문의 비교 기준과 확인 질문을 정리한 인포그래픽',27,'#5C6B5E',500);
    body+=text(1428,953,'맨써컴퍼니',30,ink,700,'text-anchor="end"');
    return svg(body);
  }
  let body = rect(0,0,W,H,paper) + rect(0,0,18,H,t.background);
  body += text(72,83,'맨써컴퍼니  /  '+post.cover.kicker.split(' / ')[0],28,ink,500);
  body += text(72,190,image.title,74,ink,700);
  body += rect(72,224,1356,3,t.background);
  const items = image.items.map(item => { const [label,note] = item.split('|'); return {label,note}; });
  if (image.layout === 'checklist') {
    const columns = items.length > 5 ? 2 : 1;
    const rows = Math.ceil(items.length/columns), rowH = Math.min(150,610/rows), colW = 1356/columns;
    items.forEach((item,i) => {
      const col = Math.floor(i/rows), row = i%rows, x = 72+col*colW, y = 270+row*rowH;
      body += rect(x,y,colW-20,rowH-16,'#F0EFE7',18);
      body += `<circle cx="${x+47}" cy="${y+(rowH-16)/2}" r="22" fill="${t.background}"/>`;
      body += `<path d="M ${x+37} ${y+(rowH-16)/2} l 7 8 l 14 -17" fill="none" stroke="${contrast(t.background)}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
      const labelLines = wrap(item.label,columns===2?10:22), size = columns===2?54:62;
      body += lines(x+90,y+(rowH-16)/2-(labelLines.length-1)*size*.6+size*.35,labelLines,size,ink,700,1.2);
    });
  } else if (image.layout === 'tiles') {
    items.forEach((item,i) => {
      const x = 72+(i%2)*690, y = 274+Math.floor(i/2)*292;
      body += rect(x,y,666,270,i%2===0?t.background:'#ECEEE6',26);
      const fill = i%2===0?contrast(t.background):ink;
      body += text(x+38,y+63,String(i+1).padStart(2,'0'),32,fill,500,'opacity=".65"');
      body += lines(x+38,y+141,wrap(item.label,9),62,fill,700,1.25);
    });
  } else if (image.layout === 'compare') {
    items.slice(0,2).forEach((item,i) => {
      const x = 72+i*690, fill = i===0?t.background:t.ink, fg = contrast(fill);
      body += rect(x,280,666,400,fill,28);
      body += text(x+46,385,item.label,78,fg,700);
      body += lines(x+46,490,wrap(item.note,11),48,fg,500,1.4);
    });
    body += rect(72,714,1356,140,'#E7EBD8',22);
    body += text(108,800,items[2].label,46,ink,700);
    body += text(435,800,items[2].note,52,ink,700);
  } else if (image.layout === 'channels') {
    items.forEach((item,i) => {
      const x = 72+i*458, fill = i===1?t.background:'#EEECE5', fg = i===1?contrast(t.background):ink;
      body += rect(x,282,438,550,fill,26);
      body += text(x+36,370,String(i+1).padStart(2,'0'),42,fg,500,'opacity=".65"');
      body += lines(x+36,485,wrap(item.label,5),62,fg,700,1.2);
      body += lines(x+36,650,wrap(item.note||'',8),44,fg,500,1.4);
    });
  } else if (image.layout === 'steps') {
    const cols = items.length===4?4:3, width = (1356-(cols-1)*22)/cols;
    items.forEach((item,i) => {
      const x = 72+i*(width+22), fill = i===0?t.background:'#F0EEE6', fg = i===0?contrast(t.background):ink;
      body += rect(x,284,width,550,fill,24);
      body += text(x+28,430,String(i+1).padStart(2,'0'),124,fg,700,'opacity=".35"');
      body += lines(x+28,555,wrap(item.label,cols===4?4:6),60,fg,700,1.3);
      if(item.note) body += lines(x+28,730,wrap(item.note,8),36,fg,500,1.35);
    });
  } else {
    const rowH = Math.min(192,610/items.length);
    items.forEach((item,i) => {
      const y = 270+i*rowH;
      body += rect(72,y,1356,rowH-17,i===0?t.background:'#EEEFE6',22);
      const fg = i===0?contrast(t.background):ink;
      body += text(108,y+(rowH-17)/2+22,String(i+1).padStart(2,'0'),56,fg,500,'opacity=".65"');
      const labelLines = wrap(item.label,18);
      body += lines(246,y+(rowH-17)/2-(labelLines.length-1)*36+22,labelLines,62,fg,700,1.2);
    });
  }
  body += rect(72,899,1356,2,'#CED4CB');
  body += text(72,953,'본문 핵심 정리 · 자세한 조건은 본문과 상담에서 확인하세요',27,'#5C6B5E',500);
  body += text(1428,953,'맨써컴퍼니',30,ink,700,'text-anchor="end"');
  return svg(body);
}
function cover(post) {
  const t=post.theme, c=post.cover;
  if(post.requiresRealSpacePhotos && !c.sourcePhotoId)throw new Error(`${post.slug}: use an actual registered Maenswer space photograph.`);
  if(c.sourcePhotoId) {
    const source=verifySpacePhoto(c.sourcePhotoId,{root});
    if(c.photoSrc!==source.src)throw new Error(`${post.slug}: the cover source does not match the verified space photograph.`);
  }
  const photoPath=path.join(root,'public',c.photoSrc.replace(/^\//,''));
  if(!fs.existsSync(photoPath)) throw new Error(`Missing cover photography: ${c.photoSrc}`);
  // Use PNG for SVG embedding; Inkscape's image loader does not consistently decode WebP data URIs.
  const embeddedPhoto=path.join(scratch,post.slug+'-cover-photo.png');
  const converted=spawnSync('magick',[photoPath,embeddedPhoto],{encoding:'utf8'});
  if(converted.status!==0) throw new Error(converted.stderr||'Cannot prepare cover photo');
  const photo='data:image/png;base64,'+fs.readFileSync(embeddedPhoto).toString('base64');
  const badgeText = ['계약 전 7항목','이용 방식 비교','예약 전 준비','강의장 선택','일과 여행의 균형','고객 질문부터','하나에서 여러 채널로','브랜드 한 문장','오늘의 작은 실행','대표의 창업 이야기','꽃 선물 준비'][post.number-1];
  const scenic=c.layout==='scenic';
  let body=rect(0,0,W,H,t.background);
  if(scenic) {
    const shade=contrast(t.background)==='#172F2A'?t.ink:t.background;
    body+=`<defs><linearGradient id="shade"><stop offset="0" stop-color="${shade}" stop-opacity=".97"/><stop offset=".58" stop-color="${shade}" stop-opacity=".72"/><stop offset="1" stop-color="${shade}" stop-opacity=".08"/></linearGradient></defs>`;
    body+=`<image x="0" y="0" width="1500" height="1000" href="${photo}" preserveAspectRatio="xMidYMid slice"/>`+rect(0,0,W,H,'url(#shade)');
  } else {
    body+=`<defs><clipPath id="photo"><rect x="830" y="64" width="610" height="872" rx="210"/></clipPath></defs>`;
    body+=`<image x="830" y="64" width="610" height="872" href="${photo}" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo)"/>`;
    body+=rect(790,130,11,740,t.accent,5);
  }
  const ink=scenic?'#FFFFFF':t.ink;
  body+=text(70,105,'맨써컴퍼니',36,ink,700);
  body+=text(70,174,c.kicker,29,ink,500,'opacity=".78"');
  const longest=Math.max(...c.headline.map(s=>[...s].length));
  const size=longest>=10?77:longest>=9?82:longest>=8?88:96;
  body+=lines(66,368,c.headline,size,ink,700,1.34);
  body+=rect(70,784,Math.min(680,160+badgeText.length*32),76,t.accent,38);
  body+=text(108,835,badgeText,36,contrast(t.accent),700);
  body+=text(70,938,c.sourcePhotoId?'공식 홈페이지의 실제 공간 사진':'작은 사업을 키우는 경험과 배움',28,ink,500,'opacity=".76"');
  body+=text(1430,938,String(post.number).padStart(2,'0'),31,scenic?'#FFFFFF':ink,500,'text-anchor="end"');
  return svg(body);
}
function render(contents, post, image) {
  const output=path.resolve(root,'public',image.src.replace(/^\//,''));
  if(!output.startsWith(path.join(root,'public/assets/blog')+path.sep)) throw new Error('Invalid media output');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  if(image.src.endsWith('.svg')) {
    fs.writeFileSync(output,contents);
    return {src:image.src,width:W,height:H,bytes:fs.statSync(output).size};
  }
  const name=post.slug+'-'+path.basename(image.src,'.webp'), source=path.join(scratch,name+'.svg'), png=path.join(scratch,name+'.png');
  fs.writeFileSync(source,contents);
  let result=spawnSync('inkscape',[source,'--export-type=png','--export-filename='+png],{encoding:'utf8'});
  if(result.status!==0) throw new Error(result.stderr||'SVG rendering failed');
  result=spawnSync('magick',[png,'-strip','-quality','87',output],{encoding:'utf8'});
  if(result.status!==0) throw new Error(result.stderr||'WebP conversion failed');
  if(image.kind==='cover' && post.cover.sourcePhotoId) {
    const sourcePhoto=verifySpacePhoto(post.cover.sourcePhotoId,{root});
    const receiptPath=path.join(root,'content/maenswer-space-cover-provenance.json');
    const receipt=fs.existsSync(receiptPath)?JSON.parse(fs.readFileSync(receiptPath,'utf8')):{version:1,generatedBy:'scripts/build-blog-media.mjs',covers:[]};
    const entry={postSlug:post.slug,src:image.src,sourcePhotoId:sourcePhoto.id,sourcePhotoSha256:sourcePhoto.sha256,sha256:crypto.createHash('sha256').update(fs.readFileSync(output)).digest('hex'),width:W,height:H};
    receipt.covers=receipt.covers.filter(item=>item.postSlug!==post.slug).concat(entry).sort((a,b)=>a.postSlug.localeCompare(b.postSlug));
    fs.writeFileSync(receiptPath,JSON.stringify(receipt,null,2)+'\n');
  }
  return {src:image.src,width:W,height:H,bytes:fs.statSync(output).size};
}
const results=[];
for(const post of plan.posts) {
  if(selected && selected!==post.slug) continue;
  if(series && series!==post.series)continue;
  if(actualSpaceOnly && !post.cover.sourcePhotoId)continue;
  if(!coversOnly)for(const image of post.images.filter(i=>i.kind==='card')) results.push(render(card(post,image),post,image));
  if(!cardsOnly) {
    const image=post.images.find(i=>i.kind==='cover');
    if(image)results.push(render(cover(post),post,image));
  }
}
console.log(JSON.stringify({created:results.length,results}));
