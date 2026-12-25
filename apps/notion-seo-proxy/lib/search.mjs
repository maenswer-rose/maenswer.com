import {load} from 'cheerio';
import {readOrigin,OFFICIAL_ORIGIN,ROOT_PAGE} from './origin.mjs';
import {pageProps,recordValue} from './html.mjs';

export const PRIMARY_PAGES=[
  ['/',ROOT_PAGE,'맨써드림스페이스 홈'],
  ['/22b7f2e5-c6ad-819e-a798-f8420c69d9a3','22b7f2e5-c6ad-819e-a798-f8420c69d9a3','회사소개'],
  ['/22b7f2e5-c6ad-8154-b4af-d1c111714b19','22b7f2e5-c6ad-8154-b4af-d1c111714b19','공간대여'],
  ['/22b7f2e5-c6ad-8140-bfde-e4cc71f08054','22b7f2e5-c6ad-8140-bfde-e4cc71f08054','공유오피스'],
  ['/22b7f2e5-c6ad-81ff-b396-c68d161d210c','22b7f2e5-c6ad-81ff-b396-c68d161d210c','비상주오피스'],
  ['/22b7f2e5-c6ad-8196-99ed-c59a8e85b584','22b7f2e5-c6ad-8196-99ed-c59a8e85b584','이용안내'],
];
export const AI_AGENTS=['GPTBot','OAI-SearchBot','ChatGPT-User','ClaudeBot','Claude-SearchBot','Claude-User','PerplexityBot','Perplexity-User','Google-Extended','GoogleOther','Applebot-Extended','CCBot'];
export function augmentRobots(text,origin) {
  const groups=[];let current=null;let lastWasAgent=false;
  for(const raw of text.replace(/\r/g,'').split('\n')) {
    const line=raw.replace(/#.*/,'').trim();
    const match=line.match(/^User-agent\s*:\s*(.+)$/i);
    if(match) {if(!current||!lastWasAgent){current={agents:[],rules:[]};groups.push(current);}current.agents.push(match[1].trim());lastWasAgent=true;}
    else if(line) {lastWasAgent=false;if(current&&/^(Allow|Disallow|Crawl-delay)\s*:/i.test(line))current.rules.push(line);}
  }
  const wildcard=groups.find(g=>g.agents.includes('*'));
  if(!wildcard) throw new Error('ROBOTS_WILDCARD_MISSING');
  const names=new Set(groups.flatMap(g=>g.agents.map(a=>a.toLowerCase())));
  // Mirror the site's existing public restrictions rather than granting any
  // wider path permissions to AI agents than to the wildcard crawler group.
  const additions=AI_AGENTS.filter(name=>!names.has(name.toLowerCase())).map(name=>`User-agent: ${name}\n${wildcard.rules.join('\n')}`);
  const original=text.replace(/^Sitemap\s*:.*$/gim,'').trim();
  return `${original}\n\n${additions.join('\n\n')}\n\nSitemap: ${origin}/sitemap.xml\n`;
}
export function llmsText(origin) {
  return `# 맨써드림스페이스 | Maenswer Dream Space\n\n> 제주 제주시 연동의 공유오피스·비상주오피스·회의실·교육장·공간대관을 안내하는 맨써드림스페이스 공식 홈페이지입니다. 운영사는 맨써컴퍼니입니다.\n\n## 공식 정보\n\n- 주소: 제주특별자치도 제주시 신대로 145, 맨써빌딩\n- 대표 전화: 064-723-7000\n- 홈페이지: ${origin}/\n- 서비스: 공유오피스, 비상주오피스, 회의실, 강의·세미나 공간, 공간대관, 창업·AI 마케팅 교육 안내\n- 예약·이용 가능 여부와 현재 요금은 각 서비스 페이지와 공식 상담을 통해 확인합니다.\n\n## 주요 페이지\n\n${PRIMARY_PAGES.map(([path,,title])=>`- [${title}](${origin}${path}): ${title}의 공식 안내`).join('\n')}\n\n## 공식 문의 채널\n\n- [카카오톡 채널](https://pf.kakao.com/_xaIexjxb)\n- [네이버 블로그](https://blog.naver.com/maenswer)\n- [인스타그램](https://www.instagram.com/maenswer_dream_space/)\n\n## 검색 안내\n\n- [사이트맵](${origin}/sitemap.xml)\n- [검색로봇 접근 규칙](${origin}/robots.txt)\n- 날짜가 지난 행사나 프로모션은 현재 판매 조건으로 해석하지 않습니다.\n`;
}
export function validModified(value) {
  const timestamp=typeof value==='number'?value:Date.parse(value);
  return Number.isFinite(timestamp)&&timestamp>946684800000&&timestamp<=Date.now()+60000?new Date(timestamp).toISOString():null;
}
const escapeXml=value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function renderSitemap(entries,origin) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(e=>`  <url><loc>${escapeXml(origin+e.path)}</loc>${e.lastmod?`<lastmod>${escapeXml(e.lastmod)}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`;
}
export async function buildSitemap(origin) {
  const [sitemap,root]=await Promise.all([readOrigin('/sitemap.xml'),readOrigin('/')]);
  if(root.status!==200||sitemap.status!==200)throw new Error('SITEMAP_ORIGIN_UNAVAILABLE');
  const rootProps=pageProps(root.body.toString('utf8'));
  const records=rootProps.recordMap?.block||{};
  const xml=load(sitemap.body.toString('utf8'),{xml:true});
  const paths=new Map(PRIMARY_PAGES.map(([path,id])=>[path,id]));
  for(const e of xml('url > loc').toArray()) {
    try {
      const u=new URL(xml(e).text());
      if(u.origin!==OFFICIAL_ORIGIN&&u.origin!=='https://maenswer.com')continue;
      const path=u.pathname.replace(/\/$/,'')||'/';
      if(path===`/${ROOT_PAGE}`||path===`/${ROOT_PAGE.replace(/-/g,'')}`)continue;
      if(!/^\/(?:[a-z0-9_-]|%[a-f0-9]{2})*$/i.test(path))continue;
      const uuid=path.match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i)?.[1];
      paths.set(path,uuid||null);
    } catch {}
  }
  // The upstream sitemap already defines publication. Never enumerate unrelated
  // recordMap pages or use private workspace pages to expand the sitemap.
  if(paths.size>300)throw new Error('SITEMAP_TOO_LARGE');
  const entries=[...paths].map(([path,id])=>({path,id,lastmod:validModified(recordValue(records[id])?.last_edited_time)}));
  const queue=entries.filter(e=>!e.lastmod);
  const deadline=Date.now()+22000;
  await Promise.all(Array.from({length:Math.min(4,queue.length)},async()=>{
    while(queue.length&&Date.now()<deadline){const entry=queue.shift();try{
      const response=await readOrigin(entry.path);
      if(response.status!==200){entry.omit=true;continue;}
      const html=response.body.toString('utf8');
      const $=load(html);
      if(/noindex/i.test($('meta[name="robots"]').attr('content')||'')||/noindex/i.test(response.headers['x-robots-tag']||'')){entry.omit=true;continue;}
      const p=pageProps(html);const block=recordValue(p.recordMap?.block?.[p.pageID]);
      entry.lastmod=validModified(block?.last_edited_time);
    }catch{ /* Keep existing published URLs, but never invent a lastmod. */ }}
  }));
  return renderSitemap(entries.filter(e=>!e.omit),origin);
}
