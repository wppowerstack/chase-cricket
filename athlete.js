import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {clone as cloneSkinned} from 'three/examples/jsm/utils/SkeletonUtils.js'
const models={}
let batterScene=null
const v=(...p)=>new T.Vector3(...p)
export async function loadAthlete(cpu){
 const tasks=['distance',cpu?'match':'athlete'].map(async name=>{
  let a=await (await fetch(name+'.bin')).arrayBuffer(),k=0
  function take(type,n){let b=new type(a,k,n);k+=b.byteLength;return b}
  const [n,m]=take(Uint32Array,3),bind=Array.from({length:12},()=>v().fromArray(take(Float32Array,3)))
  const rest=take(Float32Array,n*3),bones=take(Uint8Array,n*4),weights=take(Uint8Array,n*4),mat=take(Uint8Array,n),patch=take(Uint8Array,n),index=take(Uint16Array,m)
  if(k!==a.byteLength)throw Error('Model size mismatch')
  models[name]={bind,n,rest,bones,weights,mat,patch,index}
 })
 if(!cpu){
  tasks.push(new GLTFLoader().loadAsync('batter.glb').then(g=>{batterScene=g.scene}).catch(e=>console.error('batter.glb load error:',e)))
 }
 await Promise.all(tasks)
}
export function cloneBatter(){return batterScene?cloneSkinned(batterScene):null}
export function fabric(primary,accent,skin,hair,team){
 const cv=document.createElement('canvas');cv.width=512;cv.height=1024
 const c=cv.getContext('2d')
 c.translate(256,428);c.scale(500,-500)
 const gradient=c.createLinearGradient(0,-.98,0,.6)
 gradient.addColorStop(0,primary);gradient.addColorStop(.49,primary);gradient.addColorStop(1,[0,1,3,4,7,8].includes(team)?primary:accent)
 c.fillStyle=gradient;c.fillRect(-.54,-1.2,1.08,2)
 for(let i=0;i<26;i++){
  c.strokeStyle=i%2?'#ffffff26':'#13195312';c.lineWidth=i%2?.0014:.006
  const h=.01+i*.021
  c.beginPath();c.moveTo(-.23,h+.08);c.quadraticCurveTo(-.06,h+.04,0,h);c.lineTo(.23,h+.08);c.stroke()
 }
 c.fillStyle='#060c251f';c.fillRect(-.20,.016,.4,.044)
 c.fillStyle=primary;c.fillRect(-.20,.024,.4,.025)
 for(const d of [-1,1]){
  c.save();c.scale(d,1);c.fillStyle=accent;c.strokeStyle='#fff';c.lineWidth=.003
  c.beginPath();c.moveTo(.204,.39);c.bezierCurveTo(.197,.28,.096,.241,.174,.013);c.lineTo(.238,.022);c.lineTo(.214,.379);c.fill();c.stroke()
  c.beginPath();c.moveTo(.171,.008);c.bezierCurveTo(.245,-.201,.21,-.57,.264,-.942)
  c.lineWidth=.021;c.strokeStyle=accent;c.stroke();c.lineWidth=.003;c.strokeStyle='#fff';c.stroke()
  c.beginPath();c.moveTo(.022,.584);c.quadraticCurveTo(.044,.506,.186,.474);c.lineTo(.38,.407);c.lineTo(.51,.715);c.lineTo(.032,.699);c.fill();c.stroke()
  c.beginPath();c.rect(.19,.093,.38,.52);c.clip()
  c.translate(.199,.486);c.rotate(-.852)
  for(const [x,w,color] of [[.16,.72,skin],[.116,.048,primary],[.121,.005,'white'],[.135,.017,accent],[.154,.004,'white'],[.164,.009,'#170d1866']]){
   c.fillStyle=color;c.fillRect(x,-.32,w,.64)
  }
  c.restore()
 }
 c.resetTransform()
 let a=c.getImageData(0,0,512,1024)
 for(let j=0;j<a.data.length;j+=4){
  let x=(j>>2)&511,y=j>>11,k=.98+.037*Math.sin((y+x)*1.81)+.022*Math.sin((y-x)*1.81)
  for(let i=0;i<3;i++)a.data[j+i]*=k
 }
 c.putImageData(a,0,0)
 for(const [i,col] of [primary,accent,'#fff',skin,hair].entries()){c.fillStyle=col;c.fillRect(i*40,0,40,32)}
 const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
}
export function athlete(root,lit,uniform,number){
 const {bind,n,rest,bones,weights,mat,patch,index}=number?(models.match||models.athlete):models.distance
 const pos=new Float32Array(n*3),base=new T.BufferGeometry()
 base.setAttribute('position',new T.BufferAttribute(pos,3));base.setIndex(new T.BufferAttribute(index,1))
 const source=[],lookup=new Map(),uv=[],colors=[],tri=[],badgeIndices=[]
 for(let i=0;i<index.length;i+=3){
  const ids=[index[i],index[i+1],index[i+2]]
  let region=0
  const m=ids.map(j=>mat[j]).sort((a,b)=>a-b)[1]
  if(m>=3&&ids.every(j=>rest[j*3+1]>.5))region=m+1
  else if(ids.every(j=>Math.abs(rest[j*3])>.355))region=4
  if(number&&ids.every(j=>patch[j]))badgeIndices.push(...ids)
  for(const j of ids){
   const key=region*n+j
   if(!lookup.has(key)){
    lookup.set(key,source.length);source.push(j)
    const x=rest[3*j],y=rest[3*j+1],z=rest[3*j+2]
    uv.push(region?(20+(region-1)*40)/512:(256+500*x)/512,region?1-16/1024:1-(428-500*y)/1024)
    let shade=1+.06*Math.cos(145*y+8*x+3*z)*Math.exp(-Math.pow((y-.11)/.13,2))
    shade*=1-.11*Math.exp(-Math.pow((y-.036)*42,2))-.21*Math.exp(-Math.pow((y-.51)*18,2)-60*x*x)
    if(mat[j]===3)shade*=.87+.055*Math.sin(21*y)
    if(y<0)shade*=.69+.20*Math.min(1,Math.abs(x)*9)
    colors.push(shade,shade,shade)
   }
   tri.push(lookup.get(key))
  }
 }
 const g=new T.BufferGeometry(),kit=lit.clone()
 kit.map=uniform;kit.shininess=9;kit.specular.setHex(0x0e0e0e)
 const dyn=(size)=>new T.BufferAttribute(new Float32Array(size*3),3).setUsage(T.DynamicDrawUsage)
 const p=dyn(source.length),norm=dyn(source.length)
 g.setAttribute('position',p);g.setAttribute('normal',norm)
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(tri);g.dynamic=true
 function attach(geo,material){let mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;root.add(mesh)}
 attach(g,kit)
 let badge
 if(number){
  const decal=new T.BufferGeometry(),patchUV=[]
  badge=dyn(n);decal.setAttribute('position',badge)
  for(let j=0;j<n;j++)patchUV.push(.5-rest[j*3]/.258,(rest[j*3+1]-.164)/.297)
  decal.setAttribute('uv',new T.Float32BufferAttribute(patchUV.map(x=>Math.min(.998,Math.max(.002,x))),2))
  decal.setIndex(badgeIndices);decal.dynamic=true
  number.wrapS=number.wrapT=T.ClampToEdgeWrapping
  attach(decal,new T.MeshBasicMaterial({map:number,side:T.DoubleSide,alphaTest:.46}))
 }
 const mats=Array.from({length:10},()=>new T.Matrix4()),headRef=v(0,.744,.055)
 function joint(bone,a,b,start,end,rot){
  const from=b.clone().sub(a).applyQuaternion(rot),to=end.clone().sub(start),L=to.length()/from.length()-1
  const q=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()).multiply(rot)
  const t=mats[bone].makeRotationFromQuaternion(q),{x,y,z}=b.clone().sub(a).normalize()
  t.multiply(new T.Matrix4().set(1+L*x*x,L*x*y,L*x*z,0,L*y*x,1+L*y*y,L*y*z,0,L*z*x,L*z*y,1+L*z*z,0,0,0,0,1))
  t.setPosition(start.clone().sub(a.clone().applyMatrix4(t)));return q
 }
 function solve(i,rot,h,k,a,s,e,w){
  const j=6*i,b=2+4*i
  const arm=joint(b,bind[j],bind[j+1],s,e,rot)
  joint(b+1,bind[j+1],bind[j+2],e,w,arm)
  const leg=joint(b+2,bind[j+3],bind[j+4],h,k,rot)
  joint(b+3,bind[j+4],bind[j+5],k,a,leg)
 }
 function update(body,helmet){
  mats[0].makeRotationFromQuaternion(body.quaternion).setPosition(body.position)
  mats[1].makeRotationFromQuaternion(helmet.quaternion).setPosition(helmet.position.clone().sub(headRef.clone().applyQuaternion(helmet.quaternion)))
  for(let i=0;i<n;i++){
   let k=i*3,x=rest[k],y=rest[k+1],z=rest[k+2],a=0,b=0,c=0,sum=0
   for(let j=4*i;j<4*i+4&&weights[j];j++){
    const w=weights[j],m=mats[bones[j]].elements
    a+=w*(x*m[0]+y*m[4]+z*m[8]+m[12])
    b+=w*(x*m[1]+y*m[5]+z*m[9]+m[13])
    c+=w*(x*m[2]+y*m[6]+z*m[10]+m[14]);sum+=w
   }
   pos[k]=a/sum;pos[k+1]=b/sum;pos[k+2]=c/sum
  }
  base.computeVertexNormals()
  const normals=base.attributes.normal.array
  for(let i=0;i<source.length;i++)for(let j=0;j<3;j++){
   p.array[3*i+j]=pos[source[i]*3+j];norm.array[3*i+j]=normals[source[i]*3+j]
  }
  p.needsUpdate=true;norm.needsUpdate=true
  if(badge){for(let i=0;i<n*3;i++)badge.array[i]=pos[i]+normals[i]*.0021;badge.needsUpdate=true}
 }
 return {solve,update}
}
