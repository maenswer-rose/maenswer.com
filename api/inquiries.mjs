import {createHash} from 'node:crypto';
import {CmsError,consumeLimit} from '../lib/cms-store.mjs';
import {sameOrigin,requireOwner,checkToken} from '../lib/cms-auth.mjs';
import {json,bodyJson,query,fail} from '../lib/cms-http.mjs';
import {createChallenge,verifyChallenge,normalizeInquiry,createInquiry,getInquiry,allInquiries,filterInquiries,updateInquiry,deleteInquiry,setSmsResult,purgeExpired,inquiriesCsv,inquiryCompleted} from '../lib/inquiry-model.mjs';
import {smsConfigured,notifyInquiry} from '../lib/inquiry-notify.mjs';
import {services,statuses} from '../public/assets/inquiry-schema.js';
import {oneDriveStatus,queueOneDriveSync} from '../lib/onedrive-sync.mjs';
import {exportInquiryWorkbook,readWorkbookBody,inquiryWorkbookName,inquiryWorkbookType} from '../lib/inquiry-export.mjs';

export default async function handler(req,res){
  try{
    const q=query(req),action=q.get('action')||'challenge';
    if(req.method==='GET'&&action==='challenge')return json(res,{challenge:createChallenge()});
    if(req.method==='GET'&&action==='cleanup'){
      const token=String(req.headers.authorization||'').replace(/^Bearer /,''),secret=process.env.CRON_SECRET;
      if(!secret||!checkToken(token,createHash('sha256').update(secret).digest('hex')))throw new CmsError('인증이 필요합니다.',401);
      const removed=await purgeExpired();await queueOneDriveSync();return json(res,{removed});
    }
    if(req.method==='POST'&&action==='submit'){
      try{sameOrigin(req);}catch{throw new CmsError('상담 신청 화면을 다시 열어 제출해 주세요.',403);}
      const body=await bodyJson(req,32000);
      if(body.website)throw new CmsError('신청 내용을 확인해 주세요.');
      const id=verifyChallenge(body.challenge),fields=normalizeInquiry(body.values);
      const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
      await consumeLimit('inquiry-ip:'+ip,12,3600000);await consumeLimit('inquiry-total',150,86400000);
      const saved=await createInquiry(id,fields);
      if(saved.created){const status=await notifyInquiry();try{await setSmsResult(id,status);}catch{console.error('Inquiry notification status could not be recorded');}}
      await queueOneDriveSync();
      return json(res,{accepted:true,id:saved.record.id,createdAt:saved.record.createdAt},saved.created?201:200);
    }
    await requireOwner(req,res,req.method==='POST',{contentType:action==='export-xlsx'?'application/octet-stream':'application/json'});
    if(['GET','POST'].includes(req.method)&&action==='export-xlsx'){
      const source=req.method==='POST'?await readWorkbookBody(req):undefined;
      const result=exportInquiryWorkbook(await allInquiries(),source);
      res.statusCode=200;res.setHeader('Content-Type',inquiryWorkbookType);res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Disposition',`attachment; filename="maenswer-consultation.xlsx"; filename*=UTF-8''${encodeURIComponent(inquiryWorkbookName)}`);res.setHeader('X-Inquiry-Added',String(result.added));
      return res.end(Buffer.from(result.bytes));
    }
    if(req.method==='GET'&&action==='status'){const oneDrive=await oneDriveStatus();return json(res,{smsConfigured:smsConfigured(),oneDriveConnected:oneDrive.connected,oneDrive,retention:'접수일로부터 1년'});}
    if(req.method==='GET'&&action==='detail')return json(res,{record:await getInquiry(q.get('id'))});
    if(req.method==='GET'&&(action==='list'||action==='export')){
      await purgeExpired();const all=await allInquiries(),filtered=filterInquiries(all,{service:q.get('service'),status:q.get('status'),search:q.get('search')});
      if(action==='export'){
        res.statusCode=200;res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Content-Disposition',`attachment; filename="maenswer-inquiries.csv"; filename*=UTF-8''${encodeURIComponent('맨써컴퍼니_상담접수.csv')}`);return res.end(inquiriesCsv(filtered));
      }
      const page=Math.max(1,Number(q.get('page'))||1),size=30;
      const items=filtered.slice((page-1)*size,page*size).map(r=>({id:r.id,createdAt:r.createdAt,revision:r.revision,status:r.status,assignee:r.assignee,completed:inquiryCompleted(r),name:r.fields.name,phone:r.fields.phone,company:r.fields.company,service:r.fields.service,message:r.fields.message.slice(0,100)}));
      return json(res,{items,total:filtered.length,page,pages:Math.max(1,Math.ceil(filtered.length/size)),counts:Object.fromEntries(statuses.map(s=>[s,all.filter(r=>r.status===s).length])),services,statuses});
    }
    if(req.method==='POST'&&(action==='save'||action==='delete')){
      const body=await bodyJson(req,32000);
      if(action==='save'){const record=await updateInquiry(body.id,body.revision,body.changes);await queueOneDriveSync();return json(res,{record});}
      const deleted=await deleteInquiry(body.id,body.revision);await queueOneDriveSync();return json(res,deleted);
    }
    throw new CmsError('지원하지 않는 요청입니다.',405);
  }catch(error){return fail(res,error);}
}
