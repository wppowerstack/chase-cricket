import {Euler,Vector3} from "three"
// Single-camera measurements, expressed in the batsman's local frame.
// Position and depth at contact still come from the ball and blade solver.
import tracks from './tracks.json' with {type:'json'}
const sat=x=>Math.min(1,Math.max(0,x))
const ease=x=>sat(x)**2*(3-2*sat(x))
const lerp=(a,b,t)=>a+(b-a)*t
function channel(track,f,k){
 const i=Math.floor(f),u=f-i
 const at=j=>track[Math.max(0,Math.min(track.length-1,i+j))][k]
 const a=at(0),b=at(1)
 return lerp(a,b,ease(u))+.5*u*(1-u)*((b-at(-1))*(1-u)-(at(2)-a)*u)
}
// Each row stores two translation/foreshortening measures, trunk angle,
// two grip displacements and shoulder slope. Sample at the simulation time,
// even on a late swing or replay. Do not run inference on the device.
export function retarget(name,dt,hip,feet,toes,grip,turn,lean,low,style){
 const trace=tracks[name]
 if(!trace||dt<=-.198||dt>=.91)return
 const drive=name==='Cover drive',sweep=name==='Sweep'
 const fade=1-ease((dt-.42)/.49),w=ease((dt+.198)/.146)*fade
 const f=Math.min(14,5+dt*25)
 const [x,y,angle,reach,lift,slope]=[0,1,2,3,4,5].map(k=>channel(trace,f,k))
 const [rear,front]=feet
 const post=ease(dt/.285),frontLoad=ease((dt+.18)/.23)
 const blend=style.push?.51:style.loft?.72:1
 // Retain both the exact impact and its incoming/outgoing tangent.
 const hands=w*blend*ease((Math.abs(dt)-.018)/.105)
 let roll,elbow,kneel=0,heel=0,nod
 if(drive){
  hip.z-=w*(Math.min(x,.26)-.08)*.55
  hip.y=lerp(hip.y,.76+.68*y-.038*low+.04*post,w*.73)
  lean=lerp(lean,angle*.85+.07*low,w*.84)
  roll=.54*slope
  elbow=.88+Math.min(.36,slope)
  nod=-.12*(1-post)
  grip.z=lerp(grip.z,hip.z-reach,hands*.74)
  grip.y=lerp(grip.y,hip.y+lift+.026,hands*.74)
  heel=w*frontLoad*.41
  toes[0]=lerp(toes[0],2.23+.36*post,heel)
 }else if(sweep){
  // Front foot stays planted. Drop onto the trailing knee, keep the
  // pelvis down through the finish, then release into recovery/running.
  kneel=w*(.92+.08*frontLoad)
  hip.y=lerp(hip.y,.58+.64*(x-.61)+.05*(1-low),w)
  hip.z-=.053*w
  lean=lerp(lean,.62+(.4-y)*1.3+.09*low-.15*post,w)
  turn=lerp(turn,2.89-angle*.86+.49*post,w)
  roll=slope*.73-.12*angle
  elbow=.41+1.28*slope
  nod=-.185+.11*post
  toes[0]=lerp(toes[0],3.03,kneel)
  heel=kneel
  rear.z=lerp(rear.z,.32,kneel)
  rear.x=lerp(rear.x,hip.x+.045,kneel)
  grip.x=lerp(grip.x,hip.x+reach,hands*.68)
  grip.y=lerp(grip.y,hip.y+lift+.06,hands*.72)
 }else{
  // The lateral component of the glove arc drives the chest rotation.
  hip.x+=x*w*.65
  hip.y=lerp(hip.y,.703+.61*y,w*.82)
  turn=lerp(turn,3.17-1.14*reach+.56*post,w*.88)
  lean=lerp(lean,.2+.18*angle-.15*post,w*.75)
  roll=.42*slope-.27*angle
  elbow=.43+.56*slope
  nod=-.1+.1*post
  heel=.37*w*post
  toes[1]=lerp(toes[1],3.1+.39*post,w*.7)
  grip.x=lerp(grip.x,hip.x+reach-.16*post,hands*.66)
  grip.y=lerp(grip.y,hip.y+lift+.085,hands*.75)
 }
 rear.y=lerp(rear.y,.111,heel)
 return {turn,lean,roll:roll*w,nod:nod*w,elbow:elbow*w,kneel,heel,weight:w}
}

// Keep the grip in front of the jersey on the way down. Resolve against
// the moving chest plane, fading the correction out before ball contact.
export function clearance(hip,grip,m,dt){
 const {sin,cos}=Math
 const {lean,turn,weight}=m
 const nx=sin(turn)*cos(lean),ny=-sin(lean),nz=cos(turn)*cos(lean)
 const depth=nx*(grip.x-hip.x)+ny*(grip.y-hip.y)+nz*(grip.z-hip.z)
 const shift=Math.max(0,.292-depth)*ease((Math.abs(dt)-.017)/.061)*weight
 grip.x+=nx*shift;grip.z+=nz*shift
}

// Project the two hand anchors into shoulder reach as the arms extend.
// One rigid bat is shared by both arms, so move the grip as a unit.
export function extension(hip,grip,q,m,dt){
 const weight=m.weight*ease((Math.abs(dt)-.017)/.058)
 if(!weight)return
 const rot=new Euler(m.lean,m.turn,m.roll,'YXZ')
 for(const sign of [-1,1]){
  const shoulder=new Vector3(sign*.196,.483,.014).applyEuler(rot).add(hip)
  const offset=new Vector3(0,sign*.054,0).applyQuaternion(q).add(grip).sub(shoulder)
  const r=offset.length()
  if(r>.602)grip.addScaledVector(offset,weight*(.602/r-1))
 }
}
