import fs from 'node:fs';
import path from 'node:path';
import {validateSpacePhotos} from './validate-space-photos.mjs';

const root=path.resolve(import.meta.dirname,'..'), dist=path.join(root,'public');
const data=JSON.parse(fs.readFileSync(path.join(root,'content/blog-posts.json'),'utf8'));
const base=(data.siteUrl||'https://maenswercom.vercel.app').replace(/\/$/,'');
const published=post=>post.status==='published';
const posts=[...data.posts].sort((a,b)=>Number(published(b))-Number(published(a)));
const live=posts.filter(published), drafts=posts.filter(post=>!published(post));
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const absolute=url=>new URL(url,base+'/').href;
const url=post=>`/blog/${post.slug}/`;
const categoryUrl=(category,topic)=>'/blog/?'+new URLSearchParams({category,...(topic?{topic}:{})});
const categoryById=new Map(data.categories.map(c=>[c.id,c]));
const homePath=path.join(dist,'index.html');
let home=fs.readFileSync(homePath,'utf8');
validateSpacePhotos({root,data,home});

const slugs=new Set(), titles=new Set();
for(const post of posts){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)||slugs.has(post.slug)||titles.has(post.title))throw Error('Duplicate or invalid article: '+post.slug);
  slugs.add(post.slug);titles.add(post.title);
  const category=categoryById.get(post.category);
  if(!category?.topics.some(t=>t.id===post.topic))throw Error(post.slug+': unknown category or topic.');
  if(!Array.isArray(post.images)) { if(published(post))throw Error(post.slug+': published images are missing.'); continue; }
  const expected=new Set(['hero',...post.sections.map(s=>s.id)]), seen=new Set();
  const imageSources=new Set();
  for(const image of post.images){
    if(!expected.has(image.placement))throw Error(post.slug+': unknown image placement.');
    seen.add(image.placement);
    if(imageSources.has(image.src))throw Error(post.slug+': duplicate image within the article.');
    imageSources.add(image.src);
    if(typeof image.src!=='string'||!(image.src.startsWith(`/assets/blog/${post.slug}/`)||(image.sourcePhotoId&&image.src.startsWith('/assets/maenswer-space/')))||image.src.includes('..'))throw Error(post.slug+': invalid image path.');
    if(!fs.existsSync(path.join(dist,image.src.slice(1))))throw Error(post.slug+': missing image '+image.src);
    if(!image.alt?.trim()||!image.caption?.trim()||!image.disclosure?.trim()||!['photo','card','cover'].includes(image.kind))throw Error(post.slug+': image explanation or type missing.');
    if(!Number.isInteger(image.width)||!Number.isInteger(image.height)||image.width<1||image.height<1)throw Error(post.slug+': missing image dimensions.');
  }
  if(seen.size!==expected.size||post.images.filter(i=>i.placement==='hero').length!==1)throw Error(post.slug+': each section and the introduction need an image.');
  if(published(post)){
    if(post.images.filter(i=>i.kind==='photo').length<5||post.images.filter(i=>i.kind==='card').length<5)throw Error(post.slug+': five actual photographs and five infographics are required.');
    if(new Set(post.images.filter(i=>i.kind==='photo').map(i=>i.sourcePhotoId)).size<5)throw Error(post.slug+': use five different actual photographs.');
    if(post.tags?.length!==5||new Set(post.tags).size!==5||post.tags.some(t=>typeof t!=='string'||!/^[가-힣a-zA-Z0-9]+$/.test(t)))throw Error(post.slug+': five distinct relevant tags are required.');
    if(!post.datePublished||!post.dateModified||Number.isNaN(Date.parse(post.datePublished))||Number.isNaN(Date.parse(post.dateModified))||!Array.isArray(post.sources)||post.sources.length<2)throw Error(post.slug+': publication dates or evidence missing.');
    if(post.sections.some(s=>s.refs?.some(n=>!Number.isInteger(n)||n<1||n>post.sources.length)))throw Error(post.slug+': source reference is missing.');
  }else if(post.images.length!==5)throw Error(post.slug+': preserve the five existing draft images.');
}

const count=(category,topic)=>live.filter(p=>p.category===category&&(!topic||p.topic===topic)).length;
const filters='<div class="blog-filters" aria-label="블로그 분야 선택"><button class="filter" type="button" data-filter="all" aria-pressed="true">전체</button>'+data.categories.map(c=>`<button class="filter" type="button" data-filter="${esc(c.id)}" aria-pressed="false">${esc(c.label)}</button>`).join('')+'</div>';
home=home.replace(/<div class="blog-filters"[^>]*>[\s\S]*?<\/div>/,filters)
  .replace(/(?:첫 \d+편의 작성 초안입니다\.|발행 글 \d+편과 작성 초안 \d+편입니다\.)/,`발행 글 ${live.length}편과 작성 초안 ${drafts.length}편입니다.`)
  .replace(/(<span class="blog-count" id="blog-count" aria-live="polite">)전체 \d+편(<\/span>)/,`$1전체 ${posts.length}편$2`);
fs.writeFileSync(homePath,home);
const navigationPath=path.join(dist,'assets/navigation.js');
let navigation=fs.readFileSync(navigationPath,'utf8');
const menusMatch=navigation.match(/^const menus=(.*);$/m);
if(!menusMatch)throw Error('Shared navigation is missing.');
const menus=JSON.parse(menusMatch[1]),blogMenu=menus.find(m=>m.label==='블로그');
blogMenu.items=[['전체 글','/blog/','카테고리와 검색으로 찾아보기'],...data.categories.map(c=>[c.label,'/blog/?category='+c.id,c.description])];
fs.writeFileSync(navigationPath,navigation.replace(menusMatch[0],'const menus='+JSON.stringify(menus)+';'));
const header=home.match(/<header\b[\s\S]*?<\/header>/)[0].replaceAll('href="#main"','href="/"');
const footer=home.match(/<footer\b[\s\S]*?<\/footer>/)[0].replaceAll('href="#main"','href="/"').replace('맨써컴퍼니 홈페이지 미리보기','맨써컴퍼니 블로그');
const chevron='<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const status=post=>published(post)?'<span class="published-pill">이용 안내</span>':'<span class="draft-pill">작성 초안</span>';
const date=iso=>iso.slice(0,10).replaceAll('-','.');
const picture=c=>`<svg viewBox="${esc(c.crop)}" aria-hidden="true"><image href="/assets/maenswer-reference.webp" width="1024" height="1536"/></svg>`;
function cover(post){const image=post.thumbnail||post.images?.find(i=>i.placement==='hero');return image?`<img src="${esc(image.src)}" width="${image.width}" height="${image.height}" alt="${esc(image.alt)}" loading="lazy" decoding="async">`:picture(categoryById.get(post.category));}
function figure(image,hero=false){
  const source=image.sourcePage?` · <a href="${esc(image.sourcePage)}" target="_blank" rel="noopener noreferrer">사진 출처</a>`:'';
  return `<figure class="article-figure article-figure--${esc(image.kind)}${hero?' article-figure--hero':''}"><a class="article-image-link" href="${esc(image.src)}" target="_blank" rel="noopener" aria-label="${esc(image.alt)} — 새 창에서 크게 보기"><img src="${esc(image.src)}" width="${image.width}" height="${image.height}" alt="${esc(image.alt)}" loading="${hero?'eager':'lazy'}" decoding="async"${hero?' fetchpriority="high"':''}></a><figcaption><span>${esc(image.caption)}</span><small>${esc(image.disclosure)}${source} · 이미지를 누르면 크게 볼 수 있습니다</small></figcaption></figure>`;
}
function structured(post){
  const canonical=absolute(url(post)),hero=post.thumbnail||post.images.find(i=>i.placement==='hero');
  return [{ '@context':'https://schema.org','@type':'BlogPosting',headline:post.title,description:post.description,inLanguage:'ko-KR',mainEntityOfPage:canonical,url:canonical,datePublished:post.datePublished,dateModified:post.dateModified,author:{'@type':'Organization',name:'맨써컴퍼니',url:base+'/'},publisher:{'@type':'Organization',name:'맨써컴퍼니',url:'https://www.maenswer.com/'},image:[absolute(hero.src)],articleSection:categoryById.get(post.category).label,keywords:post.tags.join(', '),isAccessibleForFree:true},
    {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{ '@type':'ListItem',position:1,name:'홈',item:base+'/'},{'@type':'ListItem',position:2,name:'블로그',item:absolute('/blog/')},{'@type':'ListItem',position:3,name:post.title,item:canonical}]}];
}
function shell(title,description,main,page,post){
  const indexable=post?published(post):live.length>0,canonical=absolute(post?url(post):'/blog/');
  const hero=post?.thumbnail||post?.images?.find(i=>i.placement==='hero');
  const extra=hero?`<meta property="og:image" content="${esc(absolute(hero.src))}"><meta property="og:image:width" content="${hero.width}"><meta property="og:image:height" content="${hero.height}"><meta property="og:image:alt" content="${esc(hero.alt)}"><meta name="twitter:card" content="summary_large_image">`:'';
  const ld=indexable?(post?structured(post):[{'@context':'https://schema.org','@type':'CollectionPage',name:'맨써컴퍼니 블로그',url:canonical,inLanguage:'ko-KR',mainEntity:{'@type':'ItemList',itemListElement:live.map((p,i)=>({'@type':'ListItem',position:i+1,name:p.title,url:absolute(url(p))}))}}]):[];
  return `<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="${indexable?'index,follow,max-image-preview:large':'noindex,follow'}"><meta name="theme-color" content="#fffaf4"><meta name="description" content="${esc(description)}"><title>${esc(title)} | 맨써컴퍼니</title><link rel="canonical" href="${esc(canonical)}"><meta property="og:type" content="${post?'article':'website'}"><meta property="og:locale" content="ko_KR"><meta property="og:site_name" content="맨써컴퍼니"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">${extra}<link rel="alternate" type="application/rss+xml" title="맨써컴퍼니 블로그 새 글" href="/feed.xml"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/blog.css">${ld.length?`<script type="application/ld+json">${json(ld)}</script>`:''}</head>\n<body data-blog-page="${page}"><a class="skip" href="#main">본문 바로가기</a>${header}<main id="main">${main}</main>${footer}<script src="/assets/blog-data.js"></script><script src="/assets/navigation.js"></script><script src="/assets/blog.js"></script></body></html>`;
}
function categoriesSidebar(){
  const groups=data.categories.map(c=>`<div class="category-group"><div class="category-row"><a class="category-link" data-category-link="${c.id}" href="${esc(categoryUrl(c.id))}"><span>${esc(c.label)}</span><span class="category-count" aria-label="${count(c.id)}편">${count(c.id)}</span></a><button class="category-toggle" type="button" data-category-toggle="${c.id}" aria-label="${esc(c.label)} 하위 주제 펼치기" aria-expanded="false" aria-controls="topics-${c.id}">${chevron}</button></div><div class="subcategory-list" id="topics-${c.id}" hidden>${c.topics.map(t=>`<a class="subcategory-link" data-subcategory-link="${t.id}" href="${esc(categoryUrl(c.id,t.id))}"><span>${esc(t.label)}</span><span class="category-count">${count(c.id,t.id)}</span></a>`).join('')}</div></div>`).join('');
  return `<aside class="blog-sidebar" data-open="false" aria-label="블로그 주제별 카테고리"><button class="blog-sidebar-toggle" type="button" aria-expanded="false" aria-controls="category-sidebar">주제별 카테고리<span class="current-label" id="mobile-category-label">전체 글</span>${chevron}</button><div class="sidebar-shell" id="category-sidebar"><h2 class="sidebar-title">주제별로 찾아보기</h2><p class="sidebar-caption">지금 필요한 정보부터 살펴보세요.</p><a class="category-all is-current" data-category-link="all" href="/blog/"><span>전체 글</span><span class="category-count">${live.length}</span></a><nav class="category-nav" aria-label="블로그 카테고리">${groups}</nav><div class="sidebar-footer"><p>어떤 서비스가 필요한지<br>함께 정리해 드립니다.</p><a href="/#contact">맨써에 상담 문의</a></div></div></aside>`;
}
function card(post){
  const c=categoryById.get(post.category),t=c.topics.find(t=>t.id===post.topic),search=[post.title,post.description,c.label,t.label,...(post.tags||[])].join(' ');
  return `<article class="post-card post-card--compact" data-slug="${esc(post.slug)}" data-category="${post.category}" data-topic="${post.topic}" data-search="${esc(search)}"><div class="post-card-media"><a class="post-card-image post-card-image--photo" href="${url(post)}" tabindex="-1">${cover(post)}</a></div><div class="post-card-body"><div class="post-card-meta"><span>${esc(t.label)}</span></div><h3><a href="${url(post)}">${esc(post.title)}</a></h3><time class="post-card-date" datetime="${esc(post.datePublished)}">${date(post.datePublished)}</time></div></article>`;
}
function titleList(){
  const rows=live.map((post,i)=>`<tr class="published-title-row" data-slug="${esc(post.slug)}"${i>=10?' hidden':''}><td><a href="${url(post)}">${esc(post.title)}</a></td><td class="published-title-date"><time datetime="${esc(post.datePublished)}">${date(post.datePublished)}</time></td></tr>`).join('');
  const pages=Array.from({length:Math.ceil(live.length/10)},(_,i)=>`<button type="button" data-list-page="${i+1}" aria-label="제목 목록 ${i+1}페이지"${i===0?' aria-current="page"':''}>${i+1}</button>`).join('');
  return `<section class="published-list" id="published-list" aria-labelledby="published-list-heading"${live.length?'':' hidden'}><div class="published-list-header"><h3 id="published-list-heading"><span id="published-list-label">전체 글</span><span class="published-list-total" id="published-list-total">${live.length}개의 글</span></h3><button class="published-list-toggle" id="published-list-toggle" type="button" aria-expanded="true" aria-controls="published-list-body"><span id="published-list-toggle-label">목록닫기</span>${chevron}</button></div><div id="published-list-body"><table class="published-title-table"><caption class="visually-hidden">선택한 주제의 발행 글 제목과 작성일</caption><thead><tr><th scope="col">글 제목</th><th scope="col">작성일</th></tr></thead><tbody id="published-title-rows">${rows}</tbody></table><div class="published-list-footer"><p id="published-list-range" role="status" aria-live="polite">1–${Math.min(10,live.length)} / ${live.length}편</p><nav class="published-list-pages" id="published-list-pages" aria-label="제목 목록 페이지">${pages}</nav><label class="published-list-size" for="published-list-size"><span class="visually-hidden">제목 목록 줄 수</span><select id="published-list-size" aria-controls="published-title-rows">${[5,10,15,20,30].map(n=>`<option value="${n}"${n===10?' selected':''}>${n}줄 보기</option>`).join('')}</select></label></div></div></section>`;
}
const list=`<section class="blog-masthead"><div class="container"><nav class="breadcrumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><span aria-current="page">블로그</span></nav><p class="eyebrow">맨써컴퍼니 블로그</p><h1>작은 사업을 키우는<br>경험과 배움의 기록.</h1><p class="intro">공유오피스와 비상주오피스를 선택할 때 필요한 질문부터,<br>인공지능(AI) 마케팅·창업·꽃의 이야기까지 살펴보세요.</p></div></section><div class="container blog-layout">${categoriesSidebar()}<section class="posts-column" aria-labelledby="list-heading"><div class="posts-toolbar"><h2 id="list-heading">전체 글</h2><form class="post-search" id="post-search-form" method="get" action="/blog/" role="search"><label class="visually-hidden" for="blog-search">블로그 글 검색</label><input type="hidden" name="category" id="search-category" value="all"><input type="hidden" name="topic" id="search-topic" disabled><input type="search" name="q" id="blog-search" placeholder="제목·주제·태그로 검색" autocomplete="off"><button type="submit">검색</button></form></div><div class="results-line"><p id="result-count" role="status" aria-live="polite">전체 글 ${live.length}편</p><button class="search-reset" id="search-reset" type="button" hidden>검색 지우기</button><span class="published-note">발행된 글을 주제별로 살펴보세요.</span></div>${titleList()}<div class="thumbnail-list-heading" id="thumbnail-list-heading"><h3>썸네일로 살펴보기</h3><p>사진이나 제목을 누르면 글로 이동합니다.</p></div><div class="posts-grid" id="posts-grid">${live.map(card).join('')}</div><div class="empty-results" id="empty-results" hidden><h3>검색한 글이 없습니다.</h3><p>다른 검색어를 입력하거나 전체 글을 살펴보세요.</p><a class="button secondary" href="/blog/">전체 글 보기</a></div></section></div>`;
fs.mkdirSync(path.join(dist,'blog'),{recursive:true});
fs.writeFileSync(path.join(dist,'blog/index.html'),shell('제주 공유오피스·비상주오피스 이용 가이드와 사업 이야기','공유오피스 좌석·이용 비용부터 비상주 주소·우편·계약 준비까지. 맨써의 실제 공간 사진과 비교표, 질문 예시로 내 사업에 맞는 이용 방식을 찾아보세요.',list,'list'));

function tableHtml(table){if(!table)return '';return `<div class="article-table-wrap"><table><thead><tr>${table.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${table.rows.map(row=>`<tr>${row.map((cell,i)=>i===0?`<th scope="row">${esc(cell)}</th>`:`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;}
const articleBodies=new Map();
for(const post of posts){
  const c=categoryById.get(post.category),toc=post.sections.map(s=>`<li><a class="toc-link" href="#${esc(s.id)}">${esc(s.title)}</a></li>`).join('');
  const sidebar=`<aside class="blog-sidebar" data-open="false" aria-label="이 글의 목차와 다른 주제"><button class="blog-sidebar-toggle" type="button" aria-expanded="false" aria-controls="article-sidebar">이 글의 목차${chevron}</button><div class="sidebar-shell" id="article-sidebar"><a class="text-link" href="${esc(categoryUrl(c.id,post.topic))}">${esc(c.topics.find(t=>t.id===post.topic).label)} 글 목록</a><h2 class="sidebar-title" style="margin-top:22px">이 글의 목차</h2><nav aria-label="이 글의 목차"><ol class="toc-list">${toc}</ol></nav><div class="other-topics"><h3>다른 주제 살펴보기</h3>${data.categories.map(item=>`<a href="${esc(categoryUrl(item.id))}">${esc(item.label)}</a>`).join('')}</div></div></aside>`;
  const hero=post.images?.filter(i=>i.placement==='hero').map(i=>figure(i,true)).join('')||'';
  const sections=post.sections.map(s=>`<section id="${esc(s.id)}" aria-labelledby="heading-${esc(s.id)}"><h2 id="heading-${esc(s.id)}">${esc(s.title)}</h2>${(s.paragraphs||[]).map(p=>`<p>${esc(p)}</p>`).join('')}${s.bullets?`<ul>${s.bullets.map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`:''}${tableHtml(s.table)}${s.template?`<blockquote class="article-template"><p>${esc(s.template)}</p></blockquote>`:''}${s.refs?.length?`<p class="source-reference">공식 확인 자료: ${s.refs.map(n=>`<a href="#source-${n}" aria-label="공식 자료 ${n}번">[${n}]</a>`).join(' ')}</p>`:''}${post.images?.filter(i=>i.placement===s.id).map(i=>figure(i)).join('')||''}</section>`).join('');
  const faq=post.faq?.length?`<section class="article-faq" aria-labelledby="faq-heading"><h2 id="faq-heading">자주 묻는 질문</h2>${post.faq.map(item=>`<details><summary>${esc(item.question)}</summary><p>${esc(item.answer)}</p></details>`).join('')}</section>`:'';
  const sources=post.sources?.length?`<section class="article-sources" aria-labelledby="sources-heading"><h2 id="sources-heading">자료와 작성 기준</h2><p>${esc(post.editorialNote||'공개된 자료와 실제 공간 사진을 바탕으로, 비교 방법과 질문 예시를 제안한 안내입니다. 개별 이용 조건은 예약·계약 전에 확인하세요.')}</p><ol>${post.sources.map((s,i)=>`<li id="source-${i+1}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a> — ${esc(s.note)}</li>`).join('')}</ol><p class="source-date">자료 확인: ${date(post.dateModified)} · 사진 속 시설의 이용 범위는 계약·예약 상품에 따라 확인해 주세요.</p></section>`:'';
  const tags=post.tags?.length?`<nav class="article-tags" aria-label="관련 태그">${post.tags.map(tag=>`<a rel="tag" href="/blog/?q=${encodeURIComponent(tag)}">#${esc(tag)}</a>`).join('')}</nav>`:'';
  const candidates=[...(post.relatedSlugs||[]).map(s=>posts.find(p=>p.slug===s)).filter(Boolean),...posts.filter(p=>p.topic===post.topic&&published(p)),...posts.filter(p=>p.category===post.category&&published(p))];
  const related=[...new Map(candidates.filter(p=>p.slug!==post.slug).map(p=>[p.slug,p])).values()].slice(0,3);
  const operator=post.operatorNote?`<aside class="operator-note" aria-label="맨써의 운영 관점"><p class="eyebrow">맨써의 운영 관점</p><strong>${esc(post.experienceBasis)}</strong><p>${esc(post.operatorNote)}</p></aside>`:'';
  const local=post.regionalNote?`<aside class="article-local-note" aria-label="제주 지역 업종 사전 확인"><strong>제주에서 주소 계약 전 확인하세요</strong><p>${esc(post.regionalNote)}</p><a href="${post.slug==='jeju-virtual-office-permits-agencies'?'#step-2':'/blog/jeju-virtual-office-permits-agencies/'}">시청·보건소·교육지원청 질문표 보기 →</a></aside>`:'';
  const body=hero+operator+local+sections+faq+`<div class="article-takeaway"><strong>오늘 정리할 한 가지</strong><p>${esc(post.takeaway)}</p></div>`+sources+tags;
  articleBodies.set(post.slug,body);
  const inquiryUrl='/?'+new URLSearchParams({inquiry:post.inquiry})+'#contact';
  const article=`<div class="container blog-layout article-layout">${sidebar}<article class="article-body"><header class="article-intro"><nav class="breadcrumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="/blog/">블로그</a><span aria-hidden="true">/</span><a href="${esc(categoryUrl(c.id,post.topic))}">${esc(c.topics.find(t=>t.id===post.topic).label)}</a></nav><div class="article-meta"><span>${esc(c.label)}</span>${status(post)}<span>맨써컴퍼니</span>${published(post)?`<time datetime="${esc(post.datePublished)}">${date(post.datePublished)} 발행</time>`:''}</div><h1>${esc(post.title)}</h1><p class="article-deck">${esc(post.lede)}</p></header>${body}<aside class="article-contact" aria-label="관련 서비스 상담"><h2>내 상황에 맞게 상담하고 싶다면</h2><p>업무 형태와 이용 시점, 필요한 시설을 알려주시면 ${esc(post.inquiry)} 이용 조건을 함께 살펴보겠습니다.</p><a class="button" href="${esc(inquiryUrl)}">${esc(post.inquiry)} 상담</a><a class="text-link official-service-link" href="https://www.maenswer.com/" target="_blank" rel="noopener noreferrer">맨써드림스페이스 공식 공간 안내 ↗</a></aside><nav class="article-links" aria-label="글 목록 이동"><a href="${esc(categoryUrl(c.id,post.topic))}">${esc(c.topics.find(t=>t.id===post.topic).label)} 목록</a><a href="/blog/">전체 글 보기</a></nav>${related.length?`<section class="related-posts" aria-labelledby="related-title"><h2 id="related-title">이어서 확인할 질문</h2><ul>${related.map(p=>`<li><a href="${url(p)}">${esc(p.title)}</a></li>`).join('')}</ul></section>`:''}</article></div>`;
  const directory=path.join(dist,'blog',post.slug);fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,'index.html'),shell(post.title,post.description,article,'article',post));
}
const clientPosts=posts.map(p=>({slug:p.slug,title:p.title,category:p.category,topic:p.topic,status:p.status,description:p.description,tags:p.tags,thumbnail:p.thumbnail,images:p.images?[p.images.find(i=>i.placement==='hero')]:undefined}));
fs.writeFileSync(path.join(dist,'assets/blog-data.js'),'window.MAENSWER_BLOG = '+json({siteUrl:base,categories:data.categories,posts:clientPosts})+';\n');
fs.writeFileSync(path.join(dist,'robots.txt'),`User-agent: *\nAllow: /\n\nSitemap: ${base}/sitemap.xml\n`);
const sitemap=live.length?`<url><loc>${esc(absolute('/blog/'))}</loc><lastmod>${live.map(p=>p.dateModified.slice(0,10)).sort().at(-1)}</lastmod></url>`:'';
fs.writeFileSync(path.join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+sitemap+live.map(p=>`<url><loc>${esc(absolute(url(p)))}</loc><lastmod>${p.dateModified.slice(0,10)}</lastmod></url>`).join('')+'</urlset>\n');
const cdata=s=>'<![CDATA['+s.replaceAll(']]>',']]]]><![CDATA[>')+']]>';
const feedItems=live.map(p=>{const full=(`<h1>${esc(p.title)}</h1><p>${esc(p.lede)}</p>`+articleBodies.get(p.slug)).replace(/(href|src)="(\/[^\"]*)"/g,(_,attr,value)=>`${attr}="${esc(absolute(value.replaceAll('&amp;','&')))}"`).replace(/href="#([^"]+)"/g,(_,id)=>`href="${esc(absolute(url(p))+'#'+id)}"`);return `<item><title>${esc(p.title)}</title><link>${esc(absolute(url(p)))}</link><guid isPermaLink="true">${esc(absolute(url(p)))}</guid><pubDate>${new Date(p.datePublished).toUTCString()}</pubDate><description>${esc(p.description)}</description><content:encoded>${cdata(full)}</content:encoded>${p.tags.map(t=>`<category>${esc(t)}</category>`).join('')}</item>`;}).join('');
fs.writeFileSync(path.join(dist,'feed.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>맨써컴퍼니 블로그</title><link>${base}/blog/</link><description>제주 공유오피스·비상주오피스와 작은 사업을 위한 이용 안내</description><language>ko-KR</language><atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml"/>${feedItems}</channel></rss>\n`);
console.log(JSON.stringify({posts:posts.length,published:live.length,drafts:drafts.length,blogPages:posts.length+1,sitemap:live.length+1,output:'public/blog'}));
