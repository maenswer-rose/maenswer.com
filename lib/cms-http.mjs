import {CmsError} from './cms-store.mjs';
export function json(res,value,status=200){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.end(JSON.stringify(value));}
export async function bodyJson(req){
  if(req.body&&typeof req.body==='object'&&!Buffer.isBuffer(req.body))return req.body;
  let body=req.body?String(req.body):'';
  if(!body){for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>3_200_000)throw new CmsError('사진은 2MB 이하로 등록해 주세요.',413);}}
  if(Buffer.byteLength(body)>3_200_000)throw new CmsError('입력 용량을 줄여 주세요.',413);
  try{return JSON.parse(body||'{}');}catch{throw new CmsError('입력 형식을 확인해 주세요.');}
}
export function query(req){const q=new URL(req.url,'http://localhost').searchParams;for(const [k,v] of Object.entries(req.query||{}))if(typeof v==='string')q.set(k,v);return q;}
export function fail(res,error){if(error instanceof CmsError)return json(res,{error:error.message},error.status);console.error('CMS request failed',error?.name||'Error');return json(res,{error:'저장소 연결을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.'},503);}
