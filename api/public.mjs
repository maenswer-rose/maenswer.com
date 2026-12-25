import {enhanceSeo,homeDescription} from '../lib/seo.mjs';
import {loadState,publicData,homeTemplate,slugPattern} from '../lib/cms-model.mjs';
import {renderBlog} from '../lib/blog-renderer.mjs';
import {query,fail} from '../lib/cms-http.mjs';
import {loadNewsState,newsItems,addNewsSitemap,validNewsId} from '../lib/news-model.mjs';
import {renderNewsPages,newsPages} from '../lib/news-renderer.mjs';
export default async function handler(req,res){
  try{
    if(req.method!=='GET'&&req.method!=='HEAD'){res.statusCode=405;res.end();return;}
    const q=query(req),view=q.get('view')||'list',state=await loadState(),data=publicData(state.value);
    let contents,type='text/html; charset=utf-8';
    if(view==='news'){
      const section=q.get('section'),entry=q.get('entry');
      if(!newsPages.some(p=>p.slug===section)||(entry&&(!validNewsId(entry)||section==='faq'))){res.statusCode=404;res.setHeader('X-Robots-Tag','noindex');res.setHeader('Cache-Control','no-store');res.end('페이지를 찾지 못했습니다.');return;}
      const current=await loadNewsState(),pages=renderNewsPages(homeTemplate,data,{posts:newsItems(current.value)});
      contents=pages.get(`news/${section}/${entry?entry+'/':''}index.html`);
      if(contents===undefined){res.statusCode=404;res.setHeader('X-Robots-Tag','noindex');res.setHeader('Cache-Control','no-store');res.end('글을 찾지 못했습니다.');return;}
    }else if(view==='home'){
      contents=homeTemplate.replace(/발행 글 \d+편과 작성 초안 \d+편입니다\./,`발행 글 ${data.posts.length}편입니다.`);
      contents=enhanceSeo(contents,{pathname:'/',description:homeDescription});
      if(!contents.includes('editor-link.js'))contents=contents.replace('</body>','<script src="/assets/editor-link.js"></script></body>');
    }else{
      const pages=renderBlog(data,homeTemplate);
      const keys={list:'blog/index.html',data:'assets/blog-data.js',sitemap:'sitemap.xml',feed:'feed.xml'};
      let key=keys[view];
      if(view==='article'){
        const slug=q.get('slug')||'';
        if(!slugPattern.test(slug)){res.statusCode=404;res.end('글을 찾지 못했습니다.');return;}
        key=`blog/${slug}/index.html`;
      }
      contents=pages.get(key);
      if(contents===undefined){res.statusCode=404;res.setHeader('X-Robots-Tag','noindex');res.setHeader('Cache-Control','no-store');res.end('글을 찾지 못했습니다.');return;}
      if(view==='data')type='application/javascript; charset=utf-8';
      if(view==='sitemap'||view==='feed')type='application/xml; charset=utf-8';
      if(view==='sitemap'){const news=await loadNewsState();contents=addNewsSitemap(contents,newsItems(news.value));}
    }
    res.setHeader('Content-Type',type);res.setHeader('Cache-Control','public, max-age=0, must-revalidate');res.setHeader('CDN-Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
    res.statusCode=200;res.end(req.method==='HEAD'?undefined:contents);
  }catch(e){return fail(res,e);}
}
