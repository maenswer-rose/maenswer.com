import fs from 'node:fs';
import path from 'node:path';
import {validateSpacePhotos} from './validate-space-photos.mjs';

const root = path.resolve(import.meta.dirname, '..');
const dist = path.join(root, 'public');
const data = JSON.parse(fs.readFileSync(path.join(root, 'content/blog-posts.json'), 'utf8'));
const homePath = path.join(dist, 'index.html');
let home = fs.readFileSync(homePath, 'utf8');
validateSpacePhotos({root,data,home});
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
for (const post of data.posts) {
  if (post.images === undefined) continue;
  if (!Array.isArray(post.images) || post.images.length !== 5) throw new Error(`${post.slug}: exactly five article images are required.`);
  const expected = new Set(['hero', ...post.sections.map(section => section.id)]);
  const used = new Set();
  for (const image of post.images) {
    if (!expected.has(image.placement) || used.has(image.placement)) throw new Error(`${post.slug}: duplicate or unknown image placement.`);
    used.add(image.placement);
    if (typeof image.src !== 'string' || !(image.src.startsWith(`/assets/blog/${post.slug}/`) || (image.sourcePhotoId && image.src.startsWith('/assets/maenswer-space/'))) || image.src.includes('..')) throw new Error(`${post.slug}: invalid local image path.`);
    if (!fs.existsSync(path.join(dist, image.src.slice(1)))) throw new Error(`${post.slug}: image asset is missing: ${image.src}`);
    if (typeof image.alt !== 'string' || !image.alt.trim() || typeof image.caption !== 'string' || !image.caption.trim()) throw new Error(`${post.slug}: every image needs distinct alternative text and a visible caption.`);
    if (!['photo', 'card', 'cover'].includes(image.kind) || typeof image.disclosure !== 'string' || !image.disclosure.trim()) throw new Error(`${post.slug}: image kind and origin label are required.`);
    if (!Number.isInteger(image.width) || !Number.isInteger(image.height) || image.width < 1 || image.height < 1) throw new Error(`${post.slug}: image dimensions are missing.`);
  }
  if (used.size !== expected.size) throw new Error(`${post.slug}: each section and the introduction need an image.`);
}
// Keep every category entry point aligned with the shared content data.
const filters = '<div class="blog-filters" aria-label="블로그 분야 선택"><button class="filter" type="button" data-filter="all" aria-pressed="true">전체</button>' + data.categories.map(category => `<button class="filter" type="button" data-filter="${escape(category.id)}" aria-pressed="false">${escape(category.label)}</button>`).join('') + '</div>';
home = home.replace(/<div class="blog-filters"[^>]*>[\s\S]*?<\/div>/, filters)
  .replace(/첫 \d+편의 작성 초안입니다\./, `첫 ${data.posts.length}편의 작성 초안입니다.`)
  .replace(/(<span class="blog-count" id="blog-count" aria-live="polite">)전체 \d+편(<\/span>)/, `$1전체 ${data.posts.length}편$2`);
fs.writeFileSync(homePath, home);
const navigationPath = path.join(dist, 'assets/navigation.js');
let navigation = fs.readFileSync(navigationPath, 'utf8');
const menusMatch = navigation.match(/^const menus=(.*);$/m);
if (!menusMatch) throw new Error('Cannot find the shared navigation data.');
const menus = JSON.parse(menusMatch[1]);
const blogMenu = menus.find(menu => menu.label === '블로그');
if (!blogMenu) throw new Error('Cannot find the blog navigation group.');
blogMenu.items = [['전체 글', '/blog/', '왼쪽 카테고리와 검색으로 찾아보기'], ...data.categories.map(category => [category.label, '/blog/?category=' + category.id, category.description])];
navigation = navigation.replace(menusMatch[0], 'const menus=' + JSON.stringify(menus) + ';');
fs.writeFileSync(navigationPath, navigation);
const chevron = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const header = home.match(/<header\b[\s\S]*?<\/header>/)[0].replaceAll('href="#main"', 'href="/"');
const footer = home.match(/<footer\b[\s\S]*?<\/footer>/)[0].replaceAll('href="#main"', 'href="/"');
const categoryById = new Map(data.categories.map(category => [category.id, category]));
const postUrl = post => `/blog/${post.slug}/`;
const categoryUrl = (category, topic) => '/blog/?' + new URLSearchParams({category, ...(topic ? {topic} : {})});
const count = (category, topic) => data.posts.filter(post => post.category === category && (!topic || post.topic === topic)).length;
const picture = category => `<svg viewBox="${escape(category.crop)}" aria-hidden="true"><image href="/assets/maenswer-reference.webp" width="1024" height="1536"/></svg>`;

function cover(post) {
  const image = post.images?.find(item => item.placement === 'hero');
  return image ? `<img src="${escape(image.src)}" width="${image.width}" height="${image.height}" alt="" loading="lazy" decoding="async">` : picture(categoryById.get(post.category));
}

function articleFigure(image, hero = false) {
  if (!image) return '';
  const source=image.sourcePage?` · <a href="${escape(image.sourcePage)}" target="_blank" rel="noopener noreferrer">사진 출처</a>`:'';
  return `<figure class="article-figure article-figure--${escape(image.kind)}${hero ? ' article-figure--hero' : ''}"><a class="article-image-link" href="${escape(image.src)}" target="_blank" rel="noopener" aria-label="${escape(image.alt)} — 새 창에서 크게 보기"><img src="${escape(image.src)}" width="${image.width}" height="${image.height}" alt="${escape(image.alt)}" loading="${hero ? 'eager' : 'lazy'}" decoding="async"${hero ? ' fetchpriority="high"' : ''}></a><figcaption><span>${escape(image.caption)}</span><small>${escape(image.disclosure)}${source} · 이미지를 누르면 크게 볼 수 있습니다</small></figcaption></figure>`;
}

function shell(title, description, main, page) {
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#fffaf4"><meta name="description" content="${escape(description)}"><title>${escape(title)} | 맨써컴퍼니</title><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/blog.css"></head>
<body data-blog-page="${page}"><a class="skip" href="#main">본문 바로가기</a>${header}<main id="main">${main}</main>${footer}<script src="/assets/blog-data.js"></script><script src="/assets/navigation.js"></script><script src="/assets/blog.js"></script></body></html>`;
}

function categoriesSidebar() {
  const groups = data.categories.map(category => `<div class="category-group"><div class="category-row"><a class="category-link" data-category-link="${category.id}" href="${escape(categoryUrl(category.id))}"><span>${escape(category.label)}</span><span class="category-count" aria-label="${count(category.id)}편">${count(category.id)}</span></a><button class="category-toggle" type="button" data-category-toggle="${category.id}" aria-label="${escape(category.label)} 하위 주제 펼치기" aria-expanded="false" aria-controls="topics-${category.id}">${chevron}</button></div><div class="subcategory-list" id="topics-${category.id}" hidden>${category.topics.map(topic => `<a class="subcategory-link" data-subcategory-link="${topic.id}" href="${escape(categoryUrl(category.id, topic.id))}"><span>${escape(topic.label)}</span><span class="category-count">${count(category.id, topic.id)}</span></a>`).join('')}</div></div>`).join('');
  return `<aside class="blog-sidebar" data-open="false" aria-label="블로그 주제별 카테고리"><button class="blog-sidebar-toggle" type="button" aria-expanded="false" aria-controls="category-sidebar">주제별 카테고리<span class="current-label" id="mobile-category-label">전체 글</span>${chevron}</button><div class="sidebar-shell" id="category-sidebar"><h2 class="sidebar-title">주제별로 찾아보기</h2><p class="sidebar-caption">지금 필요한 정보부터 살펴보세요.</p><a class="category-all is-current" data-category-link="all" href="/blog/"><span>전체 글</span><span class="category-count">${data.posts.length}</span></a><nav class="category-nav" aria-label="블로그 카테고리">${groups}</nav><div class="sidebar-footer"><p>어떤 서비스가 필요한지<br>함께 정리해 드립니다.</p><a href="/#contact">맨써에 상담 문의</a></div></div></aside>`;
}

function card(post) {
  const category = categoryById.get(post.category);
  const topic = category.topics.find(item => item.id === post.topic);
  const search = [post.title, post.description, category.label, topic.label].join(' ');
  return `<article class="post-card" data-category="${post.category}" data-topic="${post.topic}" data-search="${escape(search)}"><a class="post-card-image${post.images ? ' post-card-image--photo' : ''}" href="${postUrl(post)}" tabindex="-1" aria-hidden="true">${cover(post)}</a><div class="post-card-body"><div class="post-card-meta"><span>${escape(category.label)}</span><span class="draft-pill">작성 초안</span></div><h3><a href="${postUrl(post)}">${escape(post.title)}</a></h3><p>${escape(post.description)}</p><a class="read-link" href="${postUrl(post)}" aria-label="${escape(post.title)} 읽기">글 읽기</a></div></article>`;
}

const list = `<section class="blog-masthead"><div class="container"><nav class="breadcrumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><span aria-current="page">블로그</span></nav><p class="eyebrow">맨써컴퍼니 블로그</p><h1>작은 사업을 키우는<br>경험과 배움의 기록.</h1><p class="intro">공간과 인공지능(AI) 마케팅, 창업과 꽃의 이야기까지.<br>주제별 메뉴에서 지금 필요한 글을 골라보세요.</p></div></section><div class="container blog-layout">${categoriesSidebar()}<section class="posts-column" aria-labelledby="list-heading"><div class="posts-toolbar"><h2 id="list-heading">전체 글</h2><form class="post-search" id="post-search-form" method="get" action="/blog/" role="search"><label class="visually-hidden" for="blog-search">블로그 글 검색</label><input type="hidden" name="category" id="search-category" value="all"><input type="hidden" name="topic" id="search-topic" disabled><input type="search" name="q" id="blog-search" placeholder="제목·주제로 검색" autocomplete="off"><button type="submit">검색</button></form></div><div class="results-line"><p id="result-count" role="status" aria-live="polite">전체 글 ${data.posts.length}편</p><button class="search-reset" id="search-reset" type="button" hidden>검색 지우기</button><span class="draft-note">본문과 목차를 살펴보는 작성 초안입니다.</span></div><div class="posts-grid" id="posts-grid">${data.posts.map(card).join('')}</div><div class="empty-results" id="empty-results" hidden><h3>검색한 글이 없습니다.</h3><p>다른 검색어를 입력하거나 전체 글을 살펴보세요.</p><a class="button secondary" href="/blog/">전체 글 보기</a></div></section></div>`;
fs.mkdirSync(path.join(dist, 'blog'), {recursive:true});
fs.writeFileSync(path.join(dist, 'blog/index.html'), shell('블로그 | 주제별로 만나는 맨써의 기록', data.categories.map(category => category.label).join(', ') + '의 글을 왼쪽 카테고리와 검색으로 살펴보세요.', list, 'list'));

for (const post of data.posts) {
  const category = categoryById.get(post.category);
  const toc = post.sections.map(section => `<li><a class="toc-link" href="#${escape(section.id)}">${escape(section.title)}</a></li>`).join('');
  const other = data.categories.map(item => `<a href="${escape(categoryUrl(item.id))}">${escape(item.label)}</a>`).join('');
  const sidebar = `<aside class="blog-sidebar" data-open="false" aria-label="이 글의 목차와 다른 주제"><button class="blog-sidebar-toggle" type="button" aria-expanded="false" aria-controls="article-sidebar">이 글의 목차${chevron}</button><div class="sidebar-shell" id="article-sidebar"><a class="text-link" href="${escape(categoryUrl(category.id))}">${escape(category.label)} 글 목록</a><h2 class="sidebar-title" style="margin-top:22px">이 글의 목차</h2><nav aria-label="이 글의 목차"><ol class="toc-list">${toc}</ol></nav><div class="other-topics"><h3>다른 주제 살펴보기</h3>${other}</div></div></aside>`;
  const hero = articleFigure(post.images?.find(image => image.placement === 'hero'), true);
  const sections = post.sections.map(section => `<section id="${escape(section.id)}" aria-labelledby="heading-${escape(section.id)}"><h2 id="heading-${escape(section.id)}">${escape(section.title)}</h2>${(section.paragraphs || []).map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}${section.bullets ? `<ul>${section.bullets.map(bullet => `<li>${escape(bullet)}</li>`).join('')}</ul>` : ''}${articleFigure(post.images?.find(image => image.placement === section.id))}</section>`).join('');
  const related = [...data.posts.filter(other => other.category === post.category && other.slug !== post.slug), ...data.posts.filter(other => other.category !== post.category)].slice(0,2);
  const inquiryUrl = '/?' + new URLSearchParams({inquiry:post.inquiry}) + '#contact';
  const article = `<div class="container blog-layout article-layout">${sidebar}<article class="article-body"><header class="article-intro"><nav class="breadcrumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="/blog/">블로그</a><span aria-hidden="true">/</span><a href="${escape(categoryUrl(category.id))}">${escape(category.label)}</a></nav><div class="article-meta"><span>${escape(category.label)}</span><span class="draft-pill">작성 초안</span><span>맨써컴퍼니</span></div><h1>${escape(post.title)}</h1><p class="article-deck">${escape(post.lede)}</p></header>${hero}${sections}<div class="article-takeaway"><strong>오늘 정리할 한 가지</strong><p>${escape(post.takeaway)}</p></div><aside class="article-contact" aria-label="관련 서비스 상담"><h2>내 상황에 맞게 상담하고 싶다면</h2><p>${escape(post.inquiry)}에 관한 문의를 남길 준비가 되셨나요? 상담 안내에서 필요한 내용을 함께 정리해 보세요.</p><a class="button" href="${escape(inquiryUrl)}">${escape(post.inquiry)} 상담</a></aside><nav class="article-links" aria-label="글 목록 이동"><a href="${escape(categoryUrl(category.id))}">${escape(category.label)} 목록</a><a href="/blog/">전체 글 보기</a></nav><section class="related-posts" aria-labelledby="related-title"><h2 id="related-title">함께 읽어보세요</h2><ul>${related.map(item => `<li><a href="${postUrl(item)}">${escape(item.title)}</a></li>`).join('')}</ul></section></article></div>`;
  const directory = path.join(dist, 'blog', post.slug);
  fs.mkdirSync(directory, {recursive:true});
  fs.writeFileSync(path.join(directory, 'index.html'), shell(post.title, post.description, article, 'article'));
}
fs.writeFileSync(path.join(dist, 'assets/blog-data.js'), 'window.MAENSWER_BLOG = ' + JSON.stringify(data).replaceAll('<', '\\u003c') + ';\n');
console.log(JSON.stringify({categories:data.categories.length,posts:data.posts.length,blogPages:data.posts.length+1,output:'public/blog'}));
