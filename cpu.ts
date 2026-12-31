// Perspective correct software path. Linear memory is provided by the host.
let W:i32,H:i32,B:i32,Z:i32
export function begin(w:i32,h:i32,b:i32,cached:bool):void{
 W=w;H=h;B=b;Z=B+4*w*h
 if(cached)return
 memory.fill(Z,0,4*w*h)
 memory.fill(B,179,4*w*h)
}
@inline function f(p:i32):f32{return load<f32>(p)}
@inline function dot(m:i32,x:f32,y:f32,z:f32):f32{return f(m)*x+f(m+16)*y+f(m+32)*z}
@inline function byte(x:f32):i32{return i32(min<f32>(255,max<f32>(0,x)))}
export function draw(v:i32,n:i32,indices:i32,count:i32,m:i32,t:i32,tw:i32,th:i32,tex:i32,mode:i32):void{
 for(let i=0;i<n;i++,v+=44){
 let x=f(v),y=f(v+4),z=f(v+8),p=t+i*32
 let d=dot(m+12,x,y,z)+f(m+60)
 if(d<.03){store<f32>(p+8,0);continue}
 let q:f32=1/d
 store<f32>(p,(1+(dot(m,x,y,z)+f(m+48))*q)*f32(W)*.5)
 store<f32>(p+4,(1-(dot(m+4,x,y,z)+f(m+52))*q)*f32(H)*.5)
 store<f32>(p+8,q)
 if(mode==2)continue
 let l:f32=1
 if(mode==0||mode==3){
 let nl=dot(m+64,f(v+12),f(v+16),f(v+20))
 l=.67+.42*max<f32>(0,nl)+.13*nl+.09*dot(m+68,f(v+12),f(v+16),f(v+20))
 }
 store<f32>(p+12,f(v+24)*l);store<f32>(p+16,f(v+28)*l);store<f32>(p+20,f(v+32)*l)
 if(!tex)continue
 store<f32>(p+24,f(v+36)*q*f32(tw));store<f32>(p+28,(1-f(v+40))*q*f32(th))
 }
 for(let j=0;j<count;j+=3){
 let a=t+load<i32>(indices+j*4)*32,b=t+load<i32>(indices+j*4+4)*32,c=t+load<i32>(indices+j*4+8)*32
 let az=f(a+8),bz=f(b+8),cz=f(c+8)
 if(az*bz*cz==0)continue
 let x=f(a),y=f(a+4),bx=f(b),by=f(b+4),cx=f(c),cy=f(c+4)
 let x0=max(0,i32(Mathf.ceil(min(x,min(bx,cx))-.5001))),x1=min(W-1,i32(Mathf.floor(max(x,max(bx,cx))-.4999)))
 let y0=max(0,i32(Mathf.ceil(min(y,min(by,cy))-.5001))),y1=min(H-1,i32(Mathf.floor(max(y,max(by,cy))-.4999)))
 if(x1<x0||y1<y0)continue
 let den=(by-cy)*(x-cx)+(cx-bx)*(y-cy)
 if(abs(den)<.002||(mode==3&&den>0))continue
 let dx=(by-cy)/den,ex=(cy-y)/den
 for(let r=y0;r<=y1;r++){
 let u=dx*(f32(x0)+.5-cx)+(cx-bx)*(f32(r)+.5-cy)/den
 let s=ex*(f32(x0)+.5-cx)+(x-cx)*(f32(r)+.5-cy)/den
 for(let col=x0;col<=x1;col++,u+=dx,s+=ex){
 let k:f32=1-u-s
 if(min(u,min(s,k))<-.00005)continue
 let at=(col+r*W)*4
 let q=u*az+s*bz+k*cz
 if(q<=f(Z+at)||(mode==2&&q-f(Z+at)<0.0000002))continue
 let color:i32
 if(mode==2){let under=load<i32>(B+at);if((under>>>24)==254)continue;color=((under&0xfefefe)>>1)+((under&0xf8f8f8)>>3)+0x0c0504}else if(tex){
 let tx=i32((u*f(a+24)+s*f(b+24)+k*f(c+24))/q)&(tw-1)
 let ty=i32((u*f(a+28)+s*f(b+28)+k*f(c+28))/q)&(th-1)
 color=load<i32>(tex+4*(tx+ty*tw))
 if((color>>>24)<120)continue
 if(mode==3){
 let brightness:f32=(u*f(a+12)+s*f(b+12)+k*f(c+12))/255
 color=byte(f32(color&255)*brightness)|(byte(f32((color>>8)&255)*brightness)<<8)|(byte(f32((color>>16)&255)*brightness)<<16)
 }
 }else{
 color=byte(u*f(a+12)+s*f(b+12)+k*f(c+12))|(byte(u*f(a+16)+s*f(b+16)+k*f(c+16))<<8)|(byte(u*f(a+20)+s*f(b+20)+k*f(c+20))<<16)
 }
 store<f32>(Z+at,q);store<i32>(B+at,color|(mode==2?0xfe000000:0xff000000))
 }
 }
 }
}
