import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

// Small cacheable files allow interrupted model downloads to resume.
export function modelAssets(){
 const id='virtual:vision-assets'
 let manifest,dev=false
 const buffers=new Map()
 return {
  name:'ferrum-model-assets',
  configureServer(server){
   dev=true
   server.middlewares.use((req,res,next)=>{
    const data=buffers.get(req.url.slice(1))
    if(data)res.end(data)
    else next()
   })
  },
  buildStart(){
   manifest=['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm','model/vision.onnx','model/labels.bin'].map(file=>{
    const raw=readFileSync(file),payload=gzipSync(raw)
    const chunks=[]
    for(let i=0;i<payload.length;i+=512*1024){
     const source=payload.subarray(i,i+512*1024)
     const hash=createHash('sha256').update(source).digest('hex').slice(0,20)
     const fileName='ai/'+hash+'.bin'
     chunks.push({fileName,size:source.length})
     if(dev)buffers.set(fileName,source)
     else this.emitFile({type:'asset',fileName,source})
    }
    return {chunks,size:raw.length}
   })
  },
  resolveId(name){if(name===id)return '\0'+id},
  load(name){if(name==='\0'+id)return 'export default '+JSON.stringify(manifest)}
 }
}
