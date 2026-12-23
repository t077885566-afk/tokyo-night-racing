// Multiple active pointer IDs are independent, including two on the same action.
export function createTouchInput(){
 const pointers=new Map();
 return {
  press(id,action){pointers.set(id,action)},
  release(id){pointers.delete(id)},
  clear(){pointers.clear()},
  has(action){return [...pointers.values()].includes(action)}
 };
}
export function combineDrive(keys,touch,steeringInput){
 const down=(...codes)=>codes.some(code=>keys.has(code));
 return {
  accel:down('KeyW','ArrowUp')||touch.has('accel'),
  brake:down('KeyS','ArrowDown')||touch.has('brake'),
  steer:Math.max(-1,Math.min(1,steeringInput(keys)+Number(touch.has('left'))-Number(touch.has('right')))),
  boost:down('ShiftLeft','ShiftRight')||touch.has('boost'),
  drift:down('Space')||touch.has('drift')
 };
}
