// Mobile-specific arcade controls, independent of keyboard and race physics.
export const DRIFT_WINDOW=.85, DRIFT_RELEASE=.22, MIN_DRIFT_SPEED=16;
export function createMobileAssist(){
 let nitro=false,arm=0,drifting=false,release=0;
 return {
  toggleNitro(energy){nitro=!nitro&&energy>0;return nitro},
  brakeTap(){arm=DRIFT_WINDOW},
  clear(){nitro=false;arm=0;drifting=false;release=0},
  get nitro(){return nitro},
  get driftReady(){return arm>0||drifting},
  step(dt,{steer,speed,energy}){
   if(energy<=0)nitro=false;
   if(speed<=MIN_DRIFT_SPEED){drifting=false;release=0}
   const turning=Math.abs(steer)>.1;
   if(arm>0&&turning&&speed>MIN_DRIFT_SPEED){drifting=true;arm=0;release=DRIFT_RELEASE}
   if(drifting){
    if(turning)release=DRIFT_RELEASE;
    else{release-=dt;if(release<=0)drifting=false}
   }
   arm=Math.max(0,arm-dt);
  },
  finishFrame(energy){if(energy<=0)nitro=false},
  apply(drive){
   // Tapping nitro frees the throttle thumb; braking temporarily overrides it.
   const autoBoost=nitro&&!drive.brake;
   return {...drive,accel:drive.brake?false:drive.accel||autoBoost,boost:drive.boost||autoBoost,drift:drive.drift||drifting};
  }
 };
}
