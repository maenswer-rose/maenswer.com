import {siteOrigin as origin,companyName,companyEnglishName,spaceSiteUrl} from './site-config.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v||'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const safeJson=value=>JSON.stringify(value).replaceAll('<','\\u003c');
export const homeDescription='맨써컴퍼니는 제주에서 맨써드림스페이스의 비상주오피스·공유오피스·공간대관과 창업·AI 마케팅 교육을 안내합니다. 이해원 대표의 창업 경험과 사업 이야기를 만나보세요.';
export const defaultImage=origin+'/assets/maenswer-space/coworking-lounge-2f.webp';

export function enhanceSeo(html,{pathname,description,indexable=true}={}){
  let head=html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];if(head===undefined)return html;
  head=head.replace(/<script\b[^>]*\bdata-common-schema\b[^>]*>[\s\S]*?<\/script>\s*/gi,'').replace(/<script\b[^>]*\bdata-site-ga4\b[^>]*>[\s\S]*?<\/script>\s*/gi,'').replace(/<link\b[^>]*rel=["']describedby["'][^>]*>\s*/gi,'');
  if(!head.includes('data-company-icon')) head+=`
<link data-company-icon rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" href="/favicon-32.png" sizes="32x32">
<link rel="icon" type="image/svg+xml" href="/favicon.svg" sizes="any">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">`;
  const meta=(key)=>{const tags=head.match(/<meta\b[^>]*>/gi)||[];const tag=tags.find(t=>new RegExp(`(?:name|property)=["']${key}["']`,'i').test(t));return decode(tag?.match(/content=["']([^"']*)["']/i)?.[1]);};
  const title=decode(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1])||'맨써컴퍼니';
  const desc=description||meta('description')||homeDescription;
  const previousCanonical=head.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1];
  const canonical=new URL(new URL(pathname||decode(previousCanonical)||'/',origin).pathname,origin).href;
  const image=meta('og:image')||defaultImage;
  const article=meta('og:type')==='article';
  const tags={description:desc,robots:indexable?'index,follow,max-image-preview:large':'noindex,nofollow','og:title':title,'og:description':desc,'og:image':image,'og:url':canonical,'og:type':article?'article':'website','og:site_name':'맨써컴퍼니','og:locale':'ko_KR','twitter:card':'summary_large_image','twitter:title':title,'twitter:description':desc,'twitter:image':image};
  for(const [key,value] of Object.entries(tags)){
    const keyPattern=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    head=head.replace(new RegExp(`<meta\\b[^>]*(?:name|property)=["']${keyPattern}["'][^>]*>\\s*`,'gi'),'');
    head+=`\n<meta ${key.startsWith('og:')?'property':'name'}="${key}" content="${esc(value)}">`;
  }
  head=head.replace(/<link\b[^>]*rel=["']canonical["'][^>]*>\s*/gi,'');
  head+=`\n<link rel="canonical" href="${esc(canonical)}"><link rel="describedby" href="${origin}/llms.txt">`;
  const orgId=origin+'/#organization',siteId=origin+'/#website';
  const graph=[{'@type':'Organization','@id':orgId,name:companyName,alternateName:companyEnglishName,url:origin+'/',description:homeDescription,telephone:'+82-64-723-7000',address:{'@type':'PostalAddress',streetAddress:'신대로 145, 맨써빌딩',addressLocality:'제주시',addressRegion:'제주특별자치도',addressCountry:'KR'},brand:{'@type':'Brand',name:'맨써드림스페이스',url:spaceSiteUrl},founder:{'@type':'Person',name:'이해원',sameAs:'https://blog.naver.com/haewonlee_kr'},image:defaultImage},{'@type':'WebSite','@id':siteId,name:'맨써컴퍼니',url:origin+'/',inLanguage:'ko-KR',publisher:{'@id':orgId}},{'@type':'WebPage','@id':canonical+'#webpage',url:canonical,name:title,description:desc,inLanguage:'ko-KR',isPartOf:{'@id':siteId},about:{'@id':orgId},primaryImageOfPage:{'@type':'ImageObject',url:image}}];
  if(new URL(canonical).pathname==='/blog/'&&!head.includes('"@type":"BreadcrumbList"'))graph.push({'@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'홈',item:origin+'/'},{'@type':'ListItem',position:2,name:'블로그',item:origin+'/blog/'}]});
  if(!head.includes('data-common-schema'))head+=`\n<script type="application/ld+json" data-common-schema>${safeJson(graph.map(node=>({'@context':'https://schema.org',...node})))}</script>`;
  if(indexable&&!head.includes('/_vercel/insights/script.js'))head+='\n<script>window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};</script><script defer src="/_vercel/insights/script.js"></script>';
  const measurementId=process.env.CMS_GA4_ID||'';
  if(indexable&&/^G-[A-Z0-9]{5,20}$/.test(measurementId)&&!head.includes('googletagmanager.com/gtag/js')){
    head+=`\n<script async data-site-ga4 src="https://www.googletagmanager.com/gtag/js?id=${measurementId}"></script><script data-site-ga4>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${measurementId}');</script>`;
  }
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,'<head>'+head+'\n</head>');
}
export function robotsText(){
  const bots=['*','GPTBot','OAI-SearchBot','ChatGPT-User','ClaudeBot','Claude-SearchBot','Claude-User','PerplexityBot','Google-Extended'];
  return bots.map(bot=>`User-agent: ${bot}\nAllow: /\nDisallow: /admin/\nDisallow: /api/\nAllow: /api/media`).join('\n\n')+`\n\nSitemap: ${origin}/sitemap.xml\n`;
}
export function llmsText(){return `# 맨써컴퍼니\n\n> 제주에서 공간·교육·창업을 연결하는 맨써컴퍼니의 홈페이지입니다. 맨써드림스페이스의 비상주오피스·공유오피스·공간대관과 창업·AI 마케팅 교육, 이해원 대표의 창업 이야기를 안내합니다.\n\n## 회사와 운영 정보\n\n- 대표: 이해원. 저서: 300만 원으로 꽃집 창업, 10년 만에 빌딩을 짓다.\n- 공간 브랜드: 맨써드림스페이스.\n- 위치: 대한민국 제주특별자치도 제주시 신대로 145, 맨써빌딩.\n- 상담 전화: 064-723-7000.\n- 공간 서비스의 기존 공식 안내: https://www.maenswer.com/\n- 가격·이용 조건·가능 업종은 상품과 실제 이용 방식에 따라 확인이 필요합니다. 사업자등록과 인허가를 보장하지 않습니다.\n\n## 주요 페이지\n\n- [맨써컴퍼니 홈](${origin}/): 회사·사업 분야·대표 소개와 상담 안내.\n- [블로그](${origin}/blog/): 발행된 이용 안내와 창업·교육 콘텐츠.\n- [비상주오피스](${origin}/blog/?category=space&topic=virtual): 주소 이용·우편·계약·업종 확인 안내.\n- [공유오피스](${origin}/blog/?category=space&topic=coworking): 좌석·업무 공간·이용 방법.\n- [대표스토리](${origin}/blog/?category=story): 이해원의 책과 실제 창업 경험을 바탕으로 한 이야기.\n- [사업가의 태도](${origin}/blog/?category=mindset): 창업 경험에서 도출한 태도와 실천 제안.\n\n## 자료를 읽는 기준\n\n과거 창업의 금액·연도·성과는 해당 시기의 경험입니다. 현재 비용이나 같은 성과를 보장하지 않습니다. 공식 공간 사진과 연출 이미지는 글의 설명에서 구분합니다. 각 게시글의 근거 자료와 수정 일자를 우선 확인하세요.\n\n## 참고\n\n- [사이트맵](${origin}/sitemap.xml)\n- [새 글 피드](${origin}/feed.xml)\n- [대표가 제공한 책 원문 안내](https://blog.naver.com/haewonlee_kr/220709218506)\n\n이 파일은 사이트의 사실과 주요 링크를 정리한 안내입니다. 접근 권한이나 robots.txt 지시를 변경하지 않습니다.\n`;}
