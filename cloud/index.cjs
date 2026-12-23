const { timingSafeEqual } = require('node:crypto')
const https = require('node:https')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const origin = 'https://justcoom.github.io'

// Use the Russian CA only for the two GigaChat hosts.
async function sberFetch(url, options) {
  const request = new Request(url,options)
  const target = new URL(request.url)
  if(!['https://api.giga.chat','https://ngw.devices.sberbank.ru:9443'].includes(target.origin)) throw Error('host')
  const body=request.body ? Buffer.from(await request.arrayBuffer()) : undefined
  const headers=Object.fromEntries(request.headers)
  if(body)headers['content-length']=body.length
  return new Promise((resolve,reject)=>{
    const req=https.request(target,{
      method:request.method,headers,signal:request.signal,
      ...(target.port==='9443'?{maxVersion:'TLSv1.2',ALPNProtocols:['http/1.1']}:{}),
      ca:readFileSync(join(__dirname,'sber-root.pem'))
    },res=>{
      const chunks=[]
      res.on('data',chunk=>chunks.push(chunk))
      res.on('error',reject)
      res.on('end',()=>resolve(new Response(res.statusCode===204?null:Buffer.concat(chunks),{status:res.statusCode})))
    })
    req.on('error',reject)
    req.end(body)
  })
}

function handlerFor(analyze,env) {
  return async event=>{
    const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':origin,
      'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Ferrum-Key','Access-Control-Max-Age':'600'}
    const reply=(statusCode,value)=>({statusCode,headers,body:value?JSON.stringify(value):'',isBase64Encoded:false})
    const error=(status,message)=>reply(status,{error:message})
    const h=Object.fromEntries(Object.entries(event.headers||{}).map(([k,v])=>[k.toLowerCase(),v]))
    if(h.origin!==origin)return error(403,'Недопустимый источник')
    if(event.httpMethod==='OPTIONS')return reply(204)
    if(event.httpMethod!=='POST')return error(405,'Требуется POST')
    const expected=Buffer.from(env.FERRUM_ACCESS_CODE||'')
    if(!/^[a-zA-Z0-9_-]{16,64}$/.test(expected.toString())||!env.GIGACHAT_CREDENTIALS?.trim())return error(503,'Сервис ещё не настроен')
    const supplied=Buffer.from(String(h['x-ferrum-key']||''))
    if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))return error(403,'Проверьте код Ferrum')
    if(!/^application\/json(?:;|$)/i.test(h['content-type']||''))return error(415,'Требуется JSON')
    if(typeof event.body!=='string'||event.body.length>2100000)return error(413,'Неверный размер запроса')
    let input
    try{input=JSON.parse(event.isBase64Encoded?Buffer.from(event.body,'base64').toString('utf8'):event.body)}
    catch{return error(400,'Ошибка JSON')}
    if(typeof input?.description!=='string'||input.description.length>100||typeof input.photo!=='string'||input.photo.length>1500000||!input.photo.startsWith('data:image/jpeg;base64,/9j/'))return error(400,'Проверьте снимок и описание')
    try{
      const data=await analyze(input,env.GIGACHAT_CREDENTIALS.trim().replace(/^Basic\s+/i,''),sberFetch)
      return reply(200,data)
    }catch{
      return error(502,'Ошибка анализа. Удаление файла не подтверждено. Проверьте проект GigaChat.')
    }
  }
}
exports.handlerFor=handlerFor
exports.handler=async event=>{
  const {analyze}=await import('./app/server/giga.js')
  return handlerFor(analyze,process.env)(event)
}

// Private diagnostic only. No credentials or image are sent.
exports.probe=async()=>{
  const oauth=await sberFetch('https://ngw.devices.sberbank.ru:9443/api/v2/oauth',{
    method:'POST',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json',RqUID:require('node:crypto').randomUUID(),'Content-Type':'application/x-www-form-urlencoded'},body:'scope=GIGACHAT_API_PERS'
  })
  return {oauth:oauth.status}
}
