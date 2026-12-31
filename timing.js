export const RADIUS=.036, RELEASE=1.38, SWING=.198, PERFECT=.028, GOOD=.06, REACH=.14
export const factor=difficulty=>1-.18*difficulty
export function timingError(end,press,difficulty=0){
 return press===null?Infinity:(end-SWING-press)/factor(difficulty)
}
export const grade=e=>Math.abs(e)<=PERFECT?'Perfect':Math.abs(e)<=GOOD?'Good':(Math.abs(e)>REACH?'Too ':'')+(e>0?'Early':'Late')
// The inner track has a fixed scale, including the off-centre contact regions.
// Start the run-in during the delivery stride so fast bowling stays readable.
export function meterAt(end,difficulty,t){
 const center=end-SWING,unit=factor(difficulty),limit=REACH*unit
 const delta=t-center,slope=.285/limit
 const pos=delta< -limit?.395*Math.max(0,(t-RELEASE+.17)/(center-limit-RELEASE+.17)):.68+slope*delta
 return {position:100*Math.min(1,Math.max(0,pos)),half:100*PERFECT*unit*slope}
}
export function advance(t,elapsed,end,difficulty){
 const until=end-SWING-t,dt=Math.min(.11,Math.max(0,elapsed))
 if(until>.070001&&until-dt<.07)return until-.07
 if(until<=.070001&&until>=-.07)return Math.min(dt,.045*factor(difficulty))
 return dt
}
