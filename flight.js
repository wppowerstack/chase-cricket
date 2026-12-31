import {RADIUS} from "./timing.js"
import {Vector3} from 'three'
import {sprint} from './motion.js'
const v=(...a)=>new Vector3(...a),Y=v(0,1,0),{sin,cos,atan2,min,max,PI}=Math
const clamp=x=>max(0,min(1,x)),turn=(a,b,t)=>a+atan2(sin(b-a),cos(b-a))*t
function ease(x){const s=clamp(x);return s*s*(3-2*s)}
function intercept(player,point,time,caught){
 const start=player.start.clone(),facing=v(-point.x,0,1.54-point.z).normalize()
 const yaw=atan2(facing.x,facing.z),final=point.clone().setY(0).addScaledVector(facing,-.58)
 const travel=final.clone().sub(start),from=player.yaw??atan2(-start.x,-start.z),heading=atan2(travel.x,travel.z)
 const distance=travel.length(),windup=time+.28,release=time+.586
 const raised=v(.18,1.76,.29).applyAxisAngle(Y,yaw).add(final)
 const target=v(.12,.88,1.54),span=max(.33,raised.distanceTo(target)/28.5)
 const arrival=caught?time:release+span
 function glove(t){
  if(t<=time)return point.clone()
  if(caught)return point.clone().lerp(v(.04,1.29,.423).applyAxisAngle(Y,yaw).add(final),ease((t-time)/.25))
  const cocked=v(.267,1.42,-.41).applyAxisAngle(Y,yaw).add(final)
  if(t<windup)return point.clone().lerp(cocked,ease((t-time)/.28))
  if(t<release){
   const u=clamp((t-windup)/(release-windup))
   return cocked.lerp(raised,ease(u)).add(v(0,.185*sin(u*PI),0))
  }
  const u=clamp((t-release)/span)
  return raised.clone().lerp(target,u).add(v(0,4.905*span*span*u*(1-u),0))
 }
 function pose(t){
  const u=clamp((t-.206)/max(.048,time-.206)),progress=u*(.23+.77*u)
  const approach=ease((t-time+.38)/.38),gather=ease((t-time+.24)/.24),follow=ease((t-release)/.245)
  const running=ease((t-.164)/.27)*(1-approach)
  const root=start.clone().lerp(final,progress),angle=turn(turn(from,heading,ease((t-.18)/.25)),yaw,approach)
  const {feet,wave,hip}=sprint(distance*progress,running)
  const crouch=clamp(1.09-point.y)*approach*(1-ease((t-time)/.285))
  const lean=.39-.14*running+.82*crouch-(caught?0:.4*sin(clamp((t-time)/.586)*PI))+.25*follow
  hip.y+=-.368*crouch+.086*clamp((point.y-1.82)*4)*approach*(1-ease((t-time)/.19))
  const hand=glove(min(t,release)).sub(root).applyAxisAngle(Y,-angle)
  const hands=[-1,1].map(d=>{
   const arm=v(d*.207,.74,.46).lerp(v(.234*d,1.18+.25*d*wave,.324+.242*d*wave),running)
   const grip=hand.clone()
   if(caught||t<=time){grip.x+=d*.048;grip.y=max(.067,grip.y)}
   else if(d<0)grip.lerp(v(-.21,1.12,.45),ease((t-time)/.17))
   else grip.lerp(v(-.211,.81,.495),follow)
   return arm.lerp(grip,gather)
  })
  return {root,angle,hip,lean,hands,feet:feet.map((p,i)=>{p.x+=(i?.116:-.116)*(1-running);return p})}
 }
 return {glove,pose,arrival,release,caught}
}
// Integrate at 240 Hz. Record the rope event independently of the camera
// so the broadcast can follow the ball over the cushions and into the stands.
export const ROPE=68
const dt=1/240
export function shotPath(hit,error,direction,kind,line,field=[],choice=null){
 const timing=Math.abs(error),angle=choice?.angle??direction*(kind===2?1.03:.64)
 const {back=kind===2,loft=true,ramp=false,push=false,cross=false}=choice||{}
 const edge=hit.width>.037||hit.depth<.385||hit.depth>.705
 const glancing=clamp((timing-.057)/.081)
 const sweet=clamp(1-1.62*max(0,Math.abs(hit.depth-.563)-.043)-2.55*max(0,hit.width-.018))
 const across=max(0,-line*sin(angle)),late=clamp((-cos(angle)-.28)*1.35)
 const mismatch=back!==(kind===2)&&!ramp&&!cross
 const quality=clamp(sweet-.145*across-.122*Number(mismatch)-(loft?4.12:push?2:3.3)*timing)
 // Early contact closes the face toward leg. Late contact opens it toward third.
 const cut=angle-error*(push?1.6:3.08)
 const azimuth=edge?turn(cut,error<0?2.49:-1.92,.28+.51*glancing):cut
 const lengthBonus=[-1.9,.62,.28,-.86][kind]
 const batSpeed=(hit.speed??15)
 const kinetic=max(-1.25,min(1.25,(batSpeed-14)*.245))*(1-glancing)
 const incoming=max(-1.1,min(.65,((hit.bowling??34)-34)*.084))
 const power=(edge?7.9+quality*10:push?5+quality*10:loft?10+quality*26.7+kinetic+lengthBonus+incoming:7+quality*23.4+lengthBonus+incoming)*(1-late*(ramp?.122:.185))*(1-.29*glancing)
 const elevation=edge?(error>0?.42+.29*glancing:.056+.104*glancing):loft?.36+.276*quality+.065*sin(1.48*angle)+(ramp?.22:0)+error*1.55:ramp?.41:push?-.108:cross?-.142:-.039
 const p=hit.center.clone(),vel=v(sin(azimuth)*cos(elevation),sin(elevation),-cos(azimuth)*cos(elevation)).multiplyScalar(power)
 const samples=[p.clone()],bounces=[]
 let grounded=false,fielder=null,result=0,time=0,ropeTime=null,wall=false,rest=false,apex=p.y
 for(let i=1;i<=2400;i++){
  time=i*dt
  const prev=samples[i-1],r0=Math.hypot(prev.x,prev.z)
  if(rest){
   vel.multiplyScalar(max(0,1-(2.05+.017*vel.length())*dt/max(.001,vel.length())))
  }else{
   vel.multiplyScalar(Math.exp(-.00565*vel.length()*dt))
   vel.y-=9.81*dt
  }
  p.addScaledVector(vel,dt)
  let r=Math.hypot(p.x,p.z)
  apex=max(apex,p.y)
  if(ropeTime===null&&r>=ROPE){
   const u=clamp((ROPE-r0)/max(.000001,r-r0))
   const clearance=prev.y+(p.y-prev.y)*u
   if(!grounded&&clearance<RADIUS){
    const first=clamp((prev.y-RADIUS)/(prev.y-p.y))
    bounces.push({time:time-dt*(1-first),distance:r0+first*(r-r0)})
    grounded=true
   }
   result=grounded?4:6
   ropeTime=time-dt*(1-u)
   if(clearance<=RADIUS+.127){
    // Impact with the padded wedge flicks a rolling ball upward.
    p.y=.158+RADIUS;vel.x*=.73;vel.z*=.73
    vel.y=max(1.05,vel.length()*.17);rest=false
   }
  }
  if(p.y<=RADIUS&&vel.y<0){
   if(!grounded||vel.y<-.6)bounces.push({time,distance:r})
   grounded=true;p.y=RADIUS
   if(vel.y<-.79){
    vel.y*=-.43
    const loss=1-min(.22,.058+vel.y*.031)
    vel.x*=loss;vel.z*=loss
   }else {vel.y=0;rest=true}
  }
  if(ropeTime!==null){
   if(!wall&&r>=72.94&&r<73.25&&p.y<1.42){
    vel.x*=-.28;vel.z*=-.28;vel.y=max(vel.y,1.18);wall=true;rest=false
   }
   const seats=r>=76&&p.y<=1.98+(r-76)*.54
   samples.push(p.clone())
   if(seats||r>94||time-ropeTime>(result===6?1.65:.84))break
   continue
  }
  samples.push(p.clone())
  if(p.y>2.05)continue
  const run=max(0,time-.27),reach=.58+(run<1.164?2.75*run*run:6.4*run-3.72)
  for(const player of field){
   if((player.start.x-p.x)**2+(player.start.z-p.z)**2<=reach*reach){fielder=player;break}
  }
  if(fielder||(!field.length&&vel.length()<.12))break
 }
 const pickup=fielder?intercept(fielder,p,time,!grounded):null
 if(!result){
  const returned=pickup?.arrival??time+Math.hypot(p.x,p.z)/27+.55
  result=pickup?.caught?'W':returned<3.15?0:returned<6.03?1:2
 }
 const running=result===1||result===2
 const complete=max(pickup?.arrival??time,running?result*2.88+.39:0)
 // Continuous acceleration over 0.52 s. No time warp at contact.
 const lead=.29,rampTime=.52,middle=lead+rampTime/2
 const budget=result===6?3.85:result===4?3.45:result===2?3.35:result===1?2.72:2.25
 const playback=max(1,(complete-middle)/(budget-middle))
 const clock=t=>{
  const x=max(0,t-lead)
  return t+(playback-1)*(x<rampTime?x*x/(2*rampTime):x-rampTime/2)
 }
 const display=t=>{
  if(t<=lead||playback===1)return t
  if(t>=clock(lead+rampTime))return middle+(t-middle)/playback
  return lead+2*(t-lead)/(1+Math.sqrt(1+2*(playback-1)*(t-lead)/rampTime))
 }
 const resolved=display(ropeTime??max(time,running?result*2.88+.32:0))
 const land=display(time)
 return {running,result,edge,azimuth,fielder,pickup,time,playback,clock,land,resolved,apex,power,bounces,ropeTime,
  carry:bounces[0]?.distance??Math.hypot(p.x-hit.center.x,p.z-hit.center.z),
  duration:max(1.3,display(complete)+(ropeTime===null?.58:.35),resolved+.98),
  sample(t){
   const sim=clock(t)
   if(sim>=time&&pickup)return pickup.glove(sim)
   const j=max(0,sim/dt),i=min(samples.length-1,Math.floor(j))
   return samples[i].clone().lerp(samples[min(samples.length-1,i+1)],j%1)
  }}
}
