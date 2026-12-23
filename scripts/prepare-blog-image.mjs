import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const [source, publicUrl] = process.argv.slice(2);
if (!source || !publicUrl || !publicUrl.startsWith('/assets/blog/')) throw new Error('Provide a generated image path and /assets/blog/ output URL.');
const destination = path.resolve(root, 'public', publicUrl.replace(/^\/+/, ''));
const imageRoot = path.join(root, 'public/assets/blog') + path.sep;
if (!destination.startsWith(imageRoot) || path.extname(destination) !== '.webp') throw new Error('The output must be a WebP asset under public/assets/blog.');
if (!fs.statSync(source).isFile()) throw new Error('The generated source image is missing.');
fs.mkdirSync(path.dirname(destination), {recursive:true});
const converted = spawnSync('magick', [source, '-strip', '-quality', '82', destination], {encoding:'utf8'});
if (converted.status !== 0) throw new Error(converted.stderr || 'Image encoding failed.');
const identified = spawnSync('magick', ['identify', '-format', '%w %h', destination], {encoding:'utf8'});
if (identified.status !== 0) throw new Error(identified.stderr || 'Cannot read image dimensions.');
const [width, height] = identified.stdout.trim().split(/\s+/).map(Number);
if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new Error('Invalid image dimensions.');
console.log(JSON.stringify({src:publicUrl,width,height,bytes:fs.statSync(destination).size,path:path.relative(root,destination)}));
