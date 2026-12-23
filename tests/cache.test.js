import {test} from 'node:test';
import assert from 'node:assert/strict';
import {freshGameURL,clearGameCaches,GAME_CACHE_PREFIX} from '../src/cache.js';
test('hosted game reloads with a unique query, preserving other parameters and fragment',()=>{
 const x=new URL(freshGameURL('https://example.com/game.html?lang=zh#menu',123));
 assert.equal(x.pathname,'/game.html');assert.equal(x.searchParams.get('lang'),'zh');assert.equal(x.searchParams.get('tnr_v'),'1.3.3');assert.equal(x.searchParams.get('tnr_reload'),'123');assert.equal(x.hash,'#menu');
 assert.notEqual(freshGameURL(x.href,124),x.href);
});
test('local files reload normally instead of inventing hosted URLs',()=>{
 assert.equal(freshGameURL('file:///game.html',123),null);
 assert.equal(freshGameURL('blob:https://example.com/abc',123),null);
});
test('clearing game cache never deletes other site caches or settings',async()=>{
 const deleted=[];
 const mock={keys:async()=>[GAME_CACHE_PREFIX+'v1','unrelated-cache','not-'+GAME_CACHE_PREFIX],delete:async key=>{deleted.push(key);return true}};
 assert.equal(await clearGameCaches(mock),1);
 assert.deepEqual(deleted,[GAME_CACHE_PREFIX+'v1']);
 assert.equal(await clearGameCaches(undefined),0);
});
