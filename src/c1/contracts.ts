// Interface contracts only. No traffic scheduler is started.
export type XYZ = readonly [east:number,north:number,height:number]
export type Level = 'surface'|'raised'|'subsurface'|'unresolved'
export type Zone = string
export interface RoadNode {road:number; gmlId:string; level:Level; contacts:number[]; patches:number[]; region:number|null; zone:Zone; confirmed:boolean; zVerified:boolean}
export interface Patch {road:number; geometry:[number,number]; type:'1000'|'1010'|'1020'; level:Level; direction:'forward'|'reverse'|null; laneCount:number|null; confirmed:boolean; successors:number[]}
export interface Waypoint {road:number; lane:number; xyz:XYZ; level:Level; confirmed:boolean; zVerified:boolean}
export interface TravelArc {scope:'traffic'; start:number; end:number; connected:boolean; confirmed:boolean; direction:'forward'; evidence:string[]}
export interface Turn {from:number; to:number; movement:'left'|'right'|'straight'|'u-turn'; signal:string|null; yieldsTo:number[]; confirmed:boolean}
export interface Intersection {road:number; ports:number[]; turns:Turn[]; signals:string[]|null; priority:number[]|null}
export interface RampConnection {roads:[number,number];contacts:number[];direction:null|'forward'|'reverse';enabled:boolean;status:string}
export interface Signal {id:string;state:'red'|'amber'|'green'|'unknown';remainingSeconds:number|null;turns:Turn[]}
export interface SpawnPoint {zone:Zone;laneId:number;distanceM:number;level:Level;minimumGapM:number}
export interface SimulationProfile {drivingSide:'left';density:number;maxAgents:number;mobile:boolean;updateHz:number;regions:number[];permittedLevels:Level[];spawn:SpawnPoint[];recycle:SpawnPoint[];signals:Signal[];priorities:Turn[]}
export interface Vehicle {laneId:number|null;level:Level|null;distanceM:number;velocityMps:number;leader:string|null;route:number[];nextIntersection:number|null;signal:string|null;yieldTo:string[];active:boolean}
export interface TrafficPorts {
 selectLane(v:Vehicle,allowed:number[],profile:SimulationProfile):number|null
 follow(v:Vehicle,leader:Vehicle|null,dt:number):number
 turn(v:Vehicle,j:Intersection):Turn|null
 signal(s:Signal,v:Vehicle):boolean
 priority(v:Vehicle,t:Turn):boolean
 spawn(p:SpawnPoint,profile:SimulationProfile):Vehicle|null
 recycle(v:Vehicle):void
 updateDensity(profile:SimulationProfile,fps:number):void
 resolveLevel(xyz:XYZ,road:number):Level
}
export type RouteMode='Competition'|'FreeRoam'|'Sprint'|'TimeTrial'
