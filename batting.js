import {retarget,clearance,extension} from './captured.js'
import {Vector3,Quaternion,Matrix4} from 'three'
import {selectShot} from './shots.js'
import {RADIUS,SWING,REACH,timingError,RELEASE} from './timing.js'
import {trajectory} from './motion.js'
const v=(...a)=>new Vector3(...a),cl=x=>Math.min(1,Math.max(0,x)),smooth=x=>cl(x)**2*(3-2*cl(x))
const {sin,cos,PI}=Math
function arc(a,b,c,velocity,t,finish){
 if(t<=0){
  const u=cl(1+t/SWING)
  return a.lerp(b,smooth(u)).addScaledVector(velocity,SWING*u*u*(u-1))
 }
 const u=cl(t/finish)
 return b.clone().lerp(c,smooth(u)).addScaledVector(velocity,finish*u*(1-u)**2)
}
// Transport the blade along great-circle segments so a full stroke never
// contracts to a nearly zero direction vector on the way to the shoulder.
function along(a,b,w){
 const axis=a.clone().cross(b),theta=Math.atan2(axis.length(),a.dot(b))
 return a.clone().applyAxisAngle(axis.normalize(),theta*w)
}
export function swingPose(t,d){
 const {shot,line,kind,height,dir}=d
 const style=d.choice||selectShot(dir*(kind===2?1.03:.64),'loft',kind)
 const {angle,back,sweep,cross,ramp,loft,push,name}=style
 const err=timingError(d.endAt,shot,d.diff)
 const committed=shot!==null&&t>=shot,playable=Math.abs(err)<=REACH
 const signed=committed&&playable?err/REACH:0
 // Early strokes meet the ball in front. Late strokes let it travel closer
 // to the pads. Steer the actual bat through that point, never enlarge its box.
 const shift=-.142*signed
 const offset=shift*d.duration*(d.delivery?(d.delivery.pitchAt+d.delivery.loss*(1-d.delivery.pitchAt))/(d.delivery.span*d.delivery.loss):1/17.4)
 const impactTime=playable?d.endAt+offset:shot+SWING
 const span=Math.max(.043,impactTime-shot)
 const delta=t-impactTime
 const dt=!committed?-10:delta<0?delta*SWING/span:delta
 const wind=smooth((t-.45)/.99),start=smooth((dt+SWING)/SWING)
 const follow=smooth(dt/.39),settle=smooth((dt-.49)/.51)
 const plant=smooth((t-d.endAt+.485)/.306),load=wind*(1-start)
 const low=cl((.63-height)/.46),reach=line*.183,lateral=sin(angle)
 const weight=smooth((dt+SWING)/.253),drive=weight*(1-.55*settle)
 const cut=name.includes('cut'),reverse=name==='Reverse sweep',leg=name==='Flick'||name==='Leg glance'
 const high=loft||ramp||name==='Upper cut',pull=cross&&!cut&&!reverse
 const backStep=(kind===2?1:0)*(1-start)+Number(back)*start
 const pivot=push?.18:ramp?.23:pull?1.15:cut||reverse?.24:leg?.88:.62-.32*lateral
 const turn=2.32-.21*load+.14*plant+.43*weight+pivot*follow*(1-.66*settle)
 const crouch=(sweep?.214:ramp?.166:cross?.115:0)*start*(1-.82*follow)
 const bend=crouch+(sweep?.085:0)*start*(1-settle)+(.044+.066*low)*start
 const hip=v(-.434+(.046+reach)*plant+(.073-(cross?.115:0))*drive-.057*lateral*follow,
  .905-.024*plant-.021*load-bend+.066*follow,
  .066-(.156-.121*backStep)*plant-.076*drive)
 const lean=.266+.044*load+.042*plant+(.176*low+.073)*start-.225*follow+.08*settle
 const pickup=smooth((t-d.endAt+.56)/.39)
 // Settle the hands towards the anticipated line before a late decision.
 const ready=smooth(((committed?shot:t)-d.endAt+.214)/.182)
 const base=v(-.118+.084*wind+reach*.7*plant,.857+.199*wind+.084*pickup,.057+.122*wind-.124*plant)
 base.lerp(v(-.235+line*.22,.968-.134*low,-.153),ready*.78)
 const target=d.delivery&&playable?trajectory((impactTime-RELEASE)/d.duration,d.delivery):v(line*.305,RADIUS+height,-.41+shift)
 const face=-angle*.5+.29*signed
 const fault=Math.abs(signed)**1.55
 const tilt=cross?.21+.35*low:ramp?.42+.26*low:kind===2?.28:.885
 const strike=v(Math.sqrt(1-tilt**2),-tilt,ramp?-.21:cut?.125:leg?-.156:-.04).normalize()
 const depth=.554+.061*low+(signed>0?.118:-.159)*fault
 const bladeSide=strike.clone().negate().cross(v(sin(face),0,cos(face))).normalize()
 const impact=target.addScaledVector(strike,-depth).addScaledVector(bladeSide,.053*signed*fault)
 const travel=reverse?.73:cut?.55:leg?-.64:pull?-.81:ramp?.08:lateral*.48
 const finish=v(-.36+travel*.59,high?1.585:cross?1.21:1.438,-.54+.14*Math.abs(lateral))
 const endAxis=v(travel*1.18-.56,high?1.04:cross?.26:.79,cross?.47:.11)
 if(name==='Pull'||name==='Sweep')endAxis.set(-.67,high?1.04:name==='Sweep'?.65:.84,.85)
 if(reverse||cut)endAxis.set(.88,high?.84:.32,-.46)
 if(ramp)endAxis.set(.51,.76,.39)
 if(push){finish.lerp(impact,.6);endAxis.set(travel,-.56,-.87)}
 if(name==='Hook')finish.set(-.832,1.558,-.21)
 if(name==='Pull'&&!loft)finish.set(-.91,1.203,-.231)
 if(name==='Sweep')finish.set(-.867,.996,-.346)
 if(reverse)finish.set(.125,1.056,-.537)
 if(name==='Leg glance')finish.set(-.686,1.09,-.28)
 if(ramp)finish.set(-.206,1.346,-.29)
 if(name==='Cover drive'&&!loft)finish.set(-.107,1.455,-.604)
 if(push)finish.lerp(impact,.37)
 finish.lerp(impact,.27*fault)
 const speed=push?2.2:ramp?3.24:high?5.22:4.42
 const grip=arc(base,impact,finish,v(travel*speed*.61,high?.83:-.16,-speed),dt,push?.26:.35)
 const cock=v(.18,-.86,.169).lerp(v(.36,.31+.17*pickup,.52),wind).normalize()
 cock.lerp(v(.67,-.51,.54),ready).normalize()
 // A delayed wrist release changes to extension through the ball. Use a shared
 // angular tangent on either side of impact, then roll over toward the finish.
 const tangent=v(travel*.55,high?.135:-.08,-1)
 tangent.addScaledVector(strike,-tangent.dot(strike)).normalize()
 const rate=push?8.4:ramp?10:high?15.3:13.6
 const hinge=strike.clone().cross(tangent).normalize()
 let axis
 if(dt<=0){
  const u=cl(1+dt/SWING)
  const tail=strike.clone().applyAxisAngle(hinge,-rate*SWING/3)
  const a=along(cock,tail,u),b=along(tail,strike,u)
  axis=along(along(cock,a,u),along(a,b,u),u)
 }else{
  const reach=push?.75:1.18,delay=reach/rate
  const theta=dt<=delay?rate*dt:reach+.5*(1-Math.exp(-(dt-delay)*rate*2))
  const extended=strike.clone().applyAxisAngle(hinge,theta)
  axis=along(extended,endAxis.normalize(),smooth((dt-.028)/(push?.235:.343)))
 }
 grip.lerp(v(hip.x+.3,.88,-.318),settle)
 axis=along(axis,v(.34,-.8,-.48).normalize(),settle).normalize()
 // Keep the toe clear of the turf on yorkers.
 grip.y=Math.max(grip.y,.016-.765*axis.y)
 const up=axis.clone().negate(),a=face
 const anchor=v(0,0,-1)
 const palm=strike.clone().negate().cross(v(sin(a),0,cos(a))).normalize()
 let side
 if(dt<=0){
  // Parallel transport from the loaded position, away from the singularity
  // of a fixed forward axis as the hands drop past the hip.
  const reference=v(1,0,0).applyQuaternion(new Quaternion().setFromUnitVectors(anchor,cock))
  const flat=reference.clone().applyQuaternion(new Quaternion().setFromUnitVectors(cock,strike))
  const roll=Math.atan2(flat.clone().cross(palm).dot(strike),flat.dot(palm))
  side=reference.applyQuaternion(new Quaternion().setFromUnitVectors(cock,axis)).applyAxisAngle(axis,roll*start)
 }else{
  palm.applyQuaternion(new Quaternion().setFromUnitVectors(strike,anchor))
  const twist=(Math.atan2(palm.y,palm.x)+(pull?.76:leg?.52:cut?-.38:.17)*follow)*(1-settle)
  side=v(cos(twist),sin(twist),0).applyQuaternion(new Quaternion().setFromUnitVectors(anchor,axis))
 }
 const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,up,side.clone().cross(up)))
 const lift=sin(PI*plant)**2
 const rear=v(-.371+plant*backStep*.132*line-.035*follow,.072*lift*backStep+.036*pivot*follow,.315+.095*plant*backStep+.061*follow)
 const front=v(-.439+(reach+.037)*plant,.083*lift,-.238-(.323-.24*backStep+.07*(kind===0))*plant)
 const toes=[1.43+pivot*.81*follow,2.11+(.53-.225*line)*plant+.22*weight]
 const watch=2.84+.18*plant+.13*start+(.09-angle)*smooth((dt-.04)/.46)*.56
 const feet=[rear,front]
 const motion=retarget(name,dt,hip,feet,toes,grip,turn,lean,low,style)
 // Start a little deeper in the crease. This offset is shared before
 // the user commits, including the pre-shot frames in replay.
 const guard=.158*(1-start+.52*start*settle)
 const space=guard+(motion?(sweep?.277:pull?.129:.206)*start*(1-.65*follow)*(1-smooth((dt-.46)/.45)):0)
 hip.z+=space
 rear.z+=.158
 front.z+=.158
 if(motion){
  clearance(hip,grip,motion,dt)
  extension(hip,grip,q,motion,dt)
  grip.y=Math.max(grip.y,.016-.765*axis.y)
 }
 return {impactTime,hip,turn:motion?.turn??turn,lean:motion?.lean??lean,feet,toes,grip,q,watch,motion,end:grip.clone().add(axis)}
}
export function sweep(d,path,from,to){
 if(d.shot===null||Math.abs(timingError(d.endAt,d.shot,d.diff))>REACH)return null
 const a=Math.max(from,d.shot,d.endAt-.064),b=Math.min(to,d.endAt+.064)
 if(a>b)return null
 const n=Math.max(1,Math.ceil((b-a)*1800))
 for(let i=0;i<=n;i++){
  const t=a+(b-a)*i/n,center=path((t-RELEASE)/d.duration),pose=swingPose(t,d)
  const p=center.clone().sub(pose.grip).applyQuaternion(pose.q.invert())
  const distance=Math.hypot(Math.max(0,Math.abs(p.x)-.0555),Math.max(0,Math.abs(p.y+.476)-.285),Math.max(0,Math.abs(p.z)-.0305))
  if(distance<=RADIUS){
   const prev=swingPose(t-.002,d),depth=-p.y
   const spot=m=>m.grip.clone().lerp(m.end,depth)
   const speed=spot(pose).distanceTo(spot(prev))/.002
   // Keep the first physical touch for playback. Estimate strike quality
   // at the centre of the contact interval, avoiding a corner bias on cuts.
   const at=pose.impactTime,middle=swingPose(at,d)
   const local=path((at-RELEASE)/d.duration).sub(middle.grip).applyQuaternion(middle.q.invert())
   return {distance,width:Math.abs(local.x),depth:-local.y,t,center,speed,bowling:d.delivery?.speed}

  }
 }
 return null
}
