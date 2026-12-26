import {randomBytes,createHash} from 'node:crypto';
import {ConfidentialClientApplication,CryptoProvider} from '@azure/msal-node';
import {getIronSession} from 'iron-session';
import {CmsError,readJson,writeJson} from './cms-store.mjs';
import {owner} from './cms-auth.mjs';
import {changeConnection,sealPrivate,unsealPrivate} from './onedrive-store.mjs';
import {graphClient,sharedToken,OneDriveError} from './onedrive-graph.mjs';
import {mergeInquiryWorkbook} from './inquiry-xlsx.mjs';
export const oneDriveScopes=['Files.ReadWrite','offline_access'];
export function oneDriveConfigured(){return Boolean(/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(process.env.ONEDRIVE_CLIENT_ID||'')&&process.env.ONEDRIVE_CLIENT_SECRET&&process.env.ONEDRIVE_ACCOUNT_EMAIL&&process.env.ONEDRIVE_TARGET_LINK);}
export function microsoftClient(){if(!oneDriveConfigured())throw new CmsError('Microsoft 연결 앱 등록이 필요합니다. 준비 후 계정을 연결해 주세요.',503);return new ConfidentialClientApplication({auth:{clientId:process.env.ONEDRIVE_CLIENT_ID,clientSecret:process.env.ONEDRIVE_CLIENT_SECRET,authority:'https://login.microsoftonline.com/consumers'},system:{loggerOptions:{loggerCallback:()=>{},piiLoggingEnabled:false},networkClient:undefined}});}
const redirectUri=()=>new URL('/api/onedrive?action=callback',process.env.CMS_ORIGIN).href;
async function handoff(req,res){const secure=Boolean(process.env.VERCEL)||process.env.NODE_ENV==='production';return getIronSession(req,res,{password:process.env.CMS_SESSION_SECRET,cookieName:secure?'__Host-maenswer-onedrive':'maenswer-onedrive',ttl:600,cookieOptions:{secure,httpOnly:true,sameSite:'lax',path:'/'}});}
export async function beginOneDrive(req,res,session,{clientFactory=microsoftClient}={}){
  sharedToken(process.env.ONEDRIVE_TARGET_LINK);const client=clientFactory(),pkce=await new CryptoProvider().generatePkceCodes(),state=randomBytes(32).toString('hex'),nonce=randomBytes(32).toString('hex'),expiresAt=Date.now()+600000;
  await writeJson('cms/integrations/oauth/'+state+'.json',{sealed:await sealPrivate({verifier:pkce.verifier,nonce,ownerVersion:session.version,expiresAt}),used:false},'initial');
  const cookie=await handoff(req,res);cookie.state=state;cookie.expiresAt=expiresAt;await cookie.save();
  return client.getAuthCodeUrl({scopes:oneDriveScopes,redirectUri:redirectUri(),codeChallenge:pkce.challenge,codeChallengeMethod:'S256',state,nonce,loginHint:process.env.ONEDRIVE_ACCOUNT_EMAIL,prompt:'select_account'});
}
export async function completeOneDrive(req,res,q,{clientFactory=microsoftClient,graphFactory=graphClient}={}){
  const cookie=await handoff(req,res),state=q.get('state');if(!/^[a-f\d]{64}$/.test(state||'')||cookie.state!==state||cookie.expiresAt<Date.now())throw new CmsError('연결 요청이 만료되었습니다. 관리자 화면에서 다시 연결해 주세요.',403);
  cookie.destroy();const key='cms/integrations/oauth/'+state+'.json',stored=await readJson(key);if(!stored.value?.sealed||stored.value.used)throw new CmsError('이미 사용했거나 만료된 연결 요청입니다.',403);
  const pending=await unsealPrivate(stored.value.sealed),credentials=await owner();if(!pending.verifier||pending.expiresAt<Date.now()||pending.ownerVersion!==credentials.value?.version)throw new CmsError('관리자 화면에서 다시 연결해 주세요.',403);
  await writeJson(key,{used:true,expiresAt:pending.expiresAt},stored.version);
  if(q.get('error'))throw new CmsError('Microsoft 계정 연결이 승인되지 않았습니다. 다시 연결할 수 있습니다.',403);
  const code=q.get('code');if(!code||code.length>4096)throw new CmsError('Microsoft 연결 응답을 확인해 주세요.',400);
  const client=clientFactory();let result;try{result=await client.acquireTokenByCode({code,codeVerifier:pending.verifier,scopes:oneDriveScopes,redirectUri:redirectUri()});}catch{throw new OneDriveError('authentication');}
  if(!result?.account?.homeAccountId||result.idTokenClaims?.nonce!==pending.nonce)throw new CmsError('Microsoft 연결 응답이 일치하지 않습니다. 다시 연결해 주세요.',403);
  if(result.account.username?.toLowerCase()!==process.env.ONEDRIVE_ACCOUNT_EMAIL.toLowerCase())throw new CmsError('지정한 Microsoft 계정으로 다시 연결해 주세요.',403);
  const previous=(await readJson('cms/integrations/onedrive.json')).value,graph=graphFactory(result.accessToken),target=previous?.account?.homeAccountId===result.account.homeAccountId&&previous?.target?previous.target:await graph.resolve(process.env.ONEDRIVE_TARGET_LINK,process.env.ONEDRIVE_FILE_NAME||'맨써컴퍼니_상담접수관리_양식.xlsx'),metadata=await graph.metadata(target),bytes=await graph.content(target);
  mergeInquiryWorkbook(bytes,[],{});
  // Verify the provider's conditional replacement behavior before enabling any
  // applicant-data transfers. The probe sends the existing bytes unchanged.
  let conditional=false;try{await graph.replace(target,bytes,'"maenswer-check-'+randomBytes(16).toString('hex')+'"');}catch(error){if(error.code==='conflict')conditional=true;else throw error;}
  if(!conditional)throw new CmsError('이 저장소에서 엑셀 변경 충돌 확인을 검증하지 못했습니다. 자동 저장을 시작하지 않았습니다.',409);
  await graph.replace(target,bytes,metadata.eTag);
  const cache=await sealPrivate({cache:client.getTokenCache().serialize()});
  await changeConnection(value=>{const rows=value.target?.driveId===target.driveId&&value.target?.itemId===target.itemId?value.rows||{}:{};Object.assign(value,{schemaVersion:1,connectionId:randomBytes(16).toString('hex'),enabled:true,cache,account:{username:result.account.username,homeAccountId:result.account.homeAccountId},target,requested:1,synced:0,rows,lastError:null,connectedAt:new Date().toISOString()});});
  return target;
}
export async function authorizedGraph(connection,{clientFactory=microsoftClient,graphFactory=graphClient}={}){const sealed=await unsealPrivate(connection.cache);if(!sealed.cache)throw new OneDriveError('authentication');const client=clientFactory(),cache=client.getTokenCache();cache.deserialize(sealed.cache);const account=await cache.getAccountByHomeId(connection.account?.homeAccountId);if(!account)throw new OneDriveError('authentication');let result;try{result=await client.acquireTokenSilent({account,scopes:oneDriveScopes});}catch{throw new OneDriveError('authentication');}return {graph:graphFactory(result.accessToken),sealedCache:await sealPrivate({cache:cache.serialize()})};}
export const oneDriveCallbackUri=redirectUri;
