import {preview} from 'vite'
import {analyze} from './giga.js'
const key=process.env.GIGACHAT_CREDENTIALS?.trim()
if(!key)throw Error('Укажите GIGACHAT_CREDENTIALS в окружении сервера.')
const host='127.0.0.1',port=4192,origin='http://'+host+':'+port
let busy=false
const server=await preview({preview:{host,port,strictPort:true,cors:false},plugins:[{
 name:'ferrum-personal-giga',
 configurePreviewServer(server){
  server.middlewares.use('/api/gigachat',async(req,res)=>{
   res.setHeader('Cache-Control','no-store')
   res.setHeader('Content-Type','application/json')
   if(req.method!=='POST'||req.headers.origin!==origin||req.headers.host!==host+':'+port||req.headers['content-type']!=='application/json')return res.writeHead(403).end()
   if(busy)return res.writeHead(429).end()
   busy=true
   try{
    let data=''
    req.setEncoding('utf8')
    for await(const chunk of req){
     data+=chunk
     if(data.length>1600000)return res.writeHead(413).end()
    }
    res.end(JSON.stringify(await analyze(JSON.parse(data),key)))
   }catch(err){
    res.writeHead(502).end(JSON.stringify({error:/^GigaChat HTTP \d+$/.test(err.message)?err.message:'Ошибка анализа. Проверьте соединение и настройки API.'}))
   }finally{busy=false}
  })
 }
}]})
server.printUrls()
