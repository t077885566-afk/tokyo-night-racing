import {CatmullRomCurve3,Vector3} from 'three';
import {outline} from './c1/outline.js';
// Fuji geometry is an original simplified centerline based on real-world
// course topology, not an imported game level or surveyed GPS model.
// Reference: https://www.fsw.tv/driving/file/licence_text.pdf (course guide p.2).
const bay=[[-210,10,-125],[-180,11,-230],[-55,14,-270],[110,17,-242],[218,19,-158],[240,19,-20],[191,13,72],[120,10,102],[69,10,179],[-45,13,227],[-175,17,200],[-228,14,99],[-218,10,9]];
// Clockwise: home straight, opening right turn, sweeping 100R section,
// hairpin, 300R, technical chicane and final turn back onto the straight.
const fuji=[
 [-470,.35,-240],[-100,.35,-240],[300,.35,-240],[680,.35,-240],[755,.35,-239],[790,.35,-225],[802,.35,-193],[779,.35,-166],[715,.35,-150],
 [600,.35,-139],[520,.35,-105],[480,.35,-48],[506,.35,14],[573,.35,84],[590,.35,161],[560,.35,234],[494,.35,269],[405,.35,266],
 [345,.35,236],[316,.35,204],[288,.35,187],[254,.35,191],[240,.35,224],[268,.35,257],[328,.35,290],[345,.35,327],[299,.35,365],
 [181,.35,393],[38,.35,399],[-107,.35,365],[-243,.35,300],[-364,.35,219],[-415,.35,196],[-448,.35,213],[-476,.35,190],[-455,.35,151],[-474,.35,114],
 [-548,.35,65],[-590,.35,8],[-555,.35,-34],[-500,.35,-65],[-534,.35,-103],[-611,.35,-129],[-663,.35,-166],[-674,.35,-199],[-644,.35,-230],[-593,.35,-240]
];
export const TRACKS=[
 {id:'bay',name:'東京灣環狀線',english:'BAY LOOP',kicker:'湾岸環状線　/　01',description:'夜間都市 · 高架環狀線',coords:bay,theme:'city',roadWidth:16.6},
 {id:'fuji',name:'富士國際賽車場',english:'FUJI SPEEDWAY',kicker:'富士スピードウェイ　/　02',description:'真實賽場改編 · 4.563 km',coords:fuji,theme:'circuit',targetLength:4563,roadWidth:16.6},
 // C1 has its own surveyed-course physics; this outline only feeds the menu and minimap.
 {id:'c1',name:'東京 C1 都心環狀線',english:'TOKYO C1',kicker:'都心環状線　/　03',description:'PLATEAU 實景城市 · 4.195 km',coords:outline,theme:'c1',roadWidth:9}
];
export const getTrack=(id)=>TRACKS.find(t=>t.id===id)||TRACKS[0];
export function createTrackCurve(track){
 const c=new CatmullRomCurve3(track.coords.map(p=>new Vector3(...p)),true,track.theme==='city'?'catmullrom':'centripetal',.5);
 c.arcLengthDivisions=4000;c.updateArcLengths();
 if(track.targetLength){const scale=track.targetLength/c.getLength();c.points.forEach(p=>{p.x*=scale;p.z*=scale});c.updateArcLengths()}
 return c;
}
export function trackMap(curve,count=220){
 const points=Array.from({length:count},(_,i)=>curve.getPointAt(i/count));
 const xs=points.map(p=>p.x),zs=points.map(p=>p.z);
 const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
 return {points,cx:(minX+maxX)/2,cz:(minZ+maxZ)/2,width:maxX-minX,height:maxZ-minZ};
}
