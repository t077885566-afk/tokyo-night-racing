// Reverse gear and wrong-way detection shared by every circuit.
// Forward driving never passes through reverseSpeed(), so its feel is untouched.
export const REVERSE_MAX=25/3.6, REVERSE_HOLD=.3, WRONG_WAY_DELAY=1.2
/** Updates c.gear (D/N/R) and returns true while the car is in reverse.
 * Braking only selects R after the car has stood still for REVERSE_HOLD. */
export function shift(c,input,dt){
 if(c.speed>0){c.gear='D';c.hold=0}
 else if(c.speed<0){c.gear='R';c.hold=0}
 else if(input.accel||!input.brake){c.gear=input.accel&&!input.brake?'D':'N';c.hold=0}
 else if(c.gear!=='R'){c.hold=(c.hold||0)+dt;c.gear=c.hold>=REVERSE_HOLD?'R':'N'}
 return c.gear==='R'
}
/** Signed speed in reverse: throttle stops the car first, it never jumps to forward. */
export function reverseSpeed(v,input,dt){
 if(input.accel)return Math.min(0,v+14*dt)
 if(input.brake)return Math.max(-REVERSE_MAX,v-5*dt)
 return Math.min(0,v+(3.8-.085*v)*dt)
}
/** along: m/s in race direction; facing: cosine between car and race direction. */
export function wrongWay(c,along,facing,dt){
 c.astray=along<-1||facing<-.3?(c.astray||0)+dt:0
 return c.wrong=c.astray>=WRONG_WAY_DELAY
}
