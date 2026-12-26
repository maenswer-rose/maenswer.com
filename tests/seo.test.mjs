import test from 'node:test';
import assert from 'node:assert/strict';
import {baseData,homeTemplate} from '../lib/cms-model.mjs';
import {renderBlog} from '../lib/blog-renderer.mjs';
import {renderNewsPages} from '../lib/news-renderer.mjs';
import {enhanceSeo,homeDescription,robotsText,llmsText} from '../lib/seo.mjs';
import {renderContactPage} from '../lib/contact-renderer.mjs';

function types(value,result=[]){if(Array.isArray(value))for(const v of value)types(v,result);else if(value&&typeof value==='object'){if(value['@type'])result.push(...[value['@type']].flat());for(const v of Object.values(value))types(v,result);}return result;}
test('home, published articles and news use the company domain consistently',()=>{
  const pages=renderBlog(baseData,homeTemplate),htmlPages=[['index.html',enhanceSeo(homeTemplate,{pathname:'/',description:homeDescription})],...[...pages].filter(([name])=>name.endsWith('.html')),...[...renderNewsPages(homeTemplate,baseData)].filter(([name])=>name.endsWith('.html'))];
  const descriptions=new Set();
  for(const [name,html] of htmlPages){
    assert.equal((html.match(/<link rel="canonical"/g)||[]).length,1,name+' canonical');
    assert.equal(new URL(html.match(/<link rel="canonical" href="([^"]+)"/)[1]).origin,'https://maenswer.kr',name+' company origin');
    assert.ok(!html.includes('https://maenswercom.vercel.app'),name+' migrated metadata');
    assert.equal((html.match(/<h1\b/g)||[]).length,1,name+' main heading');
    const description=html.match(/<meta name="description" content="([^"]+)"/i)?.[1];assert.ok(description,name+' description');assert.ok(!descriptions.has(description),name+' unique description');descriptions.add(description);
    for(const field of ['og:title','og:description','og:image','og:url'])assert.match(html,new RegExp(`<meta property="${field}" content="[^\"]+"`),name+' '+field);
    assert.match(html,/<meta name="twitter:card" content="summary_large_image"/);
    const schemas=[...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
    const allTypes=types(schemas);assert.ok(allTypes.includes('Organization'),name+' organization');assert.ok(allTypes.includes('WebSite'),name+' website');assert.ok(allTypes.includes('WebPage'),name+' webpage');
    if(name!=='index.html')assert.ok(allTypes.includes('BreadcrumbList'),name+' breadcrumb');
    assert.match(html,/\/_vercel\/insights\/script\.js/);
    if(!process.env.CMS_GA4_ID)assert.ok(!html.includes('googletagmanager.com/gtag/js'),'No invented GA4 measurement ID');
    assert.ok(!/(?:src|href)="http:\/\//.test(html),name+' secure resources');
  }
  assert.equal(htmlPages.length,35);
  assert.match(pages.get('sitemap.xml'),/<loc>https:\/\/maenswer\.kr\/<\/loc><lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.ok(pages.get('sitemap.xml').includes('<loc>https://maenswer.kr/contact/</loc>'));
  const twice=enhanceSeo(enhanceSeo(homeTemplate,{pathname:'/'}),{pathname:'/'});
  assert.equal((twice.match(/data-common-schema/g)||[]).length,1);
  assert.equal((twice.match(/rel="describedby"/g)||[]).length,1);
  const migrated=enhanceSeo('<html><head><title>회사 소개</title><link rel="canonical" href="https://maenswercom.vercel.app/company/"></head><body></body></html>');
  assert.ok(migrated.includes('<link rel="canonical" href="https://maenswer.kr/company/">'));
});
test('the dedicated consultation route reuses the working form once and keeps its privacy and conditional-service contract',()=>{
  const page=renderContactPage(homeTemplate),shared=homeTemplate.match(/<form id="contact-form"[\s\S]*?<\/form>/)[0];
  assert.ok(page.includes(shared));assert.equal((page.match(/<form id="contact-form"/g)||[]).length,1);
  const ids=[...page.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length);
  assert.match(page,/<link rel="canonical" href="https:\/\/maenswer.kr\/contact\/"/);
  assert.equal((page.match(/<h1\b/g)||[]).length,1);assert.ok(!page.includes('src="/assets/home-blog.js"'));
  const options=new Set([...shared.matchAll(/<option(?:\s[^>]*)?>([^<]+)<\/option>/g)].map(x=>x[1]));
  const cards=[...page.matchAll(/class="consult-area-card"[^>]+data-inquiry="([^"]+)"/g)];assert.equal(cards.length,6);for(const card of cards)assert.ok(options.has(card[1]));
  assert.throws(()=>renderContactPage('<head></head>'),/shared consultation form/);
});
test('crawler guidance allows the public site and keeps private administration excluded',()=>{
  const robots=robotsText();for(const bot of ['GPTBot','ClaudeBot','PerplexityBot','Google-Extended'])assert.ok(robots.includes('User-agent: '+bot+'\nAllow: /\nDisallow: /admin/\nDisallow: /api/'));
  assert.ok(robots.includes('Sitemap: https://maenswer.kr/sitemap.xml'));
  const llms=llmsText();assert.ok(llms.startsWith('# 맨써컴퍼니'));assert.ok(llms.includes('/blog/?category=story'));assert.ok(llms.length>1000);
});
