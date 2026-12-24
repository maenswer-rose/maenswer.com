import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const projectRoot=path.resolve(import.meta.dirname,'..');
const fail=message=>{throw new Error('Actual Maenswer space photo check: '+message);};
export function loadSpacePhotoRegistry(root=projectRoot) {
  const registry=JSON.parse(fs.readFileSync(path.join(root,'content/maenswer-space-photos.json'),'utf8'));
  if(!Array.isArray(registry.photos)||!registry.photos.length)fail('the verified photo library is empty.');
  if(new Set(registry.photos.map(photo=>photo.id)).size!==registry.photos.length)fail('duplicate photo identifiers.');
  return registry;
}

export function verifySpacePhoto(id,{root=projectRoot,registry=loadSpacePhotoRegistry(root)}={}) {
  const photo=registry.photos.find(item=>item.id===id);
  if(!photo)fail(`unregistered photo ${String(id)}. Use an actual photograph from maenswer.com.`);
  if(photo.origin!=='official-site-real-photo'||photo.visuallyReviewed!==true)fail(`${photo.id} has not been reviewed as a real facility photograph.`);
  const sourcePage=new URL(photo.sourcePage),sourceAsset=new URL(photo.sourceUrl);
  if(sourcePage.protocol!=='https:'||!['maenswer.com','www.maenswer.com'].includes(sourcePage.hostname))fail(`${photo.id} has an unverified official source page.`);
  if(sourceAsset.protocol!=='https:'||!['oopy.lazyrockets.com','maenswer.com','www.maenswer.com'].includes(sourceAsset.hostname))fail(`${photo.id} has an unverified source image URL.`);
  if(!/^\/assets\/maenswer-space\/[a-z0-9-]+\.(?:webp|jpe?g|png)$/.test(photo.src))fail(`${photo.id} has an invalid local path.`);
  const file=path.join(root,'public',photo.src.slice(1));
  if(!fs.existsSync(file))fail(`${photo.id} is missing from the public files.`);
  const digest=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if(digest!==photo.sha256)fail(`${photo.id} no longer matches the verified source bytes.`);
  if(!Number.isInteger(photo.width)||!Number.isInteger(photo.height)||photo.width<1||photo.height<1)fail(`${photo.id} needs valid source dimensions.`);
  return photo;
}

export function validateSpacePhotos({root=projectRoot,data,plan,home}={}) {
  data??=JSON.parse(fs.readFileSync(path.join(root,'content/blog-posts.json'),'utf8'));
  plan??=JSON.parse(fs.readFileSync(path.join(root,'content/blog-image-plan.json'),'utf8'));
  home??=fs.readFileSync(path.join(root,'public/index.html'),'utf8');
  const registry=loadSpacePhotoRegistry(root),checked=new Map(),used=new Set();let photographs=0,covers=0,thumbnails=0;
  for(const photo of registry.photos)checked.set(photo.id,verifySpacePhoto(photo.id,{root,registry}));
  const receiptPath=path.join(root,'content/maenswer-space-cover-provenance.json');
  const receipts=fs.existsSync(receiptPath)?JSON.parse(fs.readFileSync(receiptPath,'utf8')).covers:[];
  const thumbnailPlanPath=path.join(root,'content/blog-thumbnail-plan.json');
  const thumbnailPlan=fs.existsSync(thumbnailPlanPath)?JSON.parse(fs.readFileSync(thumbnailPlanPath,'utf8')):null;
  const thumbnailReceiptPath=path.join(root,'content/blog-thumbnail-provenance.json');
  const thumbnailReceipts=fs.existsSync(thumbnailReceiptPath)?JSON.parse(fs.readFileSync(thumbnailReceiptPath,'utf8')).thumbnails:[];
  const get=id=>{
    if(!checked.has(id))checked.set(id,verifySpacePhoto(id,{root,registry}));
    used.add(id);return checked.get(id);
  };
  for(const post of data.posts) {
    if(thumbnailPlan&&post.status==='published') {
      const image=post.thumbnail,design=thumbnailPlan.entries.find(item=>item.slug===post.slug),receipt=thumbnailReceipts.find(item=>item.postSlug===post.slug);
      if(!image||!design||!receipt)fail(`${post.slug} needs a rendered photo-led thumbnail.`);
      const ids=[design.photo,...(design.secondaryPhoto?[design.secondaryPhoto]:[])];
      if(image.origin!=='official-photo-editorial-design'||image.sourcePhotoId!==design.photo||JSON.stringify(image.sourcePhotoIds)!==JSON.stringify(ids))fail(`${post.slug} uses an unverified thumbnail source.`);
      if(!image.src.startsWith(`/assets/blog/${post.slug}/`)||image.src.includes('..')||!image.src.endsWith('.webp'))fail(`${post.slug} has an invalid thumbnail path.`);
      const file=path.join(root,'public',image.src.slice(1));
      if(!fs.existsSync(file)||receipt.src!==image.src||receipt.sha256!==crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'))fail(`${post.slug} has a missing or stale thumbnail.`);
      if(receipt.width!==image.width||receipt.height!==image.height||receipt.layout!==design.layout||JSON.stringify(receipt.headline)!==JSON.stringify(design.headline)||JSON.stringify(receipt.brand)!==JSON.stringify(thumbnailPlan.brand))fail(`${post.slug} needs its thumbnail rebuilt from the current design.`);
      if(receipt.sources.length!==ids.length)fail(`${post.slug} is missing thumbnail source records.`);
      for(const id of ids) {
        const photo=get(id),source=receipt.sources.find(item=>item.sourcePhotoId===id);
        if(!source||source.src!==photo.src||source.sha256!==photo.sha256||image.sourcePage!==photo.sourcePage)fail(`${post.slug} has incorrect thumbnail photo provenance.`);
      }
      if(design.icon!==undefined) {
        const art=receipt.art,artFile=path.join(root,thumbnailPlan.art.src);
        if(!art||art.src!==thumbnailPlan.art.src||art.icon!==design.icon||art.origin!=='ai-generated-editorial-illustration'||!fs.existsSync(artFile)||art.sha256!==crypto.createHash('sha256').update(fs.readFileSync(artFile)).digest('hex'))fail(`${post.slug} has an unverified illustrative thumbnail asset.`);
      }else if(receipt.art)fail(`${post.slug} has an unexpected thumbnail illustration.`);
      if(!image.alt?.trim()||!image.caption?.trim()||!image.sourceLabel?.trim())fail(`${post.slug} needs thumbnail explanations and credits.`);
      thumbnails++;
    }
    const design=plan.posts.find(item=>item.slug===post.slug);
    for(const image of post.images??[]) {
      if(!['photo','cover'].includes(image.kind))continue;
      const required=post.category==='space'||post.requiresRealSpacePhotos===true||image.subject==='maenswer-space'||Boolean(image.sourcePhotoId);
      if(!required)continue;
      if(!image.sourcePhotoId)fail(`${post.slug}/${image.placement} must use a registered actual space photograph, not generated or stock interiors.`);
      const photo=get(image.sourcePhotoId);
      if(image.sourcePage!==photo.sourcePage)fail(`${post.slug}/${image.placement} needs its official source page.`);
      if(/인공지능|연출/.test(image.disclosure??''))fail(`${post.slug}/${image.placement} mislabels an actual space photograph.`);
      if(image.kind==='photo') {
        if(image.src!==photo.src||image.origin!==photo.origin)fail(`${post.slug}/${image.placement} does not point to the registered actual photograph.`);
        if(image.width!==photo.width||image.height!==photo.height)fail(`${post.slug}/${image.placement} changes the original aspect ratio.`);
        photographs++;
      } else {
        if(!design?.cover||design.cover.sourcePhotoId!==photo.id||design.cover.photoSrc!==photo.src||image.origin!=='official-photo-design')fail(`${post.slug} uses an unverified photograph in its cover.`);
        if(!image.src.startsWith(`/assets/blog/${post.slug}/`)||image.src.includes('..')||!fs.existsSync(path.join(root,'public',image.src.slice(1))))fail(`${post.slug} is missing its actual-photo cover.`);
        const receipt=receipts.find(item=>item.postSlug===post.slug),coverFile=path.join(root,'public',image.src.slice(1));
        const coverDigest=crypto.createHash('sha256').update(fs.readFileSync(coverFile)).digest('hex');
        if(!receipt||receipt.src!==image.src||receipt.sourcePhotoId!==photo.id||receipt.sourcePhotoSha256!==photo.sha256||receipt.sha256!==coverDigest)fail(`${post.slug} has a stale or unverified cover. Rebuild the cover from the registered actual photograph.`);
        covers++;
      }
    }
  }
  const homeImages=[...home.matchAll(/<img\b[^>]*>/g)].map(match=>Object.fromEntries([...match[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map(attribute=>[attribute[1],attribute[2]])));
  for(const id of ['hero-space-photo','space-service-photo'])if(!homeImages.some(image=>image.id===id&&image['data-space-photo-id']))fail(`the homepage ${id} must use an actual registered space photograph.`);
  let homePhotographs=0;
  for(const image of homeImages.filter(image=>image['data-space-photo-id'])) {
    const photo=get(image['data-space-photo-id']);
    if(image.src!==photo.src)fail(`homepage image ${image.id??photo.id} does not match the verified photograph.`);
    homePhotographs++;
  }
  return {registeredPhotos:registry.photos.length,actualBlogPhotographs:photographs,actualPhotoCovers:covers,actualPhotoThumbnails:thumbnails,actualHomepagePhotographs:homePhotographs,uniquePhotosUsed:used.size,status:'passed'};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(validateSpacePhotos()));
