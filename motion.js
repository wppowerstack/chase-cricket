import {RADIUS,RELEASE} from "./timing.js"
import {Vector3,Euler} from 'three'
const v=(...p)=>new Vector3(...p),{PI,sin,cos,min,max}=Math
const clamp=x=>max(0,min(1,x)),blend=(a,b,t)=>a+(b-a)*t
const smooth=x=>clamp(x)**2*(3-2*clamp(x)),interval=(x,a,b)=>smooth((x-a)/(b-a))
function track(t,keys){
 if(t<=keys[0][0])return keys[0][1]
 let i=0
 while(i+1<keys.length&&t>keys[i+1][0])i++
 if(i+1===keys.length)return keys[i][1]
 let [a,s]=keys[i],[b,e]=keys[i+1],f=(t-a)/(b-a)
 const tangent=j=>{
  const k=keys[j],p=keys[j-1],n=keys[j+1]
  if(!n||!p)return 0
  const left=(k[1]-p[1])/(k[0]-p[0]),right=(n[1]-k[1])/(n[0]-k[0])
  return left*right>0?2*left*right/(left+right):0
 }
 return blend(s,e,smooth(f))+(b-a)*f*(1-f)*((1-f)*tangent(i)-f*tangent(i+1))
}
function runup(t){
 return t<-.48?4.6*t:track(t,[[-.75,-3.45],[-.48,-2.208],[-.25,-1.12],[-.095,-.355],[0,0],[.2,.67],[.48,1.33],[.77,1.79],[1.1,1.99]])
}
const plants=[
 [[-1.64,-1.48],[-1.14,-.98],[-.64,-.545],[-.088,.12],[.461,.676],[.94,4]],
 [[-1.89,-1.73],[-1.39,-1.23],[-.89,-.73],[-.287,-.195],[.205,.395],[.712,4]]
]
function shoe(i,t,z){
 const x=i?.111:-.111,at=([s,e])=>runup(e>3?s+.14:(s+e)/2)+(s>-.1&&s<0?.128:0)
 for(const [j,key] of plants[i].entries()){
  const next=plants[i][j+1]
  if(t<=key[1]||!next)return v(x,0,at(key)-z)
  if(t>=next[0])continue
  const f=(t-key[1])/(next[0]-key[1])
  return v(x,sin(PI*f)**1.22*(next[0]<-.2?.295:next[0]<.3?.438:.15),blend(at(key),at(next),smooth(f))-.081*sin(2*PI*f)-z)
 }
}
export function bowlerMotion(seconds,style='pace'){
 const spin=style==='off'||style==='leg',swing=style==='swing'
 const t=(seconds-RELEASE)*(spin?.75:swing?.94:1.06),stride=sin((t+.07)*PI*4),coil=interval(t,-.68,-.32),recover=interval(t,.27,.79)
 const z=runup(t),feet=[shoe(0,t,z),shoe(1,t,z)]
 const step=spin?.74:swing?.93:1
 for(const foot of feet){foot.z*=step;foot.y*=step}
 const wheel=interval(t,-.5,-.11)*(1-interval(t,.05,.48))
 const yaw=track(t,[[-.56,0],[-.26,.89],[-.095,.63],[.01,-.15],[.205,-1.02],[.46,-.43],[.91,.05]])-.14*stride*(1-coil)+(spin?.42:swing?.18:0)*wheel
 const lean=track(t,[[-.6,.19],[-.27,-.04],[-.09,-.13],[0,.12],[.176,.665],[.413,.49],[.9,.22],[1.2,.26]])
 const hipY=track(t,[[-.62,.93],[-.447,.997],[-.297,.872],[-.184,.907],[-.059,.865],[.015,.962],[.14,.925],[.31,.849],[.51,.925],[.72,.894],[1.1,.941]])
 const hip=v(-.024*stride*(1-coil),hipY+.029*cos((t+.11)*PI*8)*(1-coil),0)
 const hands=[-1,1].map(d=>{
  const shoulder=v(.196*d,.483,.014).applyEuler(new Euler(lean,yaw,0,'YXZ')).add(hip)
  const jog=v(.084*d,-.208+.13*d*stride,.267+.239*d*stride)
  const theta=d>0?track(t,[[-.61,-.15],[-.36,.82],[-.236,-.11],[-.117,-1.57],[-.051,-2.482],[0,-3.248],[.084,-4.63],[.228,-6.26],[.47,-6.46]]):track(t,[[-.61,1],[-.372,2.64],[-.275,2.97],[-.118,1.37],[.03,.21],[.213,-.8],[.5,.58]])
  const radius=d>0?blend(.396,.594,interval(t,-.414,-.198))-.11*interval(t,.067,.21):.49
  const arm=v(d>0?.085-.415*interval(t,.02,.19):-.104,-cos(theta)*radius,sin(theta)*radius)
  if(d>0){
   const snap=interval(t,-.18,0)*(1-interval(t,0,.2))
   arm.x+=(style==='leg'?.135:style==='off'?-.064:swing?.074:0)*snap
   arm.y-=(spin?.047:swing?.016:0)*snap
   arm.z+=spin?.118*snap:0
  }
  return shoulder.add(jog.lerp(arm,coil*(1-recover)).lerp(v(d*.055,-.537,.095),recover))
 })
 const root=v(.492+(spin?.07:swing?.48:.14)*interval(-t,.16,1.25)+.27*interval(t,.184,.89),0,-17.856+z*step)
 return {hip,root,hands,yaw,lean,feet,release:hands[1].clone().add(root)}
}
export const origin=bowlerMotion(RELEASE).release,length=-.41-origin.z
const rotation=['pace','swing','pace','swing','off','pace','leg','off','swing','leg','off','pace','leg','swing','off','pace','leg','swing','off','pace']
export function nextDelivery(balls,diff,random=Math.random){
 const style=rotation[Math.floor((120-balls)/6)]
 const spin=style==='off'||style==='leg',swing=style==='swing'
 const line=Math.floor(random()*3)-1
 const change=random()<.16
 const k=random(),kind=spin?3:k<(swing?.22:.27)?0:k<(swing?.85:.61)?1:2
 const speedKmh=spin?(style==='leg'?79:85)+random()*9+(change?6:0)
  :(swing?122:135)+random()*10+3*diff-(change?11:0)
 const sign=spin?(style==='off'?-1:1)*(change?-1:1):random()<.5?-1:1
 const curve=sign*(spin?.105+random()*.075:swing?.23+random()*.15:.038+random()*.06)
 const pitchAt=spin?.62+random()*.123:[.861,.734,.566][kind]+random()*.061
 const label=spin?(style==='leg'?(change?'Googly':'Leg break'):(change?'Arm ball':'Off break')):
  change?'Slower ball':swing?(sign<0?'Outswing':'Inswing'):'Fast seam'
 return deliveryProfile(kind,pitchAt,speedKmh/3.6,line,curve,style,label,change)
}
export function deliveryProfile(kind,pitchAt,speed,line,curve,style=kind===3?'off':'pace',label='',change=false){
 const spin=kind===3,release=bowlerMotion(RELEASE,style).release
 const span=-.41-release.z,travel=span/speed
 const loss=spin?.74:.84
 // pitchAt is the fraction of flight time when the ball pitches.
 const duration=travel/(pitchAt+loss*(1-pitchAt)),before=duration*pitchAt,after=duration-before
 const rebound=[.52,.56,.67,.585][kind]*((release.y-RADIUS)/before+4.905*before)
 const turn=Math.sign(curve)*(spin?(style==='off'&&change?.022:style==='leg'?.235:.18):kind===1?.032:.013)
 return {kind,line,curve,pitchAt,travel,duration,height:max(.02,rebound*after-4.905*after*after),rebound,style,label,speed,release,loss,turn,span}
}
export function trajectory(u,d){
 const {pitchAt,curve,line,duration,rebound,release,loss,turn,span}=d
 const a=u/pitchAt,b=(u-pitchAt)/(1-pitchAt),t=duration*(u-pitchAt)
 const xz=(min(u,pitchAt)+max(0,u-pitchAt)*loss)/(pitchAt+loss*(1-pitchAt))
 const drift=curve*(a<1?a*(2-a):1)
 const x=blend(release.x,line*.305-curve-turn,xz)+drift+turn*max(0,b)
 const y=a<1?RADIUS+(release.y-RADIUS)*(1-a)+4.905*(duration*pitchAt)**2*a*(1-a):RADIUS+t*(rebound-4.905*t)
 return v(x,max(RADIUS,y),release.z+span*xz)
}
export function sprint(distance,gain=1){
 const feet=[0,1].map(i=>{
  const f=(distance/2.9+i*.5)%1,u=clamp((f-.245)/.755)
  return v(i?.113:-.113,.307*sin(PI*u)**1.45*gain,(.1225-f+smooth(u))*2.9*gain)
 })
 const wave=sin(distance/2.9*2*PI)
 return {feet,wave,hip:v(.024*wave*gain,.921-.025*cos(distance/2.9*4*PI)*gain,0)}
}
export function runningPose(t,i,runs){
 const start=i?.24:.36,fraction=clamp((t-start)/(2.88*runs))*runs
 const leg=min(runs-1,Math.floor(fraction)),u=fraction-leg,from=i?-18.026:.026
 const travel=(u<.14?u*u/.28:u>.86?.86-(1-u)**2/.28:u-.07)/.86
 const speed=interval(u,0,.11)*(1-interval(u,.9,1))
 const {feet,hip,wave}=sprint(18.052*(leg+travel),speed)
 const end=interval(u,.83,1)
 const yaw=(i?0:PI)+PI*(leg+.5*(leg?interval(u,0,.12)-1:0)+.5*(leg<runs-1?end:0))
 const reach=leg&&u<.14?.67*(1-interval(u,0,.14)):interval(u,.81,.974)*(1-interval(u,.977,1)*.33)
 hip.y-=.174*reach
 return {root:v(i?1.34:-1.05,0,blend(from,-18-from,leg%2?1-travel:travel)),hip,yaw,feet,turn:.119*wave*speed,lean:.263+.61*reach,
  startBlend:interval(t,start,start+.55),grip:v(-.277,.976+.16*wave*speed-.466*reach,.31+.16*wave*speed+.508*reach),
  end:v(-.31,.31+.05*wave*speed-.304*reach,-.21+.16*wave*speed+1.704*reach),free:v(.251,1.21-.236*wave*speed,.295-.234*wave*speed)}
}
