// Radians measured clockwise from straight down the pitch.
export function selectShot(angle,mode,kind,foot='auto'){
 const deg=Math.abs(angle)*180/Math.PI,off=angle>0,short=kind===2
 const back=foot==='back'||foot==='auto'&&short
 let name
 if(deg>150)name=short?'Ramp':'Scoop'
 else if(deg>114)name=off?(short?'Upper cut':'Reverse sweep'):(short?'Hook':'Leg glance')
 else if(deg>64)name=off?(back||kind===1?'Square cut':'Reverse sweep'):(back?'Pull':'Sweep')
 else if(deg>16)name=off?(back?'Cover punch':'Cover drive'):(back?'Pull':deg>42?'Flick':'On drive')
 else name=back?'Back foot punch':'Straight drive'
 const sweep=name.endsWith('sweep')||name==='Sweep',ramp=deg>150,cross=sweep||['Square cut','Upper cut','Hook','Pull'].includes(name)
 const loft=mode==='loft',push=mode==='push'
 return {angle,mode,name,back,sweep,cross,ramp,loft,push,foot,
  label:(push?'Push · ':loft?'Loft · ':'')+name}
}
export function gesture(dx,dy,size,kind){
 const len=Math.hypot(dx,dy)
 return len<9?null:selectShot(Math.atan2(dx,-dy),len>=Math.min(106,size*.205)?'loft':'ground',kind)
}
