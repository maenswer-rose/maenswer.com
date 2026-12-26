import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {CmsError,putMedia,getMedia,readJson,writeJson} from './cms-store.mjs';

const chunk=2*1024*1024;
const validId=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const manifest=id=>'cms/films/'+id+'/info.json';

export async function addPart(body){
  const {size,index,mime,data}=body;
  const id=index===0?randomUUID():body.id;
  if(!validId.test(id)||!Number.isInteger(size)||size<12||size>100*1024*1024||
     !Number.isInteger(index)||index<0||index*chunk>=size||
     !['video/mp4','video/webm'].includes(mime)||typeof data!=='string')
    throw new CmsError('MP4 또는 WebM 영상 한 개당 최대 100MB까지 올릴 수 있습니다.');
  const bytes=Buffer.from(data,'base64');
  if(bytes.length!==Math.min(chunk,size-index*chunk))throw new CmsError('영상 전송이 끊겼습니다. 다시 올려 주세요.');
  if(index===0){
    if(mime==='video/mp4'?bytes.toString('ascii',4,8)!=='ftyp':bytes.readUInt32BE(0)!==0x1a45dfa3)
      throw new CmsError('영상 형식을 확인해 주세요.');
  }
  await putMedia(id,bytes,index);
  if((index+1)*chunk<size)return {id};
  await writeJson(manifest(id),{size,mime},'initial');
  return {id,src:'/api/media?id='+id+'&video=1',kind:'video'};
}

export async function streamFilm(req,res,id){
  const {value}=await readJson(manifest(id));
  if(!value)throw new CmsError('동영상을 찾을 수 없습니다.',404);
  const {size,mime}=value;
  let start=0,end=size-1;
  const range=req.headers.range;
  if(range){
    const m=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(m){
      start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
      if(m[1]&&m[2])end=Math.min(end,Number(m[2]));
    }
    if(!m||start>end){res.statusCode=416;res.setHeader('Content-Range','bytes */'+size);res.end();return;}
    res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`);
  }
  res.statusCode=range?206:200;
  res.setHeader('Accept-Ranges','bytes');
  res.setHeader('Content-Type',mime);
  res.setHeader('Content-Length',end-start+1);
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.method==='HEAD'){res.end();return;}
  const abort=new AbortController();
  res.once('close',()=>abort.abort());
  try{
    for(let part=Math.floor(start/chunk);part<=Math.floor(end/chunk);part++){
      const bytes=await getMedia(id,part);
      if(res.destroyed)return;
      if(!bytes)throw new CmsError('영상 파일이 누락되었습니다.',404);
      const piece=bytes.subarray(Math.max(0,start-part*chunk),Math.min(chunk,end-part*chunk+1));
      if(!res.write(piece))await once(res,'drain',{signal:abort.signal});
    }
    res.end();
  }catch(error){
    if(res.headersSent||res.destroyed)res.destroy();
    else{res.removeHeader('Content-Length');res.removeHeader('Content-Range');throw error;}
  }
}
