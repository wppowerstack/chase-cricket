import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createCanvas,loadImage} from '@napi-rs/canvas'
let seed=5791
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const elements={}
globalThis.window=globalThis
globalThis.Option=function(){}
globalThis.document={getElementById(k){return elements[k]??={children:[],add(){},value:0,style:{},click(){this.onclick()}}},createElement(){return createCanvas(1,1)}}
globalThis.innerWidth=896;globalThis.innerHeight=615;globalThis.devicePixelRatio=1
globalThis.ImageData=class{constructor(data){this.data=data}}
globalThis.fetch=async path=>new Response(fs.readFileSync('dist/'+path))
globalThis.fromAssets=()=>loadImage('dist/ground.webp')
globalThis.assert=assert
globalThis.snap=(name,f)=>{
 if(!process.env.STILLS)return
 const canv=createCanvas(f.width,f.height),ctx=canv.getContext('2d'),data=ctx.createImageData(f.width,f.height)
 data.data.set(f.data);ctx.putImageData(data,0,0)
 fs.writeFileSync(process.env.STILLS+'/'+name+'.png',canv.toBuffer('image/png'))
}
const app=fs.readFileSync('main.js','utf8').split('init().then(')[0]
const test=fs.readFileSync('tooling/cases.js','utf8')
const bundle=buildSync({stdin:{contents:app+'\n'+test,resolveDir:process.cwd()},platform:'node',bundle:true,format:'esm',write:false})
try{await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))}
catch(e){console.error(e.message,e.stack.split('\n').slice(1,4).map(l=>l.slice(-30)));process.exitCode=1}
