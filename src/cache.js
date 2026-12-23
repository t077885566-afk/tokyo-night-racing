// The normal browser HTTP cache cannot be erased by page JavaScript.
// Use an origin-scoped game cache prefix and a unique navigation URL instead.
export const GAME_CACHE_PREFIX='tokyo-night-racing-';
export const GAME_VERSION='1.3.2';
export function freshGameURL(href,now=Date.now()){
 const url=new URL(href);
 if(url.protocol!=='https:'&&url.protocol!=='http:')return null;
 url.searchParams.set('tnr_v',GAME_VERSION);
 url.searchParams.set('tnr_reload',String(now));
 return url.href;
}
export async function clearGameCaches(storage){
 if(!storage)return 0;
 const names=(await storage.keys()).filter(name=>name.startsWith(GAME_CACHE_PREFIX));
 const results=await Promise.allSettled(names.map(name=>storage.delete(name)));
 return results.filter(r=>r.status==='fulfilled'&&r.value).length;
}
export function installCacheControls(){
 const button=document.getElementById('refresh-game'),status=document.getElementById('cache-status');
 if(!button||!status)return;
 button.addEventListener('click',async()=>{
  if(button.disabled)return;
  button.disabled=true;
  status.textContent='正在清除遊戲快取並重新載入…';
  try{
   await Promise.race([clearGameCaches(window.caches),new Promise(resolve=>setTimeout(resolve,900))]);
  }catch{ /* Cache Storage may be unavailable in private/local-file contexts. */ }
  try{
   const url=freshGameURL(location.href);
   if(url)location.replace(url);
   else location.reload();
  }catch{
   status.textContent='無法自動重新載入，請關閉本頁後重新開啟最新版本。';
   button.disabled=false;
  }
 });
}
