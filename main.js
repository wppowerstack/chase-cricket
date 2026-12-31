import {RADIUS,SWING,PERFECT,GOOD,RELEASE,advance,timingError,grade,meterAt} from './timing.js'
import {selectShot,gesture} from './shots.js'
import {athlete,fabric,loadAthlete,cloneBatter} from './athlete.js'
import {swingPose,sweep} from './batting.js'
import {shotPath} from './flight.js'
import {bowlerMotion,trajectory,nextDelivery,deliveryProfile,runningPose,length as pitchLength} from './motion.js'
const kits=new Map()
let other,keeper,flight,contactAt,scored,lowDetail=false
const teams=['Chennai Super Kings','Mumbai Indians','Royal Challengers Bengaluru','Kolkata Knight Riders','Rajasthan Royals','Sunrisers Hyderabad','Punjab Kings','Delhi Capitals','Gujarat Titans','Lucknow Super Giants'],colors=['#ffce14','#1067dd','#e62334','#542f8a','#ff488e','#ff6315','#eb203e','#246add','#142343','#215cca'],trim=['#1373de','#ffd486','#141c38','#ffc94b','#174eff','#171725','#eee','#e42233','#67daff','#fc5923']
import * as T from 'three'
const $=id=>document.getElementById(id)
const [field,home,team,overs,start,lv,game,pause,score,need,overlay,head,info,kicker,action,back,msg,needle,meter,cue]= 'field home team overs start lv game pause score need overlay head info kicker action back msg needle meter cue'.split(' ').map($)
const {sin,cos,PI,abs,sqrt,min,max,atan2}=Math, tau=PI*2,V=(...p)=>new T.Vector3(...p),Y=V(0,1,0),cl=x=>max(0,min(1,x)),ease=x=>cl(x)**2*(3-2*cl(x)),mix=(a,b,t)=>a+(b-a)*t
const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.045,250)
let activeFielder, saved,cacheFrame,gl,cpu,ctx,mem,ptr,frameBuf,tmp,matp,img,quality=1
async function initRenderer(){
 const context=field.getContext('webgl2',{antialias:true,alpha:false,stencil:true})
 if(context){gl=new T.WebGLRenderer({canvas:field,context,stencil:true});gl.setClearColor(0x95abc9)}
 else{
 cpu=(await WebAssembly.instantiate(await(await fetch('cpu.wasm')).arrayBuffer())).instance.exports
 ctx=field.getContext('2d',{alpha:false});mem=cpu.memory.buffer;ptr=65536
 frameBuf=alloc(1200000*8);saved=alloc(1200000*8);tmp=alloc(3200000);matp=alloc(128)
 }
}
async function init(){
 await initRenderer()
 const bg=new Image();bg.src='ground.webp';await Promise.all([bg.decode(),loadAthlete(cpu)])
 stadium(bg);resize();start.disabled=false;start.innerHTML='Start chase &nbsp; →'
}
function alloc(n){let p=ptr;ptr+=(n+15)&~15;if(ptr>mem.byteLength)throw Error('Graphics memory exceeded');return p}
const mvp=new T.Matrix4(),vp=mvp.clone(),norm=new T.Matrix3(),light=V(-.66,.88,-.45).normalize()
function render(){
 if(gl){gl.render(scene,camera);return}
 camera.updateMatrixWorld();scene.updateMatrixWorld()
 vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const side=reviewTime===null&&phase==='flight'&&squareView(time-contactAt)
 const fixed=reviewTime===null&&actors&&(phase==='bowl'||(phase==='flight'&&!flight)?'bat':side?(aim>0?'right':'left'):null),bytes=field.width*field.height*8,ram=new Uint8Array(mem)
 const hit=fixed&&cacheFrame===fixed
 if(actors){
  const frustum=new T.Frustum().setFromProjectionMatrix(vp)
  for(const actor of [batter,bowler,other,keeper,...fielders]){
   const root=actor.root
   root.userData.inView=frustum.intersectsSphere(new T.Sphere(root.position.clone().add(V(0,1,0)),2.35))
  }
 }
 cpu.begin(field.width,field.height,frameBuf,!!hit)
 if(hit)ram.copyWithin(frameBuf,saved,saved+bytes)

 scene.traverseVisible(o=>{
 if(!o.isMesh)return
 const stationary=o.staticField&&(!side||![keeper.root,other.root,activeFielder?.root].includes(o.playerRoot))
 if(hit&&(o.parent===scene||stationary))return
 if(fixed&&!hit&&fixed!==cacheFrame&&o.parent!==scene&&!stationary){ram.copyWithin(saved,frameBuf,frameBuf+bytes);cacheFrame=fixed}
 if(o.playerRoot&&!o.playerRoot.userData.inView)return
 if(o.isShadow&&o.far&&phase==='flight'&&!fixed)return
 const g=o.geometry,a=g.attributes,p=a.position,tex=o.material.map?.image
 if(!g.data){
 let v=alloc(p.count*44),idx=g.index?.array||Uint32Array.from({length:p.count},(_,i)=>i),ip=alloc(idx.length*4)
 const buf=new Float32Array(mem,v,p.count*11),color=new T.Color()
 for(let i=0;i<p.count;i++){
 if(a.color)color.fromBufferAttribute(a.color,i).convertLinearToSRGB()
 buf.set([p.getX(i),p.getY(i),p.getZ(i),a.normal?.getX(i)||0,a.normal?.getY(i)||0,a.normal?.getZ(i)||0,color.r*255,color.g*255,color.b*255,a.uv?.getX(i)||0,a.uv?.getY(i)||0],11*i)}
 new Uint32Array(mem,ip,idx.length).set(idx);g.data=[v,p.count,ip,idx.length]
 }
 if(tex&&!tex.ptr){tex.ptr=alloc(tex.width*tex.height*4);new Uint8Array(mem,tex.ptr,tex.width*tex.height*4).set(tex.getContext('2d').getImageData(0,0,tex.width,tex.height).data)}
 if(g.dynamic&&g.cached!==p.version){
  const data=new Float32Array(mem,g.data[0],p.count*11),normals=a.normal?.array
  for(let i=0;i<p.count;i++)for(let j=0;j<3;j++){
   data[i*11+j]=p.array[i*3+j]
   if(normals)data[i*11+3+j]=normals[i*3+j]
  }
  g.cached=p.version
 }
 const b=new Float32Array(mem,matp,32);b.set(mvp.multiplyMatrices(vp,o.matrixWorld).elements)
 norm.getNormalMatrix(o.matrixWorld)
 for(let i=0;i<3;i++){const axis=V().fromArray(norm.elements,i*3).normalize();b[16+4*i]=axis.dot(light);b[17+4*i]=axis.y}
 cpu.draw(...g.data,matp,tmp,tex?.width||0,tex?.height||0,tex?.ptr||0,o.material.isMeshPhongMaterial?(g.dynamic?3:0):o.isShadow?2:1)
 })
 ctx.putImageData(img,0,0)
}
function resize(){cacheFrame=false;
 const w=innerWidth,h=innerHeight,d=min(devicePixelRatio,gl?1.8:1.25,sqrt((gl?2200000:820000)/(w*h)))*quality
 if(gl)gl.setSize(w*d,h*d,false)
 else if(cpu){field.width=w*d;field.height=h*d;img=new ImageData(new Uint8ClampedArray(mem,frameBuf,field.width*field.height*4),field.width,field.height)}
 camera.aspect=w/h;camera.updateProjectionMatrix()
}
window.onresize=resize
function group(parent=scene){let o=new T.Group();parent.add(o);return o}
const lit=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:24,specular:0x191919}),flat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
let pos=[],rgb=[],idx=[]
function mesh(parent,material=lit){
 let g=new T.BufferGeometry()
 for(let [key,buf] of [['position',pos],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(buf,3))
 g.setIndex(idx);g.computeVertexNormals()
 let o=new T.Mesh(g,material);parent.add(o);pos=[];rgb=[];idx=[];return o
}
function vertex(x,y,z,col){pos.push(x,y,z);rgb.push(col.r,col.g,col.b)}
function quad(a,b,c,d){idx.push(a,b,c,a,c,d)}
function shape(col,rows,n=14){
 if(lowDetail)n=min(6,n)
 let off=pos.length/3
 rows.forEach(([y,w,d=w,x=0,z=0,color=col],j)=>{
 let C=new T.Color(color)
 for(let i=0;i<n;i++){
 let a=tau*i/n,k=off+j*n+i,k2=i===n-1?k+1-n:k+1
 vertex(x+w*sin(a),y,z+d*cos(a),C)
 if(j)quad(k-n,k2-n,k2,k)
 }
 })
}
function ell(col,x,y,z,w,h,d,n=10){
 let rows=[];for(let i=0;i<=6;i++){let t=PI*i/6;rows.push([y-h*cos(t),w*sin(t),d*sin(t),x,z])}shape(col,rows,n)
}
function box(col,x,y,z,w,h,d){
 let a=pos.length/3,C=new T.Color(col)
 for(let i=0;i<8;i++)vertex(x+w*((i&1)-.5),y+h*((i>>1&1)-.5),z+d*((i>>2)-.5),C)
 for(let [p,q,r,s] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])quad(a+p,a+q,a+r,a+s)
}
function texture(w,h,paint){
 let cv=document.createElement('canvas');cv.width=w;cv.height=h;let c=cv.getContext('2d');paint(c,w,h)
 let t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
}
function mapped(g,t,parent=scene){
 const m=new T.Mesh(g,new T.MeshBasicMaterial({map:t,side:T.DoubleSide,alphaTest:.47}));parent.add(m);return m
}
function band(t,r,low,high,rep=1){
 let g=new T.CylinderGeometry(r,r,high-low,192,1,true,PI-PI/rep),uv=g.attributes.uv
 for(let i=0;i<uv.count;i++){const q=(1-uv.getX(i))*rep;uv.setX(i,rep===4?min(.9997,1-abs(q%2-1)):q)}
 mapped(g,t).position.y=(low+high)/2
}
function plane(t,w,h,y,z,reps=1){
 let g=new T.PlaneGeometry(w,h,48,64);g.rotateX(-PI/2)
 let uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*reps,uv.getY(i)*reps)
 mapped(g,t).position.set(0,y,z)
}
function stadium(bg){
 let seed=379
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const blue=texture(8,256,(c,w,h)=>{let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#04152d');g.addColorStop(1,'#052659');c.fillStyle=g;c.fillRect(0,0,w,h)})
 band(blue,113,38.85,202,1)
 scene.add(new T.HemisphereLight(0xfff6ef,0xceb791,1.65))
 let sun=new T.DirectionalLight(0xffedcd,2.12);sun.position.copy(light);scene.add(sun)
 let fill=new T.DirectionalLight(0xc6e1ff,1.05);fill.position.set(2,3,4);scene.add(fill)
 band(texture(2048,512,(c,w,h)=>{c.drawImage(bg,0,0,bg.width,bg.height*.503,0,0,w,h)
 let grad=c.createLinearGradient(0,0,0,55);grad.addColorStop(0,'#052659');grad.addColorStop(1,'#05265900');c.fillStyle=grad;c.fillRect(0,0,w,55)
 }),112,-.6,39,4)
 // Each texel covers 7.4 cm of outfield. Layer broad mower passes,
 // smaller soil variations and a scuffed practice square into one static map.
 const grass=texture(2048,2048,(c,w,h)=>{
  const data=c.createImageData(w,h),a=data.data
  const salts=Float32Array.from({length:256*256},()=>rnd()-.5)
  const noise=(x,y)=>{
   const i=x|0,j=y|0,f=x-i,g=y-j,n=i+(j<<8)
   return mix(mix(salts[n],salts[n+1],f),mix(salts[n+256],salts[n+257],f),g)
  }
  for(let y=0;y<h;y++){
   const z=(y-1024)*152/2048
   for(let x=0;x<w;x++){
    const offset=(x-1024)*152/2048,dist=Math.hypot(offset,z-9),edge=abs(offset)
    const bar=sin(offset*.455+.006*z),pass=bar*8+max(-1,min(1,bar*35))*6
    const tint=noise(x/80,y/105)*17+noise(x/12,y/17)*13
    const grain=(rnd()-.5)*23+noise(x/23,y/10)*6
    const scuff=cl((6.4-edge+tint*.014)*4)*cl((12.45-abs(z)+grain*.012)*3)
    const sun=pass+sin(z*.47)*3+grain+tint-max(0,dist-53)*1.33
    const wear=scuff*(.37+noise(x/65,y/96)*.28+sin(offset*2.03)*.12)
    const i=(y*w+x)*4
    a[i]=87+sun+wear*81;a[i+1]=128+sun*.95+wear*14;a[i+2]=47+sun*.52+wear*39;a[i+3]=255
   }
  }
  c.putImageData(data,0,0)
 })
 plane(grass,152,152,-.01,-9)
 // A higher density strip around the camera-side crease keeps the foreground
 // turf fine-grained. Feather the perimeter into the same baked outfield.
 const square=texture(1024,1024,(c,w,h)=>{
  const u=2048/152
  c.drawImage(grass.image,1024-8*u,1024+u,16*u,16*u,0,0,w,h)
  const patch=c.getImageData(0,0,w,h),a=patch.data
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const j=(y*w+x)*4
   const gain=cl(min(x,y,w-x,h-y)/50)
   const detail=((rnd()-.5)*26+sin(y*.54+x*.38)*1.8+sin(x*1.8+y*.24)*1.34)*gain
   a[j]+=detail;a[j+1]+=detail;a[j+2]+=detail*.7
  }
  c.putImageData(patch,0,0)
 })
 plane(square,16,16,-.005,0)
 // Separate chalk dashes avoid distant texture aliasing.
 const chalk=new T.Color('#f9f3dc')
 for(let s of [-1,1]){
  for(let j=0;j<54;j++){
   const o=pos.length/3
   for(let a of [(j+.17)*PI/54,(j+.78)*PI/54]){
    for(let r of [27.345,27.535])vertex(s*r*cos(a),.002,-9+s*(10.06+r*sin(a)),chalk)
   }
   quad(o,o+1,o+3,o+2)
  }
  for(let j=0;j<13;j++)box('#f9f3dc',s*27.44,.002,-18.25+j*1.54,.18,.003,.91)
 }
 mesh(scene,flat)
 const pitch=texture(512,2048,(c,w,h)=>{
  // Sample the clay from the site's own ground plate, excluding its painted crease.
  for(let j=0;j<8;j++){
   c.save();c.translate(j%2?w:0,j*256);c.scale(j%2?-1:1,1)
   c.drawImage(bg,bg.width*(.405+.006*(j%4)),bg.height*(.704+.005*(j%4)),bg.width*.174,bg.height*.168,0,0,w,256)
   c.restore()
  }
  const a=c.getImageData(0,0,w,h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(x+y*w),u=abs(x-256)/256
   const shade=(rnd()-.5)*16+sin(x*.3+y*.082)*1.6-14*u**4
   const green=cl((u-.93+rnd()*.1+.025*sin(y*.07))*8)
   a.data[i]+=shade-13-green*67;a.data[i+1]+=shade-6-green*30;a.data[i+2]+=shade-green*39
  }
  c.putImageData(a,0,0)
  for(let i=0;i<130;i++){
   const x=rnd()*w,y=rnd()*h;c.beginPath();c.moveTo(x,y)
   for(let j=1;j<6;j++)c.lineTo(x+j*1.4+rnd()*6,y+j*3+rnd()*4)
   c.strokeStyle='#4c362228';c.lineWidth=rnd()+.4;c.stroke()
  }
  for(let y of [194,1854])for(let i=0;i<4500;i++){
   const a=rnd()*tau,r=rnd()**.6,side=i%2?1:-1
   c.fillStyle=rnd()<.75?'#402b1921':'#ffecbe29'
   c.fillRect(246+side*67+cos(a)*85*r,y+sin(a)*93*r,rnd()*5,rnd()*2)
  }
 })
 plane(pitch,3.25,23,0,-9)
 for(let d of [-1,1]){
 for(let s of [-1,1])box('#fffbea',1.32*s,.004,-9+9.96*d,.04,.004,3.04)
 for(let z of [8.84,10.06])box('#fffbea',0,.004,-9+z*d,z<9?3.26:2.64,.004,.045)}
 mesh(scene,flat)
 const led=texture(2048,64,(c,w,h)=>{
  for(const [j,text,bg,fg] of [[0,'CHASE 20','#132946','#f3ffb7'],[1,'DHARAMSHALA','#0c505d','#f1fff7'],[2,'HIMALAYA','#d69041','#142640'],[3,'CHASE 20','#283353','#ffffff']]){
   const x=512*j
   c.fillStyle=bg;c.fillRect(x,0,512,h)
   c.font='italic 900 40px Arial';c.textAlign='center';c.fillStyle=fg;c.fillText(text,x+256,46)
   c.fillRect(x+43,29,44,4);c.fillRect(x+425,29,44,4)
  }
  c.fillStyle='#06162a70';c.fillRect(0,56,w,8)
 })
 band(led,73,.02,1.21,10)
 // Boundary rope, fascia, tiers and lights.
 for(let i=0;i<288;i++){
 let o=pos.length/3,C=new T.Color(i%4<2?'#fff6de':'#145898')
 for(let a of [i*tau/288,(i+1)*tau/288]){
 for(let [r,y,c] of [[67.97,.006,'#283324'],[68,.048,null],[68.095,.145,null],[68.243,.146,'#fff3de'],[68.39,.008,'#344761']])vertex(sin(a)*r,y,cos(a)*r,c?new T.Color(c):C)}
 for(let j=o;j<o+4;j++)quad(j,j+1,j+6,j+5)}
 mesh(scene,flat)
 let rail=texture(16,16,c=>{c.fillStyle='#182343';c.fillRect(0,0,16,16);c.fillStyle='#dde3e8';c.fillRect(0,0,16,4)})
 band(rail,73.1,1.21,1.4,20)
 // Leave an opening in front of the pavilion. The side tiers are true 3D objects.
 const seats=texture(1024,256,(c,w,h)=>{
  c.fillStyle='#212232';c.fillRect(0,0,w,h)
  for(let i=0;i<4;i++){
   c.save();c.translate(i*256+(i%2?256:0),0);c.scale(i%2?-1:1,1)
   for(let j=0;j<2;j++){
    const x=[.023,.79,.263,.86][i]
    c.drawImage(bg,bg.width*x,bg.height*(.446+.004*j),bg.width*.087,bg.height*.041,0,j*128,256,128)
   }
   c.restore()
  }
  let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#070e228a');g.addColorStop(.65,'#131c3221');g.addColorStop(1,'#101d3640')
  c.fillStyle=g;c.fillRect(0,0,w,h)
 })
 const seatPos=[],seatUV=[],seatIndex=[]
 for(let k=2;k<=30;k++){
  const pt=(u,y,r)=>[r*sin((k+u)*tau/32),y,-r*cos((k+u)*tau/32)]
  const panel=(l,r,y,z,h,d,color,row)=>{
   const pts=[pt(l,y,z),pt(r,y,z),pt(r,h,d),pt(l,h,d)]
   if(color){
    const j=pos.length/3,C=new T.Color(color)
    for(const a of pts)vertex(...a,C)
    quad(j,j+1,j+2,j+3)
   }else{
    let j=seatPos.length/3,u=rnd()*.67,v=.025+(row%3)*.113
    for(const a of pts)seatPos.push(...a)
    seatUV.push(u,v,u+.306,v,u+.306,v+.165,u,v+.165)
    seatIndex.push(j,j+1,j+2,j,j+2,j+3)
   }
  }
  const fascia=(lo,hi,r,col)=>panel(-.5,.5,lo,r,hi,r,col)
  let h=k===2||k===30?4.2:6.45+(k%5===0?1:0),z=85
  fascia(-.1,2,76,'#374357')
  const tier=(base,z0,top,z1)=>{
   for(const [l,r] of [[-.5,-.035],[.035,.5]]){
    // Upright rows keep the crowd in proportion on low boundary camera cuts.
    for(let row=0;row<8;row++){
     const level=mix(base,top,row/8),depth=mix(z0,z1,row/8)
     panel(l,r,level-.12,depth,level+.87,depth+.035,null,row)
     panel(l,r,level-.14,depth,level-.14,depth+(z1-z0)/8,'#263043')
    }
    panel(l,r,base+.42,z0-.13,base+.54,z0-.13,'#aeb5bb')
    for(let i=0;i<6;i++)panel(l+i*.075,l+i*.075+.006,base,z0-.16,base+.54,z0-.16,'#516070')
   }
   for(let i=0;i<12;i++){
    const a=mix(base,top,i/12),b=mix(z0,z1,i/12)
    panel(-.035,.035,a,b,a+(top-base)/12,b,'#777684')
    panel(-.035,.035,a+(top-base)/12,b,a+(top-base)/12,b+(z1-z0)/12,'#b2aa96')
   }
   fascia(top,top+.38,z1,'#314257')
  }
  tier(1.9,76,h,z)
  if(k>=10&&k<=22){
   fascia(h+.37,h+2,z,'#111b2b')
   for(let j=0;j<11;j++)panel(-.48+j*.09,-.4+j*.09,h+.51,z-.1,h+1.8,z-.1,j%3?'#324257':'#806558')
   tier(h+1.97,z,h+7,z+9);h+=7;z+=9
  }
  if(k===16)fascia(.12,10.3,74.25,'#0e121e')
  if(k>=7&&k<=25){
   for(let d of [-.47,.46])panel(d,d+.012,h-1,z-2,h+2.68,z-2,'#273349')
   panel(-.5,.5,h+1.94,z-8,h+3.92,z-2,'#662732')
   panel(-.5,.5,h+3.92,z-2,h+2.2,z+2,'#ae3c39')
   fascia(h+1.62,h+1.94,z-8,'#452633')
   fascia(h+1.94,h+2.02,z-8,'#fc9f66')
  }
 }
 mesh(scene,flat)
 const crowd=new T.BufferGeometry()
 crowd.setAttribute('position',new T.Float32BufferAttribute(seatPos,3))
 crowd.setAttribute('uv',new T.Float32BufferAttribute(seatUV,2));crowd.setIndex(seatIndex)
 mapped(crowd,seats)
}
const navy='#10213d',ivory='#faf8ec',skin='#995231',hair='#211a1c'
function between(obj,a,b){
 let v=b.clone().sub(a);obj.position.copy(a);obj.scale.y=v.length()
 obj.quaternion.setFromUnitVectors(Y,v.normalize())
}
function joint(a,b,len,pole){
 let v=b.clone().sub(a),p=pole.addScaledVector(v,-pole.dot(v)/max(.00001,v.lengthSq())).normalize()
 return a.clone().lerp(b,.5).addScaledVector(p,sqrt(max(.0003,len*len-v.lengthSq()/4)))
}
function jerseyTex(A,B,ink,code){
 const cv=document.createElement('canvas');cv.width=1024;cv.height=1024;const c=cv.getContext('2d')
 c.fillStyle=A;c.fillRect(0,0,1024,1024)
 // Athletic micro-mesh & subtle diagonal stripes
 c.fillStyle='#00000012'
 for(let y=0;y<1024;y+=16)c.fillRect(0,y,1024,5)
 c.fillStyle='#ffffff14'
 for(let i=-4;i<16;i++){c.beginPath();c.moveTo(i*90,0);c.lineTo(i*90+32,0);c.lineTo(i*90-220,1024);c.lineTo(i*90-252,1024);c.fill()}
 // Shoulder / sleeve / collar accent bands
 c.fillStyle=B
 c.fillRect(0,0,1024,110);c.fillRect(0,870,1024,154)
 c.fillRect(0,550,90,320);c.fillRect(340,550,130,320);c.fillRect(770,550,254,320)
 c.fillStyle='#ffffffcc';c.fillRect(0,110,1024,8);c.fillRect(0,862,1024,8)
 // Chest band + team code (Front U ~0.47..0.75, V ~0.57..0.79)
 c.fillStyle=B;c.fillRect(495,640,260,74)
 c.fillStyle='#ffffffdd';c.fillRect(495,636,260,4);c.fillRect(495,714,260,4)
 c.fillStyle='#ffffff';c.font='900 42px Arial';c.textAlign='center';c.textBaseline='middle'
 c.fillText(code,625,677)
 // Back name + 07 (Back U ~0.08..0.33, V ~0.58..0.81)
 c.fillStyle=ink;c.font='800 30px Arial';c.fillText(code,210,618)
 c.font='900 108px Arial';c.fillText('07',210,715)
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.flipY=false;t.anisotropy=4;return t
}
function player(teamID,bat=false,detail=false,isBatter=false){
 const root=group(actors),body=group(root),head3=group(root),A=colors[teamID],B=trim[teamID],D=new T.Color(A).multiplyScalar(.55),ink=teamID===0?navy:ivory
 if(isBatter){
  const model=cloneBatter()
  if(model){
   model.scale.setScalar(1.03)
   const jTex=jerseyTex(A,B,ink,short(teamID))
   const pTex=texture(512,512,(c,w,h)=>{c.fillStyle=A;c.fillRect(0,0,w,h);c.fillStyle='#00000018';for(let y=0;y<h;y+=8)c.fillRect(0,y,w,2);c.fillStyle=B;c.fillRect(0,0,46,h);c.fillRect(w-46,0,46,h)})
   pTex.flipY=false
   model.traverse(o=>{
    if(!o.isMesh)return
    o.frustumCulled=false
    if(o.material){
     o.material=o.material.clone()
     if(o.name==='outfit_top'){o.material.map=jTex;o.material.color.set('#ffffff');o.material.roughness=.85;o.material.metalness=0}
     else if(o.name==='outfit_bottom'){o.material.map=pTex;o.material.color.set('#eeeeee');o.material.roughness=.88;o.material.metalness=0}
     else if(o.name==='outfit_shoes'){o.material.color.set('#f2f4f8');o.material.roughness=.7}
     else if(o.name==='AvatarHead'||o.name==='AvatarBody'){o.material.color.set('#b87b56');o.material.roughness=.8;o.material.metalness=0}
     else if(o.name==='AvatarLeftEyeball'||o.name==='AvatarRightEyeball'){o.material.color.set('#dcd6cc');o.material.roughness=.25}
     else if(o.name==='AvatarEyelashes'){o.material.color.set('#1a1412');o.material.roughness=.85}
     else if(o.name==='AvatarTeethUpper'||o.name==='AvatarTeethLower'){o.material.color.set('#d8d0c4')}
    }
   })
   root.add(model)
   const bone=name=>model.getObjectByName(name)
   const bones={hips:bone('Hips'),head:bone('Head'),arm:[bone('RightArm'),bone('LeftArm')],fore:[bone('RightForeArm'),bone('LeftForeArm')],hand:[bone('RightHand'),bone('LeftHand')],upleg:[bone('RightUpLeg'),bone('LeftUpLeg')],leg:[bone('RightLeg'),bone('LeftLeg')],foot:[bone('RightFoot'),bone('LeftFoot')],toe:[bone('RightToeBase'),bone('LeftToeBase')]}
   Object.values(bones).flat().forEach(b=>{if(b)b.userData.restQ=b.quaternion.clone()})
   // Curl fingers on both hands into a natural bat-gripping fist
   for(const [hi,side] of ['Right','Left'].entries()){
    const s=hi?1:-1
    for(const f of ['Index','Middle','Ring','Pinky']){
     for(const [j,ang] of [[1,.95],[2,1.25],[3,1.05]]){const fb=bone(side+'Hand'+f+j);if(fb)fb.rotateX(ang)}
    }
    const t1=bone(side+'HandThumb1'),t2=bone(side+'HandThumb2'),t3=bone(side+'HandThumb3')
    if(t1){t1.rotateX(.45);t1.rotateZ(s*-.45)}
    if(t2)t2.rotateX(.55)
    if(t3)t3.rotateX(.45)
   }
   // Helmet
   shape(A,[[-.009,.112,.129,0,-.011,B],[.004,.119,.13,0,-.012,B],[.012,.118,.13,0,-.012],[.061,.112,.123,0,-.012],[.11,.088,.092],[.132,.061,.066],[.146,0,0]],22)
   ell(A,0,.013,.095,.112,.01,.094,18);ell(navy,0,.019,-.138,.046,.014,.005)
   for(let x of [-.04,0,.04])ell(navy,x,.072,-.119+abs(x)*.29,.007,.009,.005)
   for(let d of [-1,1]){ell(A,d*.102,-.026,-.007,.018,.063,.054);ell(navy,d*.119,-.027,-.007,.004,.024,.025);for(let j=0;j<3;j++)ell(navy,d*.108,.041,-.037+j*.031,.005,.006,.011,6);box(navy,d*.106,-.086,.063,.006,.102,.007)}
   for(let j=0;j<4;j++){let y=-.046-j*.028;for(let i=-7;i<7;i++){let a=i*.19,off=pos.length/3;for(let da of [a,a+.19])for(let dy of [-.003,.003])vertex(.11*sin(da),y+dy,.145*cos(da)+.01,new T.Color('#303445'));quad(off,off+1,off+3,off+2)}}
   mesh(head3);head3.scale.setScalar(1.14)
   // Pads & gloves
   const gear=[-1,1].map(()=>{
    for(let i=0;i<3;i++)shape(ivory,[[.105+i*.31,.105,.116],[.179+i*.31,.105,.116]],22)
    shape(A,[[-.24,.081,.014,0,.113],[.03,.119,.045,0,.104],[.72,.102,.04,0,.097],[1,.08,.026,0,.087]],16)
    for(let i=-3;i<=3;i++){let zz=.15-.005*i*i;shape(A,[[-.12,.01,.013,i*.024,zz],[.03,.014,.022,i*.024,zz],[.84,.012,.019,i*.022,zz],[1,.012,.014,i*.022,zz]],7)}
    ell(A,0,-.06,.112,.111,.21,.049);for(let i of [.13,.76])box(B,0,i,.174,.15,.032,.006);box(ivory,0,.29,.174,.059,.105,.009)
    const pad=mesh(root)
    ell(ivory,0,0,0,.054,.056,.049,8);for(let j=-1;j<3;j++)ell(j===2?B:ivory,j*.019-.009,0,.032,.013,.05,.026,7)
    const hand=mesh(root);hand.scale.setScalar(1.18)
    return {pad,hand}
   })
   // Bat
   let stick=group(root)
   shape('#19253d',[[-.217,.016],[.132,.016]])
   for(let j=0;j<15;j++)shape('#788392',[[-.18+j*.02,.0165],[-.178+j*.02,.0165]],8)
   box('#ffdfa6',0,-.476,0,.111,.57,.061);box('#d99c55',0,-.49,.03,.048,.51,.017)
   for(let s of [-1,1]){box(navy,0,-.326,.04*s,.095,.21,.005);box('#a4ff44',0,-.248,.045*s,.069,.044,.005);box('#f5ebe0',0,-.322,.045*s,.036,.068,.005)}
   box(B,0,-.76,0,.111,.013,.06);mesh(stick)
   const pWQ=new T.Quaternion(),pInv=new T.Quaternion(),rWQ=new T.Quaternion(),dQ=new T.Quaternion(),v0=V(),v1=V(),tDir=V()
   const aimBone=(b,c,from,to)=>{
    if(!b||!c)return
    b.quaternion.copy(b.userData.restQ);b.updateMatrixWorld(true)
    b.getWorldPosition(v0);c.getWorldPosition(v1)
    v1.sub(v0).normalize();tDir.copy(to).sub(from).normalize().applyQuaternion(rWQ)
    dQ.setFromUnitVectors(v1,tDir)
    b.parent.getWorldQuaternion(pWQ);pInv.copy(pWQ).invert()
    b.quaternion.premultiply(pInv.multiply(dQ).multiply(pWQ));b.updateMatrixWorld(true)
   }
   function pose(hip,yaw,lean,feet,hands,watch,batEnd,bladeQ,toes,free,motion){
    const fade=1-(free?.weight??0),roll=(motion?.roll??0)*fade,nod=(motion?.nod??0)*fade
    body.position.copy(hip);body.rotation.set(lean,yaw,roll,'YXZ')
    const at=(x,y,z)=>V(x,y,z).applyQuaternion(body.quaternion).add(hip)
    head3.position.copy(at(0,.731,.044));head3.rotation.set(-.08+nod,watch,roll*.31,'YXZ')
    stick.position.copy(hands);let axis=hands.clone().sub(batEnd).normalize()
    stick.quaternion.setFromUnitVectors(Y,axis);stick.rotateY(.25)
    if(bladeQ)stick.quaternion.copy(bladeQ)
    root.updateMatrixWorld(true);root.getWorldQuaternion(rWQ)
    if(bones.hips){
     v0.copy(hip).applyMatrix4(root.matrixWorld);bones.hips.parent.worldToLocal(v0);bones.hips.position.copy(v0)
     bones.hips.parent.getWorldQuaternion(pWQ);bones.hips.quaternion.copy(pWQ.invert().multiply(rWQ).multiply(body.quaternion));bones.hips.updateMatrixWorld(true)
    }
    if(bones.head){
     bones.head.parent.getWorldQuaternion(pWQ);bones.head.quaternion.copy(pWQ.invert().multiply(rWQ).multiply(head3.quaternion));bones.head.updateMatrixWorld(true)
     bones.head.getWorldPosition(v0);root.worldToLocal(v0);head3.position.copy(v0).add(V(0,.075,.018).applyQuaternion(head3.quaternion))
    }
    for(let i=0;i<2;i++){
     const d=i?1:-1,foot=feet[i],ankle=foot.clone().add(V(0,.083,0)),h=at(.115*d,0,-.01),toe=toes?.[i]??yaw
     const kneel=i?0:(motion?.kneel??0)*fade,heel=i?0:(motion?.heel??0)*fade
     const pole=V(sin(toe),.08,cos(toe)).lerp(V(.12,-.89,-1),kneel)
     const knee=joint(h,ankle,.459,pole)
     if(kneel)knee.y=max(knee.y,.165*kneel)
     aimBone(bones.upleg[i],bones.leg[i],h,knee)
     aimBone(bones.leg[i],bones.foot[i],knee,ankle)
     aimBone(bones.foot[i],bones.toe[i],V(0,0,0),V(sin(toe),-.38+.3*heel,cos(toe)))
     gear[i].pad.position.copy(knee);gear[i].pad.scale.y=-knee.distanceTo(ankle)
     gear[i].pad.quaternion.setFromUnitVectors(V(0,-1,0),ankle.clone().sub(knee).normalize());gear[i].pad.rotateY(toe)
     const shoulder=bones.arm[i]?(bones.arm[i].getWorldPosition(v0),root.worldToLocal(v0.clone())):at(.196*d,.483,.014)
     const wrist=V(0,d*.054,0).applyQuaternion(stick.quaternion).add(hands)
     if(i===1&&free)wrist.lerp(free.point,free.weight)
     const lift=(motion?.elbow??0)*fade
     const armPole=V(-d*.62,-.8,.63)
     if(i&&bladeQ)armPole.set(.34,-.82,-.84).lerp(V(-.58,.72,-.86),min(1,lift))
     else armPole.lerp(V(.9,-.32,.48),lift*.65)
     const elbow=joint(shoulder,wrist,.275,armPole)
     aimBone(bones.arm[i],bones.fore[i],shoulder,elbow)
     aimBone(bones.fore[i],bones.hand[i],elbow,wrist)
     if(bones.hand[i]&&!(i===1&&free?.weight>.3)){
      bones.hand[i].parent.getWorldQuaternion(pWQ)
      dQ.copy(rWQ).multiply(stick.quaternion).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,d*PI/2,0)))
      bones.hand[i].quaternion.copy(pWQ.invert().multiply(dQ));bones.hand[i].updateMatrixWorld(true)
     }
     gear[i].hand.position.copy(wrist)
     gear[i].hand.quaternion.identity().slerp(stick.quaternion,(motion?.weight??0)*fade)
    }
   }
   return {root,pose,stick}
  }
 }
 lowDetail=!detail
 let num=detail&&bat&&texture(256,256,c=>{c.fillStyle=ink;c.font='bold 37px Arial';c.textAlign='center';c.fillText(short(teamID),128,53);c.font='900 150px Arial';c.fillText('07',128,190);c.fillRect(70,213,116,6)})
 if(!kits.has(teamID))kits.set(teamID,fabric(A,B,skin,hair,teamID))
 const rig=athlete(root,lit,kits.get(teamID),num)
 if(detail)for(let d of [-1,1]){ell(ivory,d*.034,.004,.082,.012,.01,.009);ell(hair,d*.034,.004,.091,.005,.006,.003)}
 if(bat){
 shape(A,[[-.009,.112,.129,0,-.011,B],[.004,.119,.13,0,-.012,B],[.012,.118,.13,0,-.012],[.061,.112,.123,0,-.012],[.11,.088,.092],[.132,.061,.066],[.146,0,0]],22)
 ell(A,0,.013,.095,.112,.01,.094,18)
 ell(navy,0,.019,-.138,.046,.014,.005)
 for(let x of [-.04,0,.04])ell(navy,x,.072,-.119+abs(x)*.29,.007,.009,.005)
 for(let d of [-1,1]){
 ell(A,d*.102,-.026,-.007,.018,.063,.054)
 ell(navy,d*.119,-.027,-.007,.004,.024,.025)
 for(let j=0;j<3;j++)ell(navy,d*.108,.041,-.037+j*.031,.005,.006,.011,6)
 box(navy,d*.106,-.086,.063,.006,.102,.007)}
 for(let j=0;j<4;j++){
 let y=-.046-j*.028
 for(let i=-7;i<7;i++){
 let a=i*.19,off=pos.length/3
 for(let da of [a,a+.19])for(let dy of [-.003,.003])vertex(.11*sin(da),y+dy,.145*cos(da)+.01,new T.Color('#303445'))
 quad(off,off+1,off+3,off+2)
 }}
 }else{ell(A,0,.079,0,.108,.079,.118);ell(A,0,.048,.11,.105,.009,.098)}
 mesh(head3)
 let limbs=[-1,1].map(d=>{
 let fore,pad
 if(bat){
 for(let i=0;i<3;i++)shape(ivory,[[.105+i*.31,.105,.116],[.179+i*.31,.105,.116]],22)
 shape(A,[[-.24,.081,.014,0,.113],[.03,.119,.045,0,.104],[.72,.102,.04,0,.097],[1,.08,.026,0,.087]],16)
 for(let i=-3;i<=3;i++){
 let zz=.15-.005*i*i
 shape(A,[[-.12,.01,.013,i*.024,zz],[.03,.014,.022,i*.024,zz],[.84,.012,.019,i*.022,zz],[1,.012,.014,i*.022,zz]],7)}
 ell(A,0,-.06,.112,.111,.21,.049)
 for(let i of [.13,.76])box(B,0,i,.174,.15,.032,.006)
 box(ivory,0,.29,.174,.059,.105,.009)
 pad=mesh(root)
 }
 ell(ivory,0,.065,.044,.066,.06,.143)
 ell(B,0,.025,.046,.07,.018,.148)
 for(let j=0;j<4;j++)box('#b9c0c9',0,.112-j*.006,.056+j*.018,.074,.009,.009)
 let shoe=mesh(root)
 if(bat)shape(ivory,[[.73,.041],[.86,.045],[.88,.047,.047,0,0,B],[.96,.048,.048,0,0,B],[1.05,.045]])
 if(bat)fore=mesh(root)
 ell(bat?ivory:skin,0,0,0,.054,.056,.049,8)
 if(bat)for(let j=-1;j<3;j++)ell(j===2?B:ivory,j*.019-.009,0,.032,.013,.05,.026,7)
 let hand=mesh(root)
 return {d,pad,shoe,fore,hand}
 })
 let stick=group(root)
 if(bat){
 shape('#19253d',[[-.217,.016],[.132,.016]])
 for(let j=0;j<15;j++)shape('#788392',[[-.18+j*.02,.0165],[-.178+j*.02,.0165]],8)
 box('#ffdfa6',0,-.476,0,.111,.57,.061)
 box('#d99c55',0,-.49,.03,.048,.51,.017)
 for(let s of [-1,1]){
 box(navy,0,-.326,.04*s,.095,.21,.005)
 box('#a4ff44',0,-.248,.045*s,.069,.044,.005)
 box('#f5ebe0',0,-.322,.045*s,.036,.068,.005)}
 box(B,0,-.76,0,.111,.013,.06)
 mesh(stick)
 }
 function pose(hip,yaw,lean,feet,hands,watch,batEnd,bladeQ,toes,free,motion){
 const fade=1-(free?.weight??0),roll=(motion?.roll??0)*fade,nod=(motion?.nod??0)*fade
 body.position.copy(hip);body.rotation.set(lean,yaw,roll,'YXZ')
 const at=(x,y,z)=>V(x,y,z).applyQuaternion(body.quaternion).add(hip)
 head3.position.copy(at(0,.731,.044));head3.rotation.set(bat?-.08+nod:0,watch,roll*.31,'YXZ')
 if(bat){
 stick.position.copy(hands);let axis=hands.clone().sub(batEnd).normalize()
 stick.quaternion.setFromUnitVectors(Y,axis);stick.rotateY(.25)
 if(bladeQ)stick.quaternion.copy(bladeQ)
 }
 limbs.forEach(({d,pad,shoe,fore,hand},i)=>{
  const foot=feet[i],ankle=foot.clone().add(V(0,.083,0)),h=at(.115*d,0,-.01),toe=toes?.[i]??yaw
  const kneel=i?0:(motion?.kneel??0)*fade,heel=i?0:(motion?.heel??0)*fade
  const pole=V(sin(toe),.08,cos(toe)).lerp(V(.12,-.89,-1),kneel)
  const knee=joint(h,ankle,.459,pole)
  if(kneel)knee.y=max(knee.y,.165*kneel)
  shoe.position.copy(foot);shoe.rotation.set(.61*heel,toe,0,'YXZ')
  if(pad){pad.position.copy(knee);pad.scale.y=-knee.distanceTo(ankle)
   pad.quaternion.setFromUnitVectors(V(0,-1,0),ankle.clone().sub(knee).normalize());pad.rotateY(toe)}
  const shoulder=at(.196*d,.483,.014),wrist=bat?V(0,d*.054,0).applyQuaternion(stick.quaternion).add(hands):hands[i]
  if(i===1&&free)wrist.lerp(free.point,free.weight)
  const lift=(motion?.elbow??0)*fade
  const armPole=V(bat?-d*.62:d*.65,-.8,bat?.63:-1)
  if(i&&bladeQ)armPole.set(.34,-.82,-.84).lerp(V(-.58,.72,-.86),min(1,lift))
  else armPole.lerp(V(.9,-.32,.48),lift*.65)
  const elbow=joint(shoulder,wrist,.303,armPole)
  if(bat)hand.quaternion.identity().slerp(stick.quaternion,(motion?.weight??0)*fade)
  rig.solve(i,body.quaternion,h,knee,ankle,shoulder,elbow,wrist)
  if(fore)between(fore,elbow,wrist)
  hand.position.copy(wrist)
 })
 rig.update(body,head3)
 }
 lowDetail=false
 return {root,pose,stick}
}
let actors,batter,bowler,ball,fielders,shade,bails=[],base,blur,marker,shadowPairs=[],rope
function build(){
 if(actors){scene.remove(actors);actors.traverse(o=>{o.geometry?.dispose();if(o.material?.map){o.material.map.dispose();o.material.dispose()}})}
 kits.clear()
 if(cpu){if(!base){render();base=ptr}ptr=base}
 activeFielder=null;cacheFrame=false;actors=group();shadowPairs=[];bails=[]
 batter=player(+team.value,true,true,true);bowler=player(opp,false,true)
 other=player(+team.value,true);keeper=player(opp);keeper.root.visible=false
 setGuard()
 fielders=[[-8,-16],[8,-19],[-17,-30],[19,-34],[-29,-9],[32,-13],[1,-48],[-24,22],[28,18]].map(([x,z])=>{
 let f=player(opp);f.root.position.set(x,0,z);f.root.rotation.y=atan2(-x,-z);f.start=f.root.position.clone();f.yaw=f.root.rotation.y
 f.pose(V(0,.89,0),0,.48,[V(-.29,0,.06),V(.29,0,-.04)],[V(-.22,.66,.47),V(.22,.66,.47)],0)
 return f})
 for(let z of [1.06,-19.06]){
 for(let j=-1;j<=1;j++){
 shape(navy,[[0,.019,.019,j*.095,z],[.71,.019,.019,j*.095,z],[.72,0,0,j*.095,z]],10)
 for(let y of [.07,.35,.59,.69])shape('#d5ff38',[[y,.02,.02,j*.095,z],[y+.02,.02,.02,j*.095,z]],10)
 }
 for(let d of [-1,1]){
 if(d===-1)mesh(actors)
 box('#f26145',0,0,0,.101,.02,.022)
 let b=mesh(actors);b.position.set(d*.0475,.726,z);if(z>0)bails.push(b)}
 }
 mesh(actors)
 ell('#fffef8',0,0,0,RADIUS,RADIUS,RADIUS,20)
 shape('#ae291c',[[-.0016,RADIUS+.0006],[.0016,RADIUS+.0006]],20)
 ball=mesh(actors,flat)
 ell('#53422e',0,0,0,.043,.002,.037);shade=mesh(actors,flat)
 for(let i=0;i<36;i++){
 let a=i*tau/36,b=a+.11,o=pos.length/3
 for(let t of [a,b])for(let r of [.149,.166])vertex(r*cos(t),.006,r*sin(t),new T.Color('#caff38'))
 quad(o,o+1,o+3,o+2)}
 marker=mesh(actors,flat)
 const shadowMat=new T.MeshBasicMaterial({color:0x1c1724,side:T.DoubleSide,transparent:true,opacity:.42,depthWrite:false,stencilWrite:true,stencilRef:1,stencilFunc:T.NotEqualStencilFunc,stencilZPass:T.ReplaceStencilOp})
 for(let actor of [batter,bowler,other,keeper,...fielders]){
  const root=actor.root;root.staticField=actor!==batter&&actor!==bowler
  root.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.material.map&&!o.material.isMeshPhongMaterial)return
   const s=new T.Mesh(o.geometry,shadowMat)
   s.playerRoot=o.playerRoot=root;s.isShadow=true;s.far=actor!==batter;s.matrixAutoUpdate=false;s.frustumCulled=false
   s.staticField=o.staticField=root.staticField
   actors.add(s);shadowPairs.push([o,s,root])
  })
 }
 sortActors()
}
function sortActors(){
 const rank=o=>!o.staticField?2:[other.root,keeper.root,activeFielder?.root].includes(o.playerRoot??o)?1:0
 actors.children.sort((a,b)=>rank(a)-rank(b))
}
const proj=new T.Matrix4().set(1,.67,0,0,0,.00005,0,.007,0,.5,1,0,0,0,0,1)
function shadows(){
 actors.updateMatrixWorld()
 for(let [o,s,root] of shadowPairs){s.visible=root.visible;if(s.visible)s.matrix.multiplyMatrices(proj,o.matrixWorld)}
}
let kind,height,aim,curve,pitchAt,speed,bounced,endAt,reason,stroke,delivery
const path=u=>trajectory(u,delivery)
const deliveryState=()=>({shot,line,kind,height,dir,duration,endAt,choice,diff,delivery})
const guard=()=>({hip:V(0,.953,0),turn:-.36,lean:.16,feet:[V(-.19,0,.05),V(.19,0,0)],grip:V(-.284,.824,.217),watch:-.06,end:V(-.38,.045,.21),toes:[-.36,-.36]})
function applyPose(actor,p){actor.pose(p.hip,p.turn,p.lean,p.feet,p.grip,p.watch,p.end,p.q,p.toes,p.free,p.motion)}
function setGuard(){
 batter.root.position.set(0,0,0);batter.root.rotation.y=0
 other.root.position.set(1.735,0,-17.85);other.root.rotation.y=0;applyPose(other,guard())
}
function run(actor,p,t,i){
 const r=runningPose(t,i,result),w=r.startBlend
 if(!w)return applyPose(actor,p)
 const start=i?V(1.735,0,-17.85):V(0,0,0)
 if(!i){
  start.copy(p.hip);start.y=0;p.hip.x=p.hip.z=0
  p.grip.sub(start);p.end.sub(start);p.feet.forEach(f=>f.sub(start))
 }
 actor.root.position.copy(start.lerp(r.root,w));actor.root.rotation.y=w*r.yaw
 const axis=p=>new T.Quaternion().setFromUnitVectors(Y,p.grip.clone().sub(p.end).normalize())
 const q=(p.q||axis(p)).slerp(axis(r),w)
 applyPose(actor,{hip:p.hip.lerp(r.hip,w),turn:mix(p.turn,r.turn,w),lean:mix(p.lean,r.lean,w),
 feet:p.feet.map((f,k)=>f.lerp(r.feet[k],w)),toes:p.toes.map(a=>mix(a,0,w)),grip:p.grip.lerp(r.grip,w),
 end:p.end.lerp(r.end,w),q,watch:mix(p.watch,0,w),motion:p.motion,free:{point:r.free,weight:w}})
}
function keeperReady(){
 keeper.root.visible=broadcast
 keeper.root.position.set(.36,0,kind===3?3.7:7.2);keeper.root.rotation.y=PI
 keeper.pose(V(0,.704,0),0,.69,[V(-.32,0,.02),V(.32,0,-.02)],[V(-.096,.37,.53),V(.096,.37,.53)],0)
}
function animatePlayers(f){
 const b=bowlerMotion(time,delivery.style)
 if(!bowler.settled||time<=2.6){
  bowler.root.position.copy(b.root);bowler.pose(b.hip,b.yaw,b.lean,b.feet,b.hands,-.057,null,null,[0,0])
  bowler.settled=time>2.6
 }
 if(flight&&f>=cutTime())keeper.root.visible=true
 const p=swingPose(time,deliveryState()),clock=flight?flight.clock(f):f
 if(flight?.running){run(batter,p,clock,0);run(other,guard(),clock,1)}
 else applyPose(batter,p)
 if(activeFielder&&flight?.pickup){
  const a=activeFielder,m=flight.pickup.pose(clock)
  a.root.position.copy(m.root);a.root.rotation.y=m.angle;a.pose(m.hip,0,m.lean,m.feet,m.hands,0)
  if(flight.running&&f>.61){
   keeper.root.visible=true;keeper.root.position.set(.12,0,2.08);keeper.root.rotation.y=PI
   const s=ease((clock-flight.pickup.arrival+.28)/.28),reach=.44+.1*s,y=.64+.24*s
   keeper.pose(V(0,.798,0),0,.55,[V(-.258,0,.09),V(.258,0,-.04)],[V(-.146+.098*s,y,reach),V(.146-.098*s,y,reach)],0)
  }
 }
 return b.release
}
let broadcast=false
try{broadcast=localStorage.chaseCamera==='tv'}catch{}
function squareView(f){return flight?.running&&f>max(.92,flight.land-.08)}
function cutTime(){
 if(broadcast)return camera.aspect<.86?.104:.167
 const lateral=abs(sin(aim)),backward=max(0,-cos(aim))
 return min(.24,(camera.aspect<.86?.04:.083)/max(.01,lateral+backward*.8),flight.land*.73)
}
function setupCamera(f){
 const aspect=camera.aspect,narrow=aspect<.86,portrait=max(.34,min(.86,aspect))
 const start=V(narrow?.36:.56,2.08,narrow?5.85:5.18),look=V(-.045,1.126,-1)
 let lens=narrow?46:41.5
 if(broadcast){
  start.set(1.62,7.55,-39.2)
  look.set(.03,1.16,-10.46)
  lens=narrow?25.5:18.9
 }
 if(squareView(f)){
  start.set((aim>0?-1:1)*(narrow?max(32,16/aspect):27),narrow?16:12,-7.5)
  lens=narrow?66:max(30,min(56,57/aspect))
  look.set(0,.58,-9)
 }else if(flight){
  const p=ball.position,d=V(sin(aim),0,-cos(aim)),across=V(cos(aim),0,sin(aim))
  const side=sin(aim)<0?1:-1,cut=cutTime()
  if(f<cut){
   const pan=ease(f/cut)
   look.lerp(p,pan*(broadcast?.74:narrow?.53:.43));look.y+=.095*pan
   lens+=pan*2
  }else{
   const boundary=flight.ropeTime!==null,high=flight.apex>5
   const radius=Math.hypot(p.x,p.z)
   const follow=flight.sample(min(f+.048,flight.land))
   if(f<.52){
    // A low, side-on shot holds both the follow-through and the departing ball.
    start.copy(across).multiplyScalar(side*20).addScaledVector(d,3)
    start.y=4.4
    const w=ease((f-cut)/(.52-cut))
    look.copy(p).multiplyScalar(.47+w*.39);look.y+=.56
    const span=max(narrow?8:5.4, (radius*(1-w*.65)+4.5)/aspect,p.y+4.6)
    lens=2*Math.atan(span/(2*start.distanceTo(look)))*180/PI
   }else{
    // Pan from a fixed tower. A low boundary camera follows skidding shots
    // from the side so both edges of the rope remain distinguishable.
    const fence=boundary&&!high&&radius>46
    if(fence){start.copy(d).multiplyScalar(49).addScaledVector(across,side*28);start.y=7.65}
    else {start.copy(across).multiplyScalar(side*42).addScaledVector(d,19);start.y=high?23.8:14}
    const zoom=ease((radius-18)/51)
    const span=(fence?13.8-4.9*zoom:high?23-10*zoom:16-5.8*zoom)*(narrow?1.39:1)
    look.copy(p).lerp(follow,.65)
    look.y+=high?1.08-2.1*zoom:.94
    lens=2*Math.atan(span/(2*start.distanceTo(look)))*180/PI
   }
  }
 }
 camera.fov=lens;camera.position.copy(start);camera.lookAt(look);camera.updateProjectionMatrix()
}
function ballScale(p){
 // Native diameter up close. Guarantee a readable 3 CSS pixels in a wide shot.
 const pixels=innerHeight*RADIUS/(camera.position.distanceTo(p)*Math.tan(camera.fov*PI/360))
 return max(1,min(1.72,3/max(.01,pixels)))
}
function showTiming(t){
 const {position}=meterAt(endAt,diff,t)
 needle.style.left=position+'%'
}
function draw(){
 const f=phase==='flight'?max(0,time-contactAt):0,hand=animatePlayers(f)
 const u=cl((time-1.38)/duration)
 const p=time<1.38?hand:flight?flight.sample(f):path((time-1.38)/duration)
 marker.visible=phase==='bowl'&&time>.78&&u<pitchAt
 if(marker.visible){marker.position.copy(path(pitchAt));marker.position.y=0}
 for(let i=0;i<2;i++){let t=reason==='Bowled'?max(0,f-.106):0;bails[i].position.set((i-.5)*(.095+t),max(.03,.726+t*2.2-t*t*5),1.06+t*1.3);bails[i].rotation.x=t*14}
 ball.position.copy(p);ball.rotation.set(time*17,.3,time*6)
 setupCamera(f)
 radar.style.transform=broadcast?'rotate(180deg)':''
 const k=ballScale(p)
 if(phase==='flight'&&f>.32){meter.style.opacity=0;cue.textContent=''}
 if(flight){
  dot.setAttribute?.('cx',50+p.x*.66);dot.setAttribute?.('cy',50+p.z*.66)
 }
 ball.scale.setScalar(k);shade.position.set(p.x+.67*(p.y-RADIUS),.016,p.z+.5*(p.y-RADIUS))
 shade.visible=(!!flight||p.z<1.2)&&p.y<4&&Math.hypot(p.x,p.z)<73;ball.visible=!!flight||p.z<2.5
 shadows();render()
}
teams.forEach((t,j)=>team.add(new Option(t,j)))
team.onchange=()=>team.style.borderColor=colors[team.value]
let level=1
try{level=+localStorage.chaseLevel||1}catch{}
lv.textContent=level
for(let el of overs.children)el.onclick=()=>{overs.querySelector('.on').className='';el.className='on';oversN=+el.textContent}
let ambience,loop,muted=false
async function stadiumAudio(){
 if(!audio||muted||!game||game.hidden||!overlay.hidden||loop)return
 try{
 ambience??=await audio.decodeAudioData(await (await fetch('stands.mp3')).arrayBuffer())
 if(muted||game.hidden||!overlay.hidden||loop)return
 loop=audio.createBufferSource();loop.buffer=ambience;loop.loop=true;loop.loopStart=.4;loop.loopEnd=7.66
 let vol=audio.createGain();vol.gain.value=.24;loop.connect(vol).connect(audio.destination);loop.start()
 }catch{}
}
function stopCrowd(){if(loop){loop.stop();loop=null}}
function cheer(){
 if(!audio||muted||!ambience)return
 let a=audio.createBufferSource(),g=audio.createGain();a.buffer=ambience;a.connect(g).connect(audio.destination)
 g.gain.value=.75;g.gain.exponentialRampToValueAtTime(.01,audio.currentTime+3.35);a.start(0,7.9,3.4)
}
function sound(f,len){
 if(!audio||muted)return
 let size=Math.ceil(audio.sampleRate*len),b=audio.createBuffer(1,size,audio.sampleRate),samples=b.getChannelData(0)
 for(let i=0;i<size;i++){
 let t=i/audio.sampleRate;samples[i]=(.32*sin(t*f*tau)+.26*sin(t*f*1.76*tau)+(rnd()-.5)*.63)*Math.exp(-t*7/len)}
 let a=audio.createBufferSource();a.buffer=b;a.connect(audio.destination);a.start()

}
const rnd=Math.random,short=j=>['CSK','MI','RCB','KKR','RR','SRH','PBKS','DC','GT','LSG'][j]
function update(){score.innerHTML=short(team.value)+' '+runs+'/'+w+' <small>'+Math.floor((120-balls)/6)+'.'+(120-balls)%6+' OV</small><br><small>VS '+short(opp)+' · TARGET '+target+'</small>';need.innerHTML='<b>'+Math.max(0,target-runs)+'</b> off '+balls+'<br><small>REQ '+(balls?(Math.max(0,target-runs)*6/balls).toFixed(2):'—')+' · LV '+level+'</small>'}
function panel(title,body,label,fn){cancelAim();stopCrowd();overlay.hidden=false;kicker.textContent='Dharamshala • Level '+level;head.textContent=title;info.innerHTML=body;action.textContent=label;action.onclick=()=>{overlay.hidden=true;last=performance.now();fn();stadiumAudio()}}
let oversN=5,balls,runs,w,target,diff,opp,phase='menu',time=0,last,shot,line,bounce,duration,result,dir,audio
const tips='<br><br><b>360° batting</b> · Aim anywhere, even behind you.<br>Green gives full power. Blue still makes contact. Drag further for loft. Tap for a quick shot.<br>Arrows or WASD to aim · Space to hit<br>X loft · C push · F front foot · B back foot<br>R or Replay after a hit · Pause for camera'
start.onclick=()=>{
 finishReview()
try{audio??=new AudioContext();audio.resume()}catch{}
home.hidden=true;game.hidden=false;opp=(+team.value+1+Math.floor(rnd()*9))%10
diff=1-Math.exp(-(level-1)/7);balls=oversN*6;target=level===1?200:174+Math.floor(38*rnd()+26*diff)
runs=w=0
for(let j=0;j<120-balls;j++){if(rnd()<.04&&w<7)w++;else runs+=[0,0,1,1,1,1,2,2,4,6][Math.floor(rnd()*10)]}
runs=Math.max(0,Math.min(target-Math.ceil(balls*(1.05+.63*diff)),Math.max(runs,target-Math.ceil(balls*(1.93+.52*diff)))))
build();update();serve();draw()
panel((target-runs)+' off '+balls,(balls<120?'After '+(20-oversN)+' simulated overs · '+runs+'/'+w:'Full T20 innings')+'<br>Target '+target+' against '+short(opp)+tips,'Face first ball',()=>{})
}
back.onclick=()=>{finishReview();phase='menu';overlay.hidden=game.hidden=true;home.hidden=false;lv.textContent=level}
pause.onclick=()=>{
 if(reviewTime!==null){finishReview();draw()}
 panel('Paused',runs+'/'+w+' · '+balls+' balls left'+tips+'<br>Gamepad · Left stick for feet, aim with right and release to bat. Hold RT for loft.','Resume',()=>{})
 let btn=document.createElement('button')
 btn.textContent=muted?'Sound off':'Sound on';btn.onclick=()=>{muted=!muted;btn.textContent=muted?'Sound off':'Sound on';try{localStorage.chaseMuted=muted?'1':'0'}catch{}}
 const view=document.createElement('button')
 const label=()=>view.textContent=broadcast?'View · TV end':'View · Striker'
 label()
 view.onclick=()=>{
  broadcast=!broadcast;cacheFrame=false;label()
  if(phase==='bowl'){keeperReady();if(!choice){cue.textContent='';arrow.style.opacity=0}}
  try{localStorage.chaseCamera=broadcast?'tv':'striker'}catch{}
  draw()
 }
 info.append(document.createElement('br'),document.createElement('br'),btn,' ',view)
}
document.onvisibilitychange=()=>{if(document.hidden&&!game.hidden&&overlay.hidden)pause.click()}
function serve(){
 reviewButton.hidden=true
 choice=pointer=null;padActive=false
 arrow.style.opacity=0
 dot.setAttribute?.('cx',50);dot.setAttribute?.('cy',50)
 spots.innerHTML=fielders.map(p=>'<circle cx="'+(50+p.start.x*.66)+'" cy="'+(50+p.start.z*.66)+'" r="1.95"/>').join('')

 if(keeper)keeper.root.visible=false
 if(flight?.running&&batter)setGuard()
 flight=null
 if(activeFielder){
 let a=activeFielder;a.root.position.copy(a.start);a.root.rotation.y=a.yaw
 a.pose(V(0,.89,0),0,.48,[V(-.29,0,.06),V(.29,0,-.04)],[V(-.22,.66,.47),V(.22,.66,.47)],0)
 activeFielder=null
 }

 phase='bowl';time=0;shot=null;dir=0;msg.className='';reason='';result=null
 const previous=delivery?.style
 delivery=nextDelivery(balls,diff,rnd)
 ;({kind,line,curve,speed,pitchAt,height,duration}=delivery)
 if(previous!==delivery.style)cacheFrame=false
 if(keeper)keeperReady()
 $('bowling').textContent=({pace:'Fast pace',swing:'Swing',leg:'Leg spin',off:'Off spin'})[delivery.style]
 endAt=RELEASE+duration
 const {half}=meterAt(endAt,diff,endAt-SWING)
 meter.style.setProperty?.('--sweet',half+'%')
 meter.style.setProperty?.('--good',half*GOOD/PERFECT+'%')
 needle.style.background='#fff';cue.style.color=''
 bounced=false;msg.textContent='';cue.textContent='';needle.style.left='0%';meter.style.opacity=1
}
let choice=null,pointer=null,padActive=false,padAngle=0,padFoot='auto',padPower=false
const held=new Set(),radar=$('radar'),arrow=$('arrow'),dot=$('dot'),spots=$('spots')
const playable=()=>!game.hidden&&overlay.hidden&&phase==='bowl'&&shot===null
function cancelAim(){
 held.clear();pointer=null;padActive=false
 if(!choice){cue.textContent='';arrow.style.opacity=0}
}
function toWorld(s){
 return broadcast?selectShot(atan2(-sin(s.angle),-cos(s.angle)),s.mode,kind,s.foot):s
}
function aimAt(s){
 s=toWorld(s)
 cue.textContent=s.label
 arrow.setAttribute?.('transform','rotate('+s.angle*180/PI+' 50 50)')
 arrow.style.opacity=1;arrow.style.color=s.loft?'#ffc05c':'#dbff56'
}
function swing(s){
 if(!playable()||time<1)return
 choice=toWorld(s);aimAt(s)
 // Commit to the visible frame instead of projecting ahead by an input delay.
 shot=time;dir=Math.sign(choice.angle)
 showTiming(shot)
 const e=timingError(endAt,shot,diff),feedback=grade(e)
 const color=abs(e)<=PERFECT?'#ccff49':abs(e)<=GOOD?'#ffca63':feedback.startsWith('Too')?'#ff9671':'#9de3ff'
 needle.style.background=cue.style.color=color
 cue.textContent=feedback+' · '+choice.name
}
function drag(e){return gesture(e.clientX-pointer.x,e.clientY-pointer.y,min(innerWidth,innerHeight),kind)}
field.onpointerdown=e=>{
 if(!playable()||pointer||e.button!==0)return
 e.preventDefault();pointer={id:e.pointerId,x:e.clientX,y:e.clientY}
 field.setPointerCapture?.(e.pointerId)
}
field.onpointermove=e=>{
 if(pointer?.id===e.pointerId&&playable()){
  const s=drag(e)
  if(s)aimAt(s)
  else {arrow.style.opacity=0;cue.textContent=''}
 }
}
field.onpointerup=e=>{
 if(!pointer||pointer.id!==e.pointerId)return
 const dir=cl(pointer.x/innerWidth),quick=dir<.333?-1:dir>.667?1:0
 swing(drag(e)||toWorld(selectShot((broadcast?-quick:quick)*(kind===2?1.34:.69),'ground',kind)))
 pointer=null
}
field.onpointercancel=window.onblur=cancelAim
function keyChoice(action){
 const down=(a,b)=>Number(held.has(a)||held.has(b))
 const x=down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),y=down('ArrowUp','KeyW')-down('ArrowDown','KeyS')
 return selectShot(x||y?atan2(x,y):broadcast?PI:0,action==='KeyC'?'push':action==='KeyX'||down('ShiftLeft','ShiftRight')?'loft':'ground',kind,
 held.has('KeyF')?'front':held.has('KeyB')?'back':'auto')
}
window.onkeydown=e=>{
 if(game.hidden||!overlay.hidden||e.repeat)return
 if(e.code==='KeyR'&&phase==='flight')return toggleReview()
 if(e.code==='Escape')return pause.click()
 if(!playable()||!(/^(Arrow(Left|Right|Down|Up)|Space|Key[WASDXCFB]|Shift(Left|Right))$/.test(e.code)))return
 e.preventDefault();held.add(e.code)
 if(['Space','KeyX','KeyC'].includes(e.code))swing(keyChoice(e.code))
 else aimAt(keyChoice())
}
window.onkeyup=e=>{
 if(held.delete(e.code)&&playable()&&!pointer)aimAt(keyChoice())
}
function gamepad(){
 if(!playable()||!globalThis.navigator?.getGamepads)return
 let gp
 try{gp=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard')}catch{return}
 readPad(gp)
}
function readPad(gp){
 if(!gp){padActive=false;return}
 const [,y,x,z]=gp.axes,r=Math.hypot(x,z),power=gp.buttons[7]?.pressed
 const foot=y<-.4?'front':y>.4?'back':'auto'
 if(r>.56){
  padAngle=atan2(x,-z);padFoot=foot;padPower=power;padActive=true
  aimAt(selectShot(padAngle,power?'loft':'ground',kind,foot))
 }else if(padActive&&r<.32){
  padActive=false;swing(selectShot(padAngle,padPower?'loft':'ground',kind,padFoot))
 }
}
// Review draws directly from the same delivery and impact pose. Keep the
// innings clock stationary, including pickup, runs and score updates.
let reviewTime=null
const reviewButton=$('replay')
function finishReview(){
 reviewTime=null;cacheFrame=false
 game.className=''
 reviewButton.textContent='↺ Replay'
}
function toggleReview(){
 if(phase!=='flight'||!flight||!overlay.hidden)return
 if(reviewTime!==null){finishReview();draw();return}
 reviewTime=contactAt-.45
 game.className='replaying'
 $('reviewDetail').textContent=stroke+' · '+grade(timingError(endAt,shot,diff))+' · 0.35×'
 reviewButton.textContent='End replay'
 cacheFrame=false
}
reviewButton.onclick=toggleReview
function drawReview(t){
 const narrow=camera.aspect<.86
 const angle=choice?.angle??0
 const side=angle<-.45?1:-1
 // Use the open side of the stance to see both hands and the front pad.
 if(['Pull','Sweep'].includes(choice?.name)){
  camera.position.set(narrow?2.52:2.05,1.38,narrow?-5.56:-4.38)
 }else camera.position.set(narrow?5.42:4.28,1.29,side*(narrow?2.34:1.84))
 camera.fov=narrow?39:34
 camera.lookAt(V(-.18,1.07,-.09));camera.updateProjectionMatrix()
 batter.root.position.set(0,0,0);batter.root.rotation.y=0
 applyPose(batter,swingPose(t,deliveryState()))
 if(other){other.root.position.set(1.735,0,-17.85);other.root.rotation.y=0;applyPose(other,guard())}
 const p=t<contactAt?path((t-RELEASE)/duration):flight.sample(t-contactAt)
 ball.position.copy(p);ball.scale.setScalar(1);ball.visible=true;ball.rotation.set(t*16,t*7,t*4)
 shade.visible=p.y<3;shade.position.set(p.x+.67*(p.y-RADIUS),.016,p.z+.5*(p.y-RADIUS))
 marker.visible=false
 shadows();render()
}

function contact(hit){
 const err=timingError(endAt,shot,diff)
 contactAt=hit?.t??endAt+.064
 const stump=path(1+1.47*(delivery.pitchAt+delivery.loss*(1-delivery.pitchAt))/(delivery.span*delivery.loss))
 flight=hit?shotPath(hit,err,dir,kind,line,fielders,choice):null
 result=flight?flight.result:abs(stump.x)<.157&&stump.y<.772?'W':0
 reason=result==='W'?(hit?'Caught':'Bowled'):shot===null?'No shot':flight?.edge?grade(err)+' · Edge':!hit?(err>0?'Too early':'Too late'):grade(err)
 scored=false;phase='flight';activeFielder=flight?.fielder;aim=flight?.azimuth??0
 if(cpu&&actors&&flight?.running){cacheFrame=false;sortActors()}
 reviewButton.hidden=!hit
 if(hit){
  sound(flight.edge?878:abs(err)>.06?381:540,flight.edge?.071:.13)
  cue.textContent=grade(err)+' · '+(flight.edge?'Edge':abs(err)>.06?(err>0?'Toe':'Splice'):choice?.name??'Drive')
 }
 if(shot===null){meter.style.opacity=0;cue.textContent=''}
 stroke=choice?.name??(kind===2?['Pull','Straight punch','Square cut'][dir+1]:['Flick','Straight drive','Cover drive'][dir+1])
}
function scoreDelivery(){
 if(scored)return
 scored=true
 if(result==='W'){w++;sound(115,.16)}else runs+=result
 balls--;update()
 if(result>=4)cheer()
 const detail=result===6?' · '+Math.round(flight.carry)+' m':result===4?' · '+Math.round(flight.power*3.6)+' km/h':''
 msg.className=result>=4?'boundary':''
 msg.innerHTML=(result==='W'?'OUT':result===6?'SIX':result===4?'FOUR':result?'+'+result:'DOT')+'<small>'+reason+(flight?' · '+stroke+detail:'')+'</small>'
}
function next(){
 scoreDelivery()
if(runs<target&&balls&&w<10)return serve()
phase='end';let won=runs>=target
panel(won?'Chase complete!':runs===target-1?'Match tied':'Chase lost',runs+'/'+w+' · Target '+target+'<br>'+(won?'Won with '+balls+' balls left':runs===target-1?'Scores level':'Lost by '+(target-runs-1)+' runs'),won?'Play level '+(level+1):'Retry level',()=>start.click())
if(won){level++;try{localStorage.chaseLevel=level}catch{}}
}
let slow=0
function frame(now){
 if(reviewTime!==null&&overlay.hidden){
  reviewTime+=min(.075,max(0,(now-last)/1000))*.35
  if(reviewTime>=contactAt+.63){finishReview();draw()}
  else drawReview(reviewTime)
 }else if(phase!=='menu'&&overlay.hidden){
 let before=time,dt=(now-last)/1000;time+=phase==='bowl'?advance(time,dt,endAt,diff):min(.09,max(0,dt))
 if(dt>.038)slow++;else slow=max(0,slow-1)
 if(slow>10&&quality>.58&&phase==='bowl'&&time<1.25){quality*=.82;resize();slow=0}
 if(phase==='bowl'){
 let u=cl((time-1.38)/duration)
 gamepad()
 if(time>RELEASE&&before<=RELEASE)$('bowling').textContent=delivery.label+'  ·  '+Math.round(speed*3.6)+' km/h'
 if(time>RELEASE&&!cue.textContent)cue.textContent=['Yorker','Full','Short','Spin'][kind]+' · '+['Leg','Middle','Off'][line+1]
 if(u>=pitchAt&&!bounced){sound(126,.09);bounced=true}
 if(shot===null)showTiming(time)
 if(time>=endAt-.064){
  const hit=sweep(deliveryState(),path,before,time)
  if(hit||time>=endAt+.064)contact(hit)
 }
 }else if(phase==='flight'){
  const elapsed=time-contactAt
  if(elapsed>=(flight?.resolved??.11))scoreDelivery()
  if(elapsed>(flight?.duration??1.37))next()
 }
 draw()
 }
 last=now;requestAnimationFrame(frame)
}
// A read-only preview uses real deliveries and the same collision / review
// code as a match. It never starts an innings or changes saved progress.
function showShots(){
 const examples=[[1,1,.72,.765,36],[2,-1,-1.44,.61,36],[3,-1,-1.47,.71,24]]
 opp=1;diff=0;build()
 bowler.root.visible=false;keeper.root.visible=false
 home.hidden=true;game.hidden=false;$('hud').hidden=true
 game.className='replaying showcase'
 reviewButton.hidden=false;reviewButton.textContent='Play chase →'
 reviewButton.onclick=()=>location.assign(location.pathname)
 document.onvisibilitychange=null
 window.onkeydown=e=>{if(e.code==='Escape')reviewButton.click()}
 let index=0
 function loadStroke(){
  const [k,l,angle,bounce,s]=examples[index]
  kind=k;line=dir=l
  delivery=deliveryProfile(k,bounce,s,l,.11)
  height=delivery.height;duration=delivery.duration
  endAt=RELEASE+duration;shot=endAt-SWING
  choice=selectShot(angle,'ground',k)
  const hit=sweep(deliveryState(),path,endAt-.08,endAt+.066)
  contactAt=hit.t;flight=shotPath(hit,0,l,k,l,fielders,choice)
  reviewTime=contactAt-.41
  $('reviewDetail').textContent=(index+1)+' / 3   ·   '+choice.name+'   ·   0.35×'
 }
 function loopShots(now){
  if(now-last>90&&quality>.66&&++slow>9){quality*=.84;resize();slow=0}
  reviewTime+=min(.075,max(0,(now-last)/1000))*.35
  if(reviewTime>contactAt+.74){index=(index+1)%examples.length;loadStroke()}
  drawReview(reviewTime);last=now;requestAnimationFrame(loopShots)
 }
 loadStroke();last=performance.now();requestAnimationFrame(loopShots)
}
init().then(()=>new URLSearchParams(location.search).get('shots')==='1'?showShots():requestAnimationFrame(frame)).catch(e=>{start.textContent='Reload to retry • '+e.message;console.error(e)})
