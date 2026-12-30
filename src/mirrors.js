// Driver's mirror preferences, shared by the menu, the C1 cabin and the older cockpits.
const KEY='tnr.mirrors',KINDS=['left','center','right'],MODES=['both','glass','off']
export const MIRROR_LIMITS={yaw:25,pitch:12,zoom:[.6,1.6]}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,a,b,d)=>typeof v==='number'&&Number.isFinite(v)?clamp(v,a,b):d
/** Accepts anything (old or broken saves included) and returns complete, safe settings. Angles in degrees. */
export function normalizeMirrors(raw){
 const r=raw&&typeof raw==='object'?raw:{},out={mode:MODES.includes(r.mode)?r.mode:'both',zoom:num(r.zoom,...MIRROR_LIMITS.zoom,1)}
 for(const k of KINDS)out[k]={yaw:num(r[k]?.yaw,-MIRROR_LIMITS.yaw,MIRROR_LIMITS.yaw,0),pitch:num(r[k]?.pitch,-MIRROR_LIMITS.pitch,MIRROR_LIMITS.pitch,0)}
 return out
}
export function loadMirrors(store){try{return normalizeMirrors(JSON.parse((store??localStorage).getItem(KEY)))}catch{return normalizeMirrors()}}
export function saveMirrors(settings,store){try{(store??localStorage).setItem(KEY,JSON.stringify(settings))}catch{}}
/** Wires the controls inside `root`; `settings` is changed in place. */
export function bindMirrorControls(root,settings){
 const q=s=>root.querySelector(s);let kind='center'
 const show=()=>{
  root.querySelectorAll('input[name=mirrorMode]').forEach(i=>i.checked=i.value===settings.mode)
  root.querySelectorAll('input[name=mirrorKind]').forEach(i=>i.checked=i.value===kind)
  q('#mirror-yaw').value=settings[kind].yaw;q('#mirror-pitch').value=settings[kind].pitch;q('#mirror-zoom').value=settings.zoom
 }
 const done=()=>{saveMirrors(settings);show()}
 root.querySelectorAll('input[name=mirrorMode]').forEach(i=>i.addEventListener('change',()=>{settings.mode=i.value;done()}))
 root.querySelectorAll('input[name=mirrorKind]').forEach(i=>i.addEventListener('change',()=>{kind=i.value;show()}))
 for(const k of ['yaw','pitch'])q('#mirror-'+k).addEventListener('input',e=>{settings[kind][k]=+e.target.value;done()})
 q('#mirror-zoom').addEventListener('input',e=>{settings.zoom=+e.target.value;done()})
 q('#mirror-reset').addEventListener('click',()=>{Object.assign(settings,normalizeMirrors({mode:settings.mode}));done()})
 show()
}
