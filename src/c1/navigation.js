import {configure,findPath} from './network.js'
import {competition} from './competition.js'
// Closed course permissions have no effect on the roadGraph / laneGraph stores.
export function routeFor(mode,course,{from=0,to=course.rows.length-1}={}){
 if(mode==='FreeRoam')return {...configure(mode),scope:'traffic',search:(verifiedGraph,a,b)=>findPath(verifiedGraph,a,b,'traffic')}
 if(!['Competition','Sprint','TimeTrial'].includes(mode))throw Error('Unknown mode')
 const n=course.rows.length-1
 if(mode==='Sprint'&&(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to>n||to<=from))throw RangeError('Choose forward bounds in the closed route')
 return {scope:'GameDesigned',mode,realNavigation:false,loop:mode!=='Sprint',laps:mode==='Competition'?3:1,
  opponents:mode==='Competition'?5:0,from:mode==='Sprint'?from:0,to:mode==='Sprint'?to:n,
  ...mode==='Competition'?{create:()=>competition(course)}:{}}
}
