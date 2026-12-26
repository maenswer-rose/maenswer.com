import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash, randomUUID} from 'node:crypto';
import {get,head,put,BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob';

export class CmsError extends Error {
  constructor(message,status=400){super(message);this.status=status;}
}
const local=()=>process.env.CMS_LOCAL_DIR&&!process.env.VERCEL&&process.env.NODE_ENV!=='production'?process.env.CMS_LOCAL_DIR:null;
const digest=body=>createHash('sha256').update(body).digest('hex');
export const isWriteConflict=e=>e instanceof BlobPreconditionFailedError||/Precondition|AlreadyExists/.test(e?.name||'')||[409,412].includes(e?.status)||[409,412].includes(e?.statusCode);

export async function readBlobJson(key,{getBlob=get,headBlob=head}={}){
  for(let attempt=0;attempt<3;attempt++){
    const result=await getBlob(key,{access:'private',useCache:false});
    if(!result)return {value:null,version:'initial'};
    if(!result.stream)throw new CmsError('저장소의 최신 내용을 읽지 못했습니다.',503);
    const value=await new Response(result.stream).json(),etag=result.blob?.etag;
    if(typeof etag!=='string'||!etag)throw new CmsError('저장소의 변경 확인값을 읽지 못했습니다.',503);
    if(!etag.startsWith('W/'))return {value,version:etag};
    // Private downloads can use a weak HTTP validator. Obtain the Blob API's
    // canonical validator and verify it describes the body we just read.
    let metadata;
    try{metadata=await headBlob(key);}catch(error){if(error instanceof BlobNotFoundError)continue;throw error;}
    const canonical=metadata?.etag;
    if(typeof canonical==='string'&&!canonical.startsWith('W/')&&etag.slice(2)===canonical)return {value,version:canonical};
  }
  throw new CmsError('다른 저장 작업이 진행 중입니다. 다시 시도해 주세요.',503);
}

export async function readJson(key){
  if(local()){
    try{const b=await fs.readFile(path.join(local(),key));return {value:JSON.parse(b.toString()),version:digest(b)};}
    catch(e){if(e.code==='ENOENT')return {value:null,version:'initial'};throw e;}
  }
  return readBlobJson(key);
}

export async function writeJson(key,value,expected){
  const body=JSON.stringify(value);
  if(Buffer.byteLength(body)>3_000_000)throw new CmsError('저장할 글의 용량이 큽니다. 글을 나눠 주세요.',413);
  if(local()){
    const target=path.join(local(),key);await fs.mkdir(path.dirname(target),{recursive:true});
    let lock;try{lock=await fs.open(target+'.lock','wx');}catch{throw new CmsError('다른 저장 작업이 진행 중입니다. 다시 시도해 주세요.',409);}
    try{
      const current=await readJson(key);
      if(current.version!==expected)throw new CmsError('다른 곳에서 수정되었습니다. 최신 글을 다시 불러와 주세요.',409);
      const temp=target+'.'+randomUUID();await fs.writeFile(temp,body,{mode:0o600});await fs.rename(temp,target);
      return digest(body);
    }finally{await lock.close();await fs.unlink(target+'.lock');}
  }
  try{
    const result=await put(key,body,{access:'private',contentType:'application/json',addRandomSuffix:false,allowOverwrite:expected!=='initial',...(expected!=='initial'?{ifMatch:expected}:{}),cacheControlMaxAge:60});
    return result.etag;
  }catch(e){if(isWriteConflict(e))throw new CmsError('다른 곳에서 수정되었습니다. 최신 글을 다시 불러와 주세요.',409);throw e;}
}

export async function putMedia(id,bytes,part=null){
  const key=part===null?`cms/media/${id}.webp`:`cms/films/${id}/${part}.bin`;
  if(local()){const target=path.join(local(),key);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,bytes,{flag:'wx',mode:0o600});return;}
  await put(key,bytes,{access:'private',contentType:part===null?'image/webp':'application/octet-stream',addRandomSuffix:false,allowOverwrite:false});
}
export async function getMedia(id,part=null){
  const key=part===null?`cms/media/${id}.webp`:`cms/films/${id}/${part}.bin`;
  if(local()){try{return await fs.readFile(path.join(local(),key));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
  const result=await get(key,{access:'private',useCache:false});
  return result?.stream?Buffer.from(await new Response(result.stream).arrayBuffer()):null;
}

export async function consumeLimit(key,max=6,windowMs=900000){
  const bucket=`cms/limits/${digest(key)}.json`;
  for(let attempt=0;attempt<3;attempt++){
    const previous=await readJson(bucket),now=Date.now();
    const state=previous.value&&previous.value.until>now?previous.value:{count:0,until:now+windowMs};
    if(state.count>=max)throw new CmsError('잠시 후 다시 시도해 주세요.',429);
    state.count++;
    try{await writeJson(bucket,state,previous.version);return;}catch(e){if(e.status!==409)throw e;}
  }
  throw new CmsError('잠시 후 다시 시도해 주세요.',429);
}
