import loader from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url"
import * as ort from 'onnxruntime-web/wasm'
import files from 'virtual:vision-assets'

ort.env.wasm.numThreads=1
let ready
async function load(base){
 const cache=await caches.open('ferrum-vision-v2').catch(()=>null)
 const total=files.flatMap(x=>x.chunks).reduce((s,c)=>s+c.size,0)
 let received=0
 async function chunk({fileName,size}){
  const url=new URL(fileName,base).href
  const saved=await cache?.match(url)
  if(saved){
   const data=await saved.arrayBuffer()
   if(data.byteLength===size)return data
  }
  for(let attempt=0;attempt<4;attempt++){
   const ctrl=new AbortController()
   const timer=setTimeout(()=>ctrl.abort(),110000)
   try{
    const res=await fetch(url,{signal:ctrl.signal})
    if(!res.ok)throw Error('download')
    const data=await res.arrayBuffer()
    if(data.byteLength!==size)throw Error('size')
    await cache?.put(url,new Response(data)).catch(()=>{})
    return data
   }catch(err){
    if(attempt===3||!navigator.onLine)throw err
    await new Promise(r=>setTimeout(r,1000*(attempt+1)))
   }finally{clearTimeout(timer)}
  }
 }
 const pending=files.flatMap(file=>file.chunks)
 async function next(){
  while(pending.length){
   const part=pending.shift()
   part.data=await chunk(part)
   received+=part.size
   self.postMessage({received,total})
  }
 }
 await Promise.all([next(),next(),next()])
 const [binary,model,labels]=await Promise.all(files.map(async file=>{
  const stream=new Blob(file.chunks.map(c=>c.data)).stream().pipeThrough(new DecompressionStream('gzip'))
  const result=await new Response(stream).arrayBuffer()
  if(result.byteLength!==file.size)throw Error('incomplete')
  return result
 }))
 self.postMessage({loading:true})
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
