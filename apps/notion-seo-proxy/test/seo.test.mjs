import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {transformHtml} from '../lib/html.mjs';
import {augmentRobots,AI_AGENTS,renderSitemap,validModified} from '../lib/search.mjs';
import {getRequestPath,getPublicOrigin,OFFICIAL_ORIGIN} from '../lib/origin.mjs';
import handler from '../api/proxy.mjs';

const preview='https://project-ajv5d.vercel.app';
const props={props:{pageProps:{
  pageID:'page',
  recordMap:{block:{
    page:{value:{type:'page',properties:{title:[['공유오피스']]}}},
    photo:{value:{type:'image',parent_id:'page',properties:{caption:[['회의실의 창가와 테이블']]}}},
  }},
}}};
const fixture=`<!doctype html><html><head><style>.keep{color:red}</style><link rel="canonical" href="${OFFICIAL_ORIGIN}/space"><script>gtag('config', 'G-3X98KSKV2S'); gtag('config', 'AW-17977234956');</script><script type="application/ld+json">{"@type":"WebSite","url":"${OFFICIAL_ORIGIN}"}</script></head><body><a href="${OFFICIAL_ORIGIN}/space?x=1#photo">회의실</a><img src="https://images.example/first.jpg" alt="기존 설명"><figure><img src="https://images.example/second.jpg"><figcaption>좌석 &amp; 창문</figcaption></figure><img src="https://oopy.lazyrockets.com/api/v2/notion/image?src=photo.jpg&amp;blockId=photo"><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(props)}</script></body></html>`;

test('server HTML provides Korean language, captions and existing analytics without altering styles',()=>{
  const transformed=transformHtml(fixture,OFFICIAL_ORIGIN);const $=load(transformed.html);
  assert.equal($('html').attr('lang'),'ko');
  assert.deepEqual($('img').map((_,e)=>$(e).attr('alt')).get(),['기존 설명','좌석 & 창문','회의실의 창가와 테이블']);
  assert.equal($('style').text(),'.keep{color:red}');
  assert.ok(transformed.html.includes("gtag('config', 'G-3X98KSKV2S'); gtag('config', 'AW-17977234956');"));
  assert.equal(transformed.unresolved,0);
  assert.equal($('meta[name="robots"]').length,0);
});
test('preview keeps navigation local, is noindex and does not change third-party links',()=>{
  const result=transformHtml(fixture.replace('</body>','<a href="https://pf.kakao.com/channel">상담</a></body>'),preview);
  const $=load(result.html);
  assert.equal($('a').eq(0).attr('href'),'/space?x=1#photo');
  assert.equal($('a').eq(1).attr('href'),'https://pf.kakao.com/channel');
  assert.equal($('link[rel="canonical"]').attr('href'),`${preview}/space`);
  assert.match($('meta[name="robots"]').attr('content'),/noindex/);
  assert.equal(JSON.parse($('script[type="application/ld+json"]').text()).url,preview);
});
test('hostile caption text stays text and cannot close an enhancement script',()=>{
  const hostile=structuredClone(props);hostile.props.pageProps.recordMap.block.photo.value.properties.caption=[['</script><script>alert("bad")</script>']];
  const html=fixture.replace(JSON.stringify(props),JSON.stringify(hostile).replace(/</g,'\\u003c'));
  const result=transformHtml(html,OFFICIAL_ORIGIN);const $=load(result.html);
  assert.equal($('script').length,4);
  assert.equal($('img').eq(2).attr('alt'),'</script><script>alert("bad")</script>');
  assert.ok(!$('#maenswer-accessibility').text().includes('</script>'));
});
test('AI crawler groups inherit existing exclusions and preserve explicit restrictions',()=>{
  const input='User-agent: *\nAllow: /\nDisallow: /private/\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://www.maenswer.com/old.xml\n';
  const robots=augmentRobots(input,preview);
  assert.equal((robots.match(/User-agent: GPTBot/g)||[]).length,1);
  assert.ok(robots.includes('User-agent: GPTBot\nDisallow: /'));
  for(const agent of AI_AGENTS.filter(a=>a!=='GPTBot'))assert.ok(robots.includes(`User-agent: ${agent}\nAllow: /\nDisallow: /private/`));
  assert.equal((robots.match(/^Sitemap:/gm)||[]).length,1);
  assert.ok(robots.includes(`Sitemap: ${preview}/sitemap.xml`));
});
test('sitemap escapes XML and includes only known, valid modification dates',()=>{
  const old=validModified(1700000000000);
  assert.equal(old,'2023-11-14T22:13:20.000Z');
  assert.equal(validModified(undefined),null);
  assert.equal(validModified(Date.now()+86400000),null);
  const xml=renderSitemap([{path:'/page?a=1&b=2',lastmod:old},{path:'/unknown',lastmod:null}],preview);
  assert.ok(xml.includes('a=1&amp;b=2'));
  assert.equal((xml.match(/<lastmod>/g)||[]).length,1);
});
test('routing stays on the fixed upstream and removes the internal rewrite parameter',()=>{
  assert.equal(getRequestPath({url:'/api/proxy?__oopy_path=some%2Fpage&view=gallery'}),'/some/page?view=gallery');
  assert.equal(getRequestPath({url:'/?q=%ED%9A%8C%EC%9D%98'}),'/?q=%ED%9A%8C%EC%9D%98');
  assert.equal(getRequestPath({url:'/api/proxy',query:{__oopy_path:'https://bad.example/secrets'}}),'/https://bad.example/secrets');
  assert.throws(()=>getRequestPath({url:'/api/proxy?__oopy_path=x%0Ay'}),/INVALID_PATH/);
  assert.throws(()=>getRequestPath({url:'/api/proxy?__oopy_path=x&__oopy_path=y'}),/INVALID_PATH/);
  assert.equal(getPublicOrigin('malicious.example'),OFFICIAL_ORIGIN);
  assert.equal(getPublicOrigin('www.maenswer.com.attacker.example'),OFFICIAL_ORIGIN);
});
test('proxy rejects mutation requests without contacting upstream',async()=>{
  const headers={};const res={setHeader:(k,v)=>{headers[k]=v;},status(code){this.statusCode=code;return this;},end(value){this.body=value;}};
  await handler({method:'POST',headers:{host:'www.maenswer.com'},url:'/'},res);
  assert.equal(res.statusCode,405);assert.equal(headers.Allow,'GET, HEAD');
});
