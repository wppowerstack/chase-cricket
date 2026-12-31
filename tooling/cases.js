// No DOM timing, physical hardware or graphics driver assertions here.
field.getContext=k=>k==='webgl2'?null:{putImageData(image){field.data=image.data}}
await initRenderer()
await loadAthlete(cpu)
stadium(await fromAssets());resize()
start.click();action.click()
const positions=fielders.map(f=>({start:f.start,yaw:f.yaw}))
for(const [x,y] of [[896,615],[390,844]]){
 innerWidth=x;innerHeight=y;resize()
 for(const mode of [6,4,1]){
  serve();kind=1;pitchAt=.765;line=1;speed=36;curve=.108
  delivery=deliveryProfile(kind,pitchAt,speed,line,curve);height=delivery.height
  duration=delivery.duration;endAt=1.38+duration;shot=endAt-SWING;dir=line
  choice=selectShot(mode===1?1.4:.84,mode===1?'push':mode===6?'loft':'ground',kind)
  for(const t of [.1,1.38,endAt]){
   time=t;draw();snap(x+'-'+t,field)
  }
  const h=sweep(deliveryState(),path,endAt-.08,endAt+.066)
  assert(h)
  contact(h)
  assert.equal(result,mode)
  const priorScore=[time,runs,w,balls,scored,phase]
  toggleReview()
  assert(reviewTime!==null)
  for(const t of [-.11,0,.25]){
   drawReview(contactAt+t)
   if(x===896)snap('review-'+mode+'-'+t,field)
  }
  toggleReview()
  assert.equal(reviewTime,null)
  assert.deepEqual([time,runs,w,balls,scored,phase],priorScore)
  for(let f of [.2,.65,1,1.5,flight.resolved,flight.land,flight.duration]){
   time=contactAt+f;draw()
   if(f===flight.resolved||f===flight.land||f===.2)snap(x+'-play-'+mode+'-'+f,field)
   if(f===1.5){
    snap(x+'-result-'+mode,field)
    if(mode===1){const prior=field.data.slice();cacheFrame=false;draw();assert(prior.every((val,j)=>val===field.data[j]),'cache mismatch')}
   }
  }
 }
 console.log('Rendered',x,y,ptr)
}
// Captured strokes in both the actual collision path and the replay rig.
for(const [k,l,a,key] of [[1,1,.72,'Cover drive'],[2,-1,-1.44,'Pull'],[3,-1,-1.47,'Sweep']]){
 serve();kind=k;line=l;dir=l
 delivery=deliveryProfile(k,[.89,.765,.61,.71][k],k===3?24:36,l,.11)
 height=delivery.height;duration=delivery.duration;endAt=RELEASE+duration;shot=endAt-SWING
 choice=selectShot(a,'ground',kind)
 assert.equal(choice.name,key)
 const state=deliveryState(),hit=sweep(state,path,endAt-.08,endAt+.066)
 assert(hit)
 const touch=swingPose(endAt,state)
 assert(touch.motion.weight>.99)
 assert(Math.abs(touch.feet[1].y)<1e-6)
 if(k===3)assert(touch.motion.kneel>.98&&touch.hip.y<.66)
 const contactPoint=path(1).sub(touch.grip).applyQuaternion(touch.q.clone().invert())
 assert(Math.abs(contactPoint.x)<.001&&Math.abs(contactPoint.z)<.001)
 const prior=swingPose(shot-.000001,{...state,choice:null,shot:null})
 assert(prior.grip.distanceTo(swingPose(shot,state).grip)<.0001)
 assert(!swingPose(endAt+1,state).motion)
 contact(hit);toggleReview()
 for(const t of [-.16,-.08,0,.08,.18,.33]){
  drawReview(endAt+t)
  snap('capture-'+k+'-'+Math.round(100*t+20),field)
 }
 toggleReview()
}
// Exercise the same controls, delivery state, blade collision and ball path used in play.
for(const b of [true,false]){
 broadcast=b;cacheFrame=false;serve();time=1.41;draw();snap(b?'tv':'end',field)
 const event={button:0,pointerId:1,clientX:150,clientY:350,preventDefault(){}}
 field.onpointerdown(event)
 field.onpointerup({...event,clientX:180,clientY:380})
 assert.equal(choice.mode,'ground')
 assert(Math.abs(choice.angle-(b?-PI/4:3*PI/4))<1e-5)
 serve();time=1.45
 const key=code=>window.onkeydown({code,preventDefault(){}})
 key('KeyA');key('KeyW');key('KeyX')
 assert.equal(choice.mode,'loft');assert(Math.abs(choice.angle-(b?3*PI/4:-PI/4))<1e-5)
 cancelAim()
}
serve();time=1.56
readPad({axes:[0,.9,.8,.7],buttons:[]})
readPad({axes:[0,0,0,0],buttons:[]})
assert(choice.back&&choice.angle>PI/2)
assert.equal(gesture(80,80,390,0).mode,'loft')
assert.equal(gesture(3,4,390,1),null)
let marks=0
for(const duration of [.435,.51,.72,1,1.35,1.9])for(const level of [0,.5,1]){
 const end=RELEASE+duration
 let prior=0
 for(let ms=-630;ms<=188;ms++){
  const t=end-SWING+ms/1000
  const {position,half}=meterAt(end,level,t)
  assert(position>=prior&&position<=100)
  const error=timingError(end,t,level)
  assert.equal(abs(position-68)<=half+1e-9,abs(error)<=PERFECT+1e-9)
  prior=position;marks++
 }
}
for(const fps of [8,12,20,24,30,45,60,90,120]){
 for(let level=0;level<=1;level+=.25)for(let step=0;step<16;step++){
  let green=false
  const end=2.5+step/1000
  for(let t=RELEASE;t<end;t+=advance(t,1/fps,end,level)){
   const mark=meterAt(end,level,t)
   if(abs(mark.position-68)<=mark.half)green=true
  }
  assert(green,'Skipped the timing window')
 }
}
console.log('Meter samples',marks,'and 720 frame pacing cases')
// Timing and delivery regressions. Use 36 representative directions/strengths
// on each line and length. Keep the swing geometry in the loop.
const counts={}
for(const ms of [-180,-125,-100,-80,0,80,100,125,180]){
 const row=counts[ms]={touch:0,edge:0,exitSpeed:0}
 for(let kind=0;kind<4;kind++)for(let line=-1;line<=1;line++)for(const mode of ['loft','ground','push'])for(let a=-180;a<180;a+=30){
  const profile=deliveryProfile(kind,[.884,.762,.605,.657][kind],kind===3?24:36,line,.105)
  const duration=profile.duration,endAt=RELEASE+duration
  const choice=selectShot(a*PI/180,mode,kind)
  const d={kind,line,choice,height:profile.height,duration,endAt,shot:endAt-SWING+ms/1000,delivery:profile,diff:0}
  const h=sweep(d,u=>trajectory(u,profile),endAt-.07,endAt+.07)
  if(h){
   const f=shotPath(h,-ms/1000,0,kind,line,positions,choice)
   row.touch++;row.edge+=Number(f.edge);row.exitSpeed+=f.power
   if(ms===100)assert(sin(f.azimuth-choice.angle)>0)
   if(ms===-100)assert(sin(f.azimuth-choice.angle)<0)
  }
 }
 assert.equal(row.touch,abs(ms)>140?0:432)
 row.exitSpeed=+(row.exitSpeed/max(1,row.touch)).toFixed(2)
}
assert(counts[-125].edge>0&&counts[125].edge>0)
assert(counts[100].exitSpeed<counts[0].exitSpeed&&counts[-100].exitSpeed<counts[0].exitSpeed)
console.log('Contact by input error (ms)',counts)
const styles={}
for(let remaining=120;remaining>0;remaining--){
 const p=nextDelivery(remaining,.4,()=>.5)
 const style=p.style
 styles[style]??=p.duration
 assert(bowlerMotion(RELEASE,style).release.distanceTo(trajectory(0,p))<1e-7)
 assert(abs(trajectory(p.pitchAt,p).y-RADIUS)<1e-7)
 assert(trajectory(1,p).distanceTo(V(p.line*.305,RADIUS+p.height,-.41))<1e-6)
 assert(p.duration<1&&p.duration>.39)
 if(remaining%6!==1)assert.equal(style,nextDelivery(remaining-1,.9,()=>.5).style)
}
assert(styles.pace<styles.swing&&styles.swing<styles.off&&styles.swing<styles.leg)
console.log('Release to bat (s)',styles)
const shotNames=new Set(),scoring=new Set()
let angles=0,peakRotation=0,frames=0,offscreen=0
for(const k of [0,1,2,3])for(const mode of ['ground','loft','push'])for(let deg=-180;deg<180;deg+=5){
 serve();kind=k;line=Math.sign(deg);delivery=deliveryProfile(k,[.89,.77,.61,.67][k],k===3?24:36,line,.11)
 height=delivery.height;duration=delivery.duration;endAt=1.38+duration;shot=endAt-SWING;dir=line
 choice=selectShot(deg*PI/180,mode,k);shotNames.add(choice.name)
 const h=sweep(deliveryState(),path,endAt-.08,endAt+.066)
 assert(h,'miss '+[deg,k,mode]);contact(h);angles++;scoring.add(result)
 if(!flight.edge)assert(Math.abs(flight.azimuth-choice.angle)<1e-5)
 if(deg%30===0){
  let prev
  for(let i=-31;i<190;i++){
   const pose=swingPose(endAt+i/180,deliveryState())
   if(prev){
    peakRotation=max(peakRotation,prev.q.angleTo(pose.q))
    assert(pose.grip.distanceTo(prev.grip)<.085)
   }
   prev=pose
  }
  for(broadcast of [true,false])for(camera.aspect of [390/844,16/9]){
   for(let t=0;t<flight.land;t+=.0125){
    if(squareView(t))break
    ball.position.copy(flight.sample(t));setupCamera(t);camera.updateMatrixWorld()
    const p=ball.position.clone().project(camera)
    if(abs(p.x)>1||abs(p.y)>1||abs(p.z)>1){offscreen++;if(offscreen<=5)console.log('out',k,mode,deg,t,broadcast,camera.aspect,p.x,p.y)}
    frames++
   }
  }
 }
}
broadcast=false
console.log({angles,shots:shotNames.size,scoring:[...scoring],peakRotation,frames,offscreen})
assert.equal(offscreen,0);assert(peakRotation<.2)
assert(shotNames.size>=15&&scoring.has(6)&&scoring.has(4))

build=draw=()=>{}
activeFielder=actors=batter=keeper=cpu=flight=null
fielders=positions
for(const n of [5,10,20]){
 oversN=n;start.click();assert.equal(balls,n*6)
 if(n===20)assert.equal(runs,0)
 const initial=level;action.click()
 while(phase!=='end'){
  shot=endAt-SWING;dir=line;choice=selectShot(line*.52,'loft',kind)
  const h=sweep(deliveryState(),path,endAt-.07,endAt+.1)
  assert(h);contact(h);assert(result===6||result===4)
  const old=balls;scoreDelivery();next();assert.equal(balls,old-1)
 }
 assert.equal(level,initial+1);assert(runs>=target)
 start.click();action.click()
 while(phase!=='end'){line=0;delivery=deliveryProfile(0,.9,35,0,0);contact(null);next()}
 assert.equal(w,10);assert.equal(level,initial+1)
 start.click();action.click()
 balls=1;runs=target-1;delivery=deliveryProfile(0,.9,35,1,0);contact(null);next()
 assert.equal(head.textContent,'Match tied');assert.equal(level,initial+1)
}
let cases=0
for(let i=0;i<600;i++){
 diff=(i%10)/10;serve();shot=endAt-SWING;dir=line
 for(let fps of [20,30,60,120]){
  let h
  for(let t=endAt-.075;t<endAt+.065&&!h;t+=1/fps)h=sweep(deliveryState(),path,t,t+1/fps)
  assert(h);contact(h);cases++;assert.equal(result,6)
 }
}
console.log('Timed contacts',cases)
const stats={}
for(let d=-1;d<=1;d++)for(let k=0;k<4;k++)for(let e=-125;e<=60;e+=5)for(let width=0;width<10;width++){
 const hit={center:V(.305*d,[.225,.455,.926,.626][k],-.411),width:width*.009,depth:.53}
 const f=shotPath(hit,e/1000,d,k,d,positions)
 const final=f.sample(f.duration)
 assert(f.time>0&&f.duration<5.6&&final.y>=RADIUS-1e-6)
 if(f.running)assert(f.duration*f.playback>f.result*2.88+.36)
 assert(f.sample(0).distanceTo(hit.center)<1e-6)
 if(f.result===6||f.result===4){
  const marker=f.sample(f.resolved)
  assert(Math.abs(Math.hypot(marker.x,marker.z)-68)<.001)
  assert.equal(f.bounces.some(b=>b.time<f.ropeTime),f.result===4,JSON.stringify([f.bounces,f.ropeTime,f.result,marker]))
  assert(f.sample(f.resolved+.16).distanceTo(marker)>.05)
 }
 if(f.result==='W')assert(f.fielder&&final.y<=2.05)
 stats[f.result]=(stats[f.result]||0)+1
}
console.log(stats)
for(const score of [0,1,2,4,6,'W'])assert(stats[score])
for(const i of [0,1])for(let j=1;j<=650;j++){
 const p=runningPose(j/100,i,2),prev=runningPose((j-1)/100,i,2)
 assert(p.root.distanceTo(prev.root)<.074&&p.end.y>=0&&p.root.z>=-18.027&&p.root.z<=.027)
}
console.log('Both runners stayed on the crease-to-crease path')
