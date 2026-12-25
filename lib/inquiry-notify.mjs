import {createHmac,randomBytes} from 'node:crypto';
export const smsConfigured=()=>Boolean(process.env.SOLAPI_API_KEY&&process.env.SOLAPI_API_SECRET&&process.env.SOLAPI_FROM&&process.env.INQUIRY_SMS_TO);
export async function notifyInquiry(){
  if(!smsConfigured())return 'not_configured';
  const date=new Date().toISOString(),salt=randomBytes(16).toString('hex');
  const signature=createHmac('sha256',process.env.SOLAPI_API_SECRET).update(date+salt).digest('hex');
  try{
    const response=await fetch('https://api.solapi.com/messages/v4/send',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`HMAC-SHA256 apiKey=${process.env.SOLAPI_API_KEY}, date=${date}, salt=${salt}, signature=${signature}`},body:JSON.stringify({message:{to:process.env.INQUIRY_SMS_TO.replace(/\D/g,''),from:process.env.SOLAPI_FROM.replace(/\D/g,''),type:'SMS',text:'맨써 새 상담 접수\nmaenswer.kr/admin/inquiries/'}}),signal:AbortSignal.timeout(8000)});
    return response.ok?'sent':'failed';
  }catch{return 'failed';}
}
