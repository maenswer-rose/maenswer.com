import { load } from 'cheerio';
import { OFFICIAL_ORIGIN, ROOT_PAGE } from './origin.mjs';

const plain = value => Array.isArray(value) ? value.map(part => Array.isArray(part) ? part[0] : '').join('').replace(/\s+/g, ' ').trim() : '';
const safeJson = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
export function pageProps(html) {
  const $ = load(html);
  try { return JSON.parse($('#__NEXT_DATA__').text()).props?.pageProps || {}; } catch { return {}; }
}
export function recordValue(record) { return record?.value?.value || record?.value || record; }
export function imageKey(source) {
  try {
    const u = new URL(source, OFFICIAL_ORIGIN);
    return u.searchParams.has('src') ? `${u.origin}${u.pathname}?src=${u.searchParams.get('src')}&blockId=${u.searchParams.get('blockId') || ''}&customEmojiId=${u.searchParams.get('customEmojiId') || ''}` : `${u.origin}${u.pathname}`;
  } catch { return source || ''; }
}
function visibleText($, element) {
  const clone = $(element).clone();
  clone.find('script,style,svg').remove();
  return clone.text().replace(/\s+/g, ' ').trim();
}
function normalizeTitle(title) { return title.replace(/^[\s✨⭐🌟]+/, '').replace(/\s+/g, ' ').trim().slice(0, 130); }
function iconDescription(source) {
  let src = source;
  try { src = new URL(source).searchParams.get('src') || source; src = decodeURIComponent(src); } catch {}
  if (/맨써.*로고|maenswer.*logo/i.test(src)) return '맨써드림스페이스 로고';
  const names = { home:'집', sharing:'공유', key:'열쇠', 'book-closed':'책', megaphone:'확성기', 'grid-dense':'격자', asterisk:'별표', wrench:'렌치', location:'위치', map:'지도', gift:'선물', 'checkmark-circle':'확인', 'question-mark':'물음표', building:'건물', 'people':'사람', sparkles:'반짝임', heart:'하트', 'phone':'전화', star:'별' };
  const match = src.match(/\/icons\/([^/_]+)(?:_[^/]*)?\.svg/);
  return match && names[match[1]] ? `${names[match[1]]} 모양 아이콘` : '';
}
function imageDescription($, img, props) {
  const existing = ($(img).attr('alt') || '').trim();
  if (existing) return {alt:existing};
  const source = $(img).attr('src') || '';
  // Verified against the current homepage image, rather than inferred from a
  // camera filename. Other images use their original captions or page context.
  try {
    if(new URL(source,OFFICIAL_ORIGIN).searchParams.get('src')==='attachment:cb3657ed-a9b1-440f-8d8f-0c60c08aba2c:IMG_8735_4723-722.jpg') return {alt:'원목 선반과 식물이 놓인 맨써드림스페이스 공유오피스 내부'};
  } catch {}
  const icon = iconDescription(source);
  if (icon) return {alt:icon, decorative:Boolean($(img).closest('.notion-record-icon,.page-icon').length)};
  const figure = $(img).closest('figure,.notion-image-block');
  const caption = figure.find('figcaption,.notion-caption').first();
  if (caption.length && visibleText($,caption)) return {alt:visibleText($,caption).slice(0,200)};
  let blockId;
  try { blockId = new URL(source, OFFICIAL_ORIGIN).searchParams.get('blockId'); } catch {}
  const blocks = props.recordMap?.block || {};
  let block = recordValue(blocks[blockId]);
  const blockCaption = plain(block?.properties?.caption) || plain(block?.properties?.alt);
  if (blockCaption) return {alt:blockCaption.slice(0,200)};
  const ownPage = recordValue(blocks[props.pageID || ROOT_PAGE]);
  if ($(img).hasClass('page_cover') && plain(ownPage?.properties?.title)) return {alt:`${normalizeTitle(plain(ownPage.properties.title))} 대표 이미지`};
  for (let depth=0; block && depth<16; depth++) {
    if (block.type === 'page' && plain(block.properties?.title)) return {alt:`${normalizeTitle(plain(block.properties.title))} 안내 이미지`};
    block=recordValue(blocks[block.parent_id]);
  }
  const card = $(img).closest('.notion-collection-item,.notion-page-block,a');
  const label = visibleText($,card);
  if (label && label.length <= 160) return {alt:`${normalizeTitle(label)} 안내 이미지`};
  // There is deliberately no invented description for an unidentifiable image.
  return {alt:'',unresolved:true};
}
function replaceOfficialUrls(value, publicOrigin) {
  if (typeof value === 'string' && /^https:\/\/(?:www\.)?maenswer\.com(?:\/|$|#)/.test(value)) return value.replace(/^https:\/\/(?:www\.)?maenswer\.com/,publicOrigin);
  if (Array.isArray(value)) return value.map(v=>replaceOfficialUrls(v,publicOrigin));
  if (value && typeof value==='object') return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,replaceOfficialUrls(v,publicOrigin)]));
  return value;
}
function browserEnhancement(known, official) {
  const key = source => { try {const u=new URL(source,location.origin);return u.searchParams.has('src')?`${u.origin}${u.pathname}?src=${u.searchParams.get('src')}&blockId=${u.searchParams.get('blockId')||''}&customEmojiId=${u.searchParams.get('customEmojiId')||''}`:`${u.origin}${u.pathname}`;}catch{return source||'';} };
  const patch = () => {
    for (const img of document.querySelectorAll('img')) {
      // Oopy's falling leaves are animation, not page content.
      if(/^https:\/\/cdn\.lazyrockets\.com\/_next\/static\/media\/leaf[12]\./.test(img.src)) {
        img.alt='';img.setAttribute('aria-hidden','true');img.setAttribute('role','presentation');continue;
      }
      if ((img.getAttribute('alt')||'').trim()) continue;
      const item=known[key(img.currentSrc||img.src)];
      if (item?.alt) {img.alt=item.alt;if(item.decorative)img.setAttribute('aria-hidden','true');continue;}
      const caption=img.closest('figure,.notion-image-block')?.querySelector('figcaption,.notion-caption');
      if(caption?.textContent?.trim())img.alt=caption.textContent.trim().slice(0,200);
      else {
        const label=img.closest('.notion-collection-item')?.innerText?.replace(/\s+/g,' ').trim();
        if(label&&label.length<160)img.alt=`${label} 안내 이미지`;
      }
    }
    if (location.origin !== official) for(const a of document.querySelectorAll('a[href]')) {
      try {const u=new URL(a.getAttribute('href'),location.origin);if(u.origin===official||u.origin==='https://maenswer.com')a.setAttribute('href',u.pathname+u.search+u.hash);}catch{}
    }
  };
  let scheduled=false;
  const observe=()=>{patch();new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;patch();});}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src','href']});};
  // A normal page navigation gives every destination its enhanced server HTML.
  // Preserve external links, downloads, modifier clicks and same-page anchors.
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const a=event.target?.closest?.('a[href]');
    if(!a||a.hasAttribute('download')||(a.target&&a.target!=='_self'))return;
    try {
      const u=new URL(a.getAttribute('href'),location.origin);
      if(![location.origin,official,'https://maenswer.com'].includes(u.origin))return;
      if(u.pathname===location.pathname&&u.search===location.search)return;
      event.preventDefault();event.stopPropagation();
      location.assign(location.origin+u.pathname+u.search+u.hash);
    }catch{}
  },true);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observe,{once:true});else observe();
}
export function transformHtml(html, publicOrigin) {
  const $=load(html);
  const props=pageProps(html);
  const known={}; let unresolved=0; let corrected=0;
  if (!$('html').attr('lang')) $('html').attr('lang','ko');
  $('img').each((_,img)=>{
    const desc=imageDescription($,img,props);
    if(desc.unresolved) {unresolved++;return;}
    known[imageKey($(img).attr('src'))]=desc;
    if (!($(img).attr('alt')||'').trim()) {$(img).attr('alt',desc.alt);corrected++;}
    if(desc.decorative) $(img).attr('aria-hidden','true');
  });
  const isPreview=publicOrigin!==OFFICIAL_ORIGIN;
  if(isPreview) {
    $('a[href]').each((_,a)=>{const href=$(a).attr('href');try{const u=new URL(href,OFFICIAL_ORIGIN);if(u.origin===OFFICIAL_ORIGIN||u.origin==='https://maenswer.com')$(a).attr('href',u.pathname+u.search+u.hash);}catch{}});
    $('link[rel="canonical"]').each((_,e)=>$(e).attr('href',replaceOfficialUrls($(e).attr('href'),publicOrigin)));
    $('meta[property="og:url"],meta[name="twitter:url"]').each((_,e)=>$(e).attr('content',replaceOfficialUrls($(e).attr('content'),publicOrigin)));
    $('script[type="application/ld+json"]').each((_,e)=>{try{$(e).text(safeJson(replaceOfficialUrls(JSON.parse($(e).text()),publicOrigin)));}catch{}});
    if(props.configuration?.topNavigator) {
      props.configuration.topNavigator=replaceOfficialUrls(props.configuration.topNavigator,publicOrigin);
      const next=JSON.parse($('#__NEXT_DATA__').text());
      next.props.pageProps.configuration.topNavigator=props.configuration.topNavigator;
      $('#__NEXT_DATA__').text(safeJson(next));
    }
    $('meta[name="robots"]').remove();
    $('head').append('<meta name="robots" content="noindex,follow">');
  }
  $('body').append(`<script id="maenswer-accessibility">(${browserEnhancement.toString()})(${safeJson(known)},${safeJson(OFFICIAL_ORIGIN)});</script>`);
  return {html:$.html(),corrected,unresolved};
}
