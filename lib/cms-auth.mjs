import {promisify} from 'node:util';
import {scrypt as scryptCallback,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {getIronSession} from 'iron-session';
import {CmsError,readJson,writeJson,consumeLimit} from './cms-store.mjs';
const scrypt=promisify(scryptCallback);
const sha=v=>createHash('sha256').update(String(v)).digest();
export function checkToken(token,hash){return typeof token==='string'&&typeof hash==='string'&&/^[a-f0-9]{64}$/.test(hash)&&timingSafeEqual(sha(token),Buffer.from(hash,'hex'));}
export function sameOrigin(req,{contentType='application/json'}={}){
  const origin=req.headers.origin,expected=process.env.CMS_ORIGIN;
  if(!origin||!expected||origin!==new URL(expected).origin)throw new CmsError('관리자 화면에서 다시 시도해 주세요.',403);
  if(String(req.headers['content-type']||'').split(';')[0].trim()!==contentType)throw new CmsError('요청 형식을 확인해 주세요.',415);
}
export async function sessionFor(req,res){
  if(!process.env.CMS_SESSION_SECRET||process.env.CMS_SESSION_SECRET.length<32)throw new CmsError('관리자 연결 설정이 필요합니다.',503);
  const secure=Boolean(process.env.VERCEL)||process.env.NODE_ENV==='production';
  return getIronSession(req,res,{password:process.env.CMS_SESSION_SECRET,cookieName:secure?'__Host-maenswer-editor':'maenswer-editor',ttl:28800,cookieOptions:{secure,httpOnly:true,sameSite:'strict',path:'/'}});
}
export async function owner(){return readJson('cms/owner.json');}
export async function requireOwner(req,res,mutation=false,options={}){
  const session=await sessionFor(req,res),credentials=await owner();
  if(!credentials.value||session.role!=='owner'||session.version!==credentials.value.version)throw new CmsError('관리자 로그인이 필요합니다.',401);
  if(mutation){sameOrigin(req,options);if(!session.csrf||req.headers['x-cms-csrf']!==session.csrf)throw new CmsError('화면을 새로고침한 후 다시 시도해 주세요.',403);}
  return session;
}
async function passwordRecord(password){
  if(typeof password!=='string'||password.length<12||password.length>256)throw new CmsError('비밀번호는 12자 이상 256자 이하로 정해 주세요.');
  const salt=randomBytes(16).toString('hex');
  const hash=await scrypt(password,salt,64,{N:65536,r:8,p:1,maxmem:128*1024*1024});
  return {salt,hash:hash.toString('hex'),version:randomBytes(16).toString('hex')};
}
async function verifyPassword(password,record){
  if(typeof password!=='string'||password.length>256)return false;
  const hash=await scrypt(password,record.salt,64,{N:65536,r:8,p:1,maxmem:128*1024*1024});
  return timingSafeEqual(hash,Buffer.from(record.hash,'hex'));
}
export async function signIn(req,res,body,setup=false){
  sameOrigin(req);
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  await consumeLimit('login:'+ip,8);
  const credentials=await owner();
  if(setup){
    if(credentials.value)throw new CmsError('이미 초기 설정이 끝났습니다. 로그인해 주세요.',409);
    if(!checkToken(body.setupToken,process.env.CMS_SETUP_TOKEN_HASH))throw new CmsError('첫 접속 링크를 확인해 주세요.',403);
    credentials.value=await passwordRecord(body.password);
    await writeJson('cms/owner.json',credentials.value,credentials.version);
  }else if(!credentials.value||!await verifyPassword(body.password,credentials.value))throw new CmsError('비밀번호를 확인해 주세요.',401);
  const session=await sessionFor(req,res);session.role='owner';session.version=credentials.value.version;session.csrf=randomBytes(24).toString('hex');await session.save();
  return {authenticated:true,csrf:session.csrf};
}
export async function changePassword(req,res,body){
  const session=await requireOwner(req,res,true),credentials=await owner();
  if(!await verifyPassword(body.currentPassword,credentials.value))throw new CmsError('현재 비밀번호를 확인해 주세요.',401);
  const next=await passwordRecord(body.password);await writeJson('cms/owner.json',next,credentials.version);
  session.version=next.version;session.csrf=randomBytes(24).toString('hex');await session.save();return {csrf:session.csrf};
}
