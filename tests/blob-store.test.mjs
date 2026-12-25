import test from 'node:test';
import assert from 'node:assert/strict';
import {BlobNotFoundError,BlobPreconditionFailedError} from '@vercel/blob';
import {readBlobJson,isWriteConflict} from '../lib/cms-store.mjs';

const download=(value,etag)=>({stream:new Response(JSON.stringify(value)).body,blob:{etag}});

test('private Blob validators preserve conditional writes and retry body/version races',async()=>{
  const strong=await readBlobJson('test.json',{getBlob:async()=>download({revision:1},'"one"'),headBlob:async()=>assert.fail('Strong validators need no extra metadata request')});
  assert.deepEqual(strong,{value:{revision:1},version:'"one"'});
  const weak=await readBlobJson('test.json',{getBlob:async()=>download({revision:1},'W/"one"'),headBlob:async()=>({etag:'"one"'})});
  assert.deepEqual(weak,{value:{revision:1},version:'"one"'});
  let reads=0;
  const raced=await readBlobJson('test.json',{getBlob:async()=>{reads++;return download({revision:reads},`W/"${reads}"`);},headBlob:async()=>({etag:'"2"'})});
  assert.equal(reads,2);assert.deepEqual(raced,{value:{revision:2},version:'"2"'});
  await assert.rejects(readBlobJson('test.json',{getBlob:async()=>download({revision:1},'W/"old"'),headBlob:async()=>({etag:'"new"'})}),{status:503});
  let deletedReads=0;
  assert.deepEqual(await readBlobJson('test.json',{getBlob:async()=>++deletedReads===1?download({},'W/"deleted"'):null,headBlob:async()=>{throw new BlobNotFoundError();}}),{value:null,version:'initial'});
  assert.equal(isWriteConflict(new BlobPreconditionFailedError()),true);
  assert.equal(isWriteConflict({status:412}),true);assert.equal(isWriteConflict({statusCode:409}),true);
  assert.equal(isWriteConflict(new Error('network unavailable')),false);
});
