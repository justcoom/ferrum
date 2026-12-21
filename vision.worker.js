import loader from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url"
import * as ort from 'onnxruntime-web/wasm'
import wasm from './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'

ort.env.wasm.numThreads=1
let ready
async function load(base){
 async function bytes(path){
  const url=new URL(path,base).href
  const cache=await caches.open('ferrum-vision-v1').catch(()=>null)
  const saved=await cache?.match(url)
  if(saved)return saved.arrayBuffer()
  const response=await fetch(url)
  if(!response.ok)throw Error('download')
  const buf=await response.arrayBuffer()
  if(buf.byteLength<100000)throw Error('file')
  await cache?.put(url,new Response(buf)).catch(()=>{})
  return buf
 }
 const [binary,model,labels]=await Promise.all([bytes(wasm),bytes('ai/vision.onnx'),bytes('ai/labels.bin')])
 ort.env.wasm.wasmPaths={mjs:new URL(loader,base).href};ort.env.wasm.wasmBinary=binary
 const session=await ort.InferenceSession.create(model,{executionProviders:['wasm']})
 return {session,labels:new Float32Array(labels)}
}
self.onmessage=async({data:{pixels,base}})=>{
 try{
  const {session,labels}=await(ready??=load(base))
  const input=new ort.Tensor('float32',pixels,[1,3,224,224])
  const out=await session.run({pixel_values:input})
  const vector=out.image_embeds.data,norm=Math.hypot(...vector)
  const scores=[]
  for(let i=0;i<labels.length;i+=vector.length){
   let dot=0
   for(let j=0;j<vector.length;j++)dot+=vector[j]*labels[i+j]
   scores.push(dot/norm)
  }
  self.postMessage(scores)
 }catch(err){console.error(err);ready=null;self.postMessage(null)}
}
