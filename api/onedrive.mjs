import {CmsError} from '../lib/cms-store.mjs';
import {requireOwner} from '../lib/cms-auth.mjs';
import {json,query,fail} from '../lib/cms-http.mjs';
import {beginOneDrive,completeOneDrive} from '../lib/onedrive-auth.mjs';
import {changeConnection} from '../lib/onedrive-store.mjs';
import {oneDriveStatus,requestOneDriveSync,queueOneDriveSync} from '../lib/onedrive-sync.mjs';
export function makeOneDriveHandler(options={}){return async function handler(req,res){const q=query(req),action=q.get('action')||'status';try{
  if(req.method==='GET'&&action==='callback'){await completeOneDrive(req,res,q,options);await (options.enqueue||queueOneDriveSync)();res.statusCode=303;res.setHeader('Location','/admin/inquiries/?onedrive=connected');res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');return res.end();}
  const session=await requireOwner(req,res,req.method==='POST');
  if(req.method==='GET'&&action==='status')return json(res,await oneDriveStatus());
  if(req.method==='POST'&&action==='connect')return json(res,{url:await beginOneDrive(req,res,session,options)});
  if(req.method==='POST'&&action==='sync')return json(res,await requestOneDriveSync());
  if(req.method==='POST'&&action==='disconnect'){await changeConnection(value=>{Object.assign(value,{enabled:false,cache:null,connectionId:null,account:null,rows:{},lastError:null});});return json(res,{connected:false});}
  throw new CmsError('지원하지 않는 요청입니다.',405);
}catch(error){if(req.method==='GET'&&action==='callback'){res.statusCode=303;res.setHeader('Location','/admin/inquiries/?onedrive=denied');res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');return res.end();}return fail(res,error);}};}
export default makeOneDriveHandler();
