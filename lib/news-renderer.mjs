import {enhanceSeo} from './seo.mjs';
import {initialNews,newsBoards,faqMetadata,orderNews,categoryLabel,newsUrl} from './news-model.mjs';

export const newsPages=[
  {slug:'notices',title:'공지사항',description:'운영시간·휴무·서비스 변경 등 맨써컴퍼니의 새로운 운영 안내를 확인하세요.'},
  {slug:'faq',title:'자주 묻는 질문',description:'공유오피스·비상주 서비스의 사업자등록, 비용, 계약, 우편 관리와 공간 이용 질문을 확인하세요.'},
  {slug:'events',title:'교육·행사 안내',description:'맨써컴퍼니의 강의·특강·행사 모집과 마감 소식을 확인하세요.'}
];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeJson=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const paragraphs=post=>post.body.split(/\n\s*\n/).filter(Boolean);
const bodyHtml=post=>paragraphs(post).map(p=>`<p>${esc(p)}</p>`).join('');
const date=iso=>iso?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso)).replaceAll('-','.'):'';
const pin=post=>post.pinned?'<span class="news-pinned">중요 공지 · 상단 고정</span>':'';
export const kakaoChannel='https://pf.kakao.com/_xaIexjxb';
function help(){return `<aside class="news-help" aria-label="이용 상담"><div><h2>궁금한 점이 있으신가요?</h2><p>전화 또는 카카오채널로 문의해 주세요.</p></div><div class="news-contact-actions"><a class="button primary" href="tel:0647237000">전화 상담</a><a class="button secondary" href="${kakaoChannel}" target="_blank" rel="noopener noreferrer">카카오채널 문의 ↗</a></div></aside>`;}
function faqContent(data,posts){
  const items=orderNews(posts,'faq'),board=newsBoards.find(b=>b.id==='faq');
  const counts=board.categories.map(c=>({...c,count:items.filter(i=>i.category===c.id).length}));
  const labels=counts.filter(c=>c.count).map(c=>`${c.label} ${c.count}개`).join(' · ');
  return `<section class="news-faq" aria-labelledby="faq-heading"><div class="faq-intro"><div><h2 id="faq-heading">중요한 질문부터 확인해 보세요</h2><p class="news-note">${esc(labels||'등록된 질문이 없습니다.')}</p></div><span class="faq-reviewed">최초 자료 확인 ${esc(faqMetadata.reviewedAt.replaceAll('-','.'))}</span></div><p class="news-note faq-ranking-note">${esc(faqMetadata.rankingBasis)}</p><div class="faq-tools" id="faq-tools" hidden><div class="faq-filters" role="group" aria-label="서비스별 질문 선택"><button type="button" data-faq-filter="all" aria-pressed="true">전체 <span>${items.length}</span></button>${counts.filter(c=>c.count).map(c=>`<button type="button" data-faq-filter="${c.id}" aria-pressed="false">${c.label} <span>${c.count}</span></button>`).join('')}</div><label class="faq-search" for="faq-search"><span>질문 검색</span><input type="search" id="faq-search" placeholder="사업자등록, 비용, 주차 등" autocomplete="off" aria-controls="faq-items"></label><p class="faq-results" id="faq-results" role="status" aria-live="polite">${items.length}개 질문 · 중요도순</p></div><div id="faq-items">${items.map((item,index)=>{
    const sources=(item.sources||[]).map(source=>`<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)} ↗</a></li>`).join('');
    const guide=item.guideSlug&&data.posts.some(p=>p.slug===item.guideSlug&&p.status==='published')?`<a class="text-link" href="/blog/${esc(item.guideSlug)}/">관련 이용 안내 자세히 보기</a>`:'';
    const inquiry=item.category==='virtual'?'비상주오피스':'공유오피스';
    return `<details class="faq-item" id="faq-${esc(item.id)}" data-faq-category="${esc(item.category)}" data-faq-search="${esc([item.title,item.body,item.keywords||''].join(' '))}"><summary><span class="faq-order" aria-label="중요도 ${index+1}순위">${String(index+1).padStart(2,'0')}</span><span class="faq-question"><span class="faq-category">${esc(categoryLabel(item))}</span><span class="faq-title">${esc(item.title)}</span></span><span class="faq-icon" aria-hidden="true"></span></summary><div class="faq-answer">${bodyHtml(item)}<div class="faq-answer-actions">${guide}<a class="text-link" href="/?inquiry=${encodeURIComponent(inquiry)}#contact">이용 상담 안내</a><a class="text-link" href="${kakaoChannel}" target="_blank" rel="noopener noreferrer">카카오채널 문의 ↗</a></div>${sources?`<ul class="faq-sources" aria-label="답변 참고 자료">${sources}</ul>`:''}</div></details>`;
  }).join('')}</div><p class="faq-no-results" id="faq-no-results" hidden>조건에 맞는 질문이 없습니다. 다른 검색어를 입력하거나 전체 질문을 선택해 주세요.</p></section>`;
}
function listing(page,posts){
  const items=orderNews(posts,page.slug),board=newsBoards.find(b=>b.id===page.slug);
  if(!items.length)return `<section class="news-empty" aria-labelledby="empty-heading"><span class="news-empty-mark" aria-hidden="true">${page.slug==='notices'?'알림':'모집'}</span><h2 id="empty-heading">등록된 ${page.slug==='notices'?'공지사항이':'교육·행사 안내가'} 없습니다.</h2><p>${page.description}</p></section>`;
  const categories=board.categories.map(c=>({...c,count:items.filter(p=>p.category===c.id).length})).filter(c=>c.count);
  return `<section aria-label="${page.title} 목록" data-news-list data-news-order="${page.slug==='notices'?' · 중요 공지 우선':''}"><div class="news-list-tools" hidden><div class="faq-filters" role="group" aria-label="카테고리 선택"><button type="button" data-news-filter="all" aria-pressed="true">전체 <span>${items.length}</span></button>${categories.map(c=>`<button type="button" data-news-filter="${c.id}" aria-pressed="false">${c.label} <span>${c.count}</span></button>`).join('')}</div><label class="faq-search" for="news-search"><span>글 검색</span><input type="search" id="news-search" placeholder="제목이나 내용으로 검색" aria-controls="news-list-items"></label><p class="faq-results" data-news-count role="status" aria-live="polite">${items.length}개의 글</p></div><div class="news-list-items" id="news-list-items">${items.map(post=>`<article class="news-post-card${post.pinned?' is-pinned':''}" data-news-category="${post.category}" data-news-search="${esc(post.title+' '+post.body)}"><div class="news-post-meta">${pin(post)}<span>${esc(categoryLabel(post))}</span><time datetime="${esc(post.publishedAt)}">${date(post.publishedAt)}</time></div><h2><a href="${newsUrl(post)}">${esc(post.title)}</a></h2><p>${esc(post.body.slice(0,140))}${post.body.length>140?'…':''}</p><a class="text-link" href="${newsUrl(post)}">내용 보기</a></article>`).join('')}</div><p class="faq-no-results" data-news-empty hidden>조건에 맞는 글이 없습니다. 다른 검색어나 카테고리를 선택해 주세요.</p></section>`;
}
export function renderNewsPages(home,data,{posts=initialNews,preview=false}={}){
  const header=home.match(/<header\b[\s\S]*?<\/header>/)?.[0].replaceAll('href="#main"','href="/"');
  const footer=home.match(/<footer\b[\s\S]*?<\/footer>/)?.[0].replaceAll('href="#main"','href="/"');
  if(!header||!footer)throw Error('Shared header or footer is missing.');
  const pages=new Map();
  function shell(page,post){
    const pathname=post?newsUrl(post):`/news/${page.slug}/`,title=post?.title||page.title;
    const description=post?post.body.replace(/\s+/g,' ').slice(0,160):page.description;
    const tabs=`<nav class="news-tabs" aria-label="소식·안내 하위 메뉴">${newsPages.map(p=>`<a href="/news/${p.slug}/"${p.slug===page.slug?' aria-current="page"':''}>${p.title}</a>`).join('')}</nav>`;
    const article=post?`<article class="news-article"><div class="news-post-meta">${pin(post)}<span>${esc(categoryLabel(post))}</span><time datetime="${esc(post.publishedAt||post.updatedAt)}">${date(post.publishedAt||post.updatedAt)}</time>${post.updatedAt!==post.publishedAt?`<span>수정 ${date(post.updatedAt)}</span>`:''}</div><div class="news-article-body">${bodyHtml(post)}</div><a class="text-link" href="/news/${page.slug}/">${page.title} 목록으로</a></article>`:page.slug==='faq'?faqContent(data,posts):listing(page,posts);
    let html=`<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#fffaf4"><title>${esc(title)} | 소식·안내 | 맨써컴퍼니</title><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/news.css"></head><body><a class="skip" href="#main">본문 바로가기</a>${header}<main id="main" class="news-main container"><nav class="news-breadcrumb" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="/news/${page.slug}/">${page.title}</a>${post?`<span aria-hidden="true">/</span><span aria-current="page">글 보기</span>`:''}</nav><div class="news-heading"><p class="eyebrow">소식·안내${post?' · '+page.title:''}</p><h1>${esc(title)}</h1>${post?'':`<p>${esc(description)}</p>`}</div>${tabs}${article}${help()}</main>${footer}<script src="/assets/navigation.js"></script><script src="/assets/editor-link.js"></script>${page.slug==='faq'?'<script src="/assets/faq.js"></script>':'<script src="/assets/news-list.js"></script>'}</body></html>`;
    html=enhanceSeo(html,{pathname,description,indexable:!preview});
    if(page.slug==='faq'){
      const schema={'@context':'https://schema.org','@type':'FAQPage',inLanguage:'ko-KR',url:'https://maenswercom.vercel.app/news/faq/',mainEntity:orderNews(posts,'faq').map(item=>({'@type':'Question',name:item.title,acceptedAnswer:{'@type':'Answer',text:item.body}}))};
      html=html.replace('</head>',`<script type="application/ld+json" data-faq-schema>${safeJson(schema)}</script></head>`);
    }
    const breadcrumb={'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'홈',item:'https://maenswercom.vercel.app/'},{'@type':'ListItem',position:2,name:page.title,item:'https://maenswercom.vercel.app/news/'+page.slug+'/'},...(post?[{'@type':'ListItem',position:3,name:post.title,item:'https://maenswercom.vercel.app'+pathname}]:[])]};
    return html.replace('</head>',`<script type="application/ld+json">${safeJson(breadcrumb)}</script></head>`);
  }
  for(const page of newsPages){
    pages.set(`news/${page.slug}/index.html`,shell(page));
    for(const post of orderNews(posts,page.slug))if(page.slug!=='faq')pages.set(`news/${page.slug}/${post.id}/index.html`,shell(page,post));
  }
  return pages;
}
