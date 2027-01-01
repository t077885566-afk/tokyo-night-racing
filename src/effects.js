// Picture effects the driver can switch one by one. Untouched switches follow the quality level.
const KEY='tnr.effects'
export const EFFECTS=['bloom','grade','smoke','mirror']
export function normalizeEffects(raw){
 const r=raw&&typeof raw==='object'?raw:{};return Object.fromEntries(EFFECTS.map(k=>[k,typeof r[k]==='boolean'?r[k]:null]))
}
export function loadEffects(store){try{return normalizeEffects(JSON.parse((store??localStorage).getItem(KEY)))}catch{return normalizeEffects()}}
export function saveEffects(chosen,store){try{(store??localStorage).setItem(KEY,JSON.stringify(chosen))}catch{}}
/** What is really on: the driver's choice, otherwise what suits the quality level. */
export function resolveEffects(chosen,quality,mobile=false){
 const low=quality==='low',usual={bloom:!low,grade:!(low&&mobile),smoke:true,mirror:!low&&!mobile}
 return Object.fromEntries(EFFECTS.map(k=>[k,chosen[k]??usual[k]]))
}
/** Wires the switches inside `root`; `chosen` is changed in place. Returns a function that redraws them; call it once the game is ready. */
export function bindEffectControls(root,chosen,resolved){
 const boxes=EFFECTS.map(k=>root.querySelector(`input[name=${k}]`)),show=()=>{const on=resolved();for(const b of boxes)b.checked=on[b.name]}
 for(const b of boxes)b.addEventListener('change',()=>{chosen[b.name]=b.checked;saveEffects(chosen)})
 root.querySelector('#effect-reset').addEventListener('click',()=>{Object.assign(chosen,normalizeEffects());saveEffects(chosen);show()})
 return show
}
