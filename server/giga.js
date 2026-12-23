import {randomUUID} from 'node:crypto'
import {mealPrompt,parseEstimate} from '../gigachat.js'

const base='https://api.giga.chat/v1'
const auth='https://ngw.devices.sberbank.ru:9443/api/v2/oauth'
export class GigaError extends Error {
 constructor(stage,status){
  super('GigaChat · '+stage+' · '+(status?'HTTP '+status:'ошибка соединения или ответа'))
  this.status=status
 }
}
export async function analyze({photo,description,mode='auto'},key,send=fetch){
 if(!key)throw Error('Не настроен GigaChat API.')
 const prefix='data:image/jpeg;base64,'
 if(typeof photo!=='string'||!photo.startsWith(prefix)||photo.length>1500000||typeof description!=='string')throw Error('Проверьте фото и описание.')
 const jpeg=Buffer.from(photo.slice(prefix.length),'base64')
 if(jpeg[0]!==255||jpeg[1]!==216)throw Error('Требуется фото JPEG.')
 async function request(stage,url,headers,body,method='POST'){
  try{
   const res=await send(url,{method,headers:{Accept:'application/json',...headers},body,redirect:'error',signal:AbortSignal.timeout(60000)})
   if(!res.ok)throw new GigaError(stage,res.status)
   return await res.json()
  }catch(e){throw e instanceof GigaError?e:new GigaError(stage)}
 }
 const token=await request('авторизация',auth,{Authorization:'Basic '+key,RqUID:randomUUID(),'Content-Type':'application/x-www-form-urlencoded'},new URLSearchParams({scope:'GIGACHAT_API_PERS'}))
 if(!token.access_token)throw new GigaError('получение токена')
 const bearer={Authorization:'Bearer '+token.access_token}
 const catalog=await request('список моделей',base+'/models',bearer,undefined,'GET')
 const models=['GigaChat-2-Pro','GigaChat-Pro'].filter(id=>catalog.data?.some(m=>m.id===id))
 if(!models.length)throw new GigaError('в списке нет модели Pro')
 const file=new FormData()
 file.append('purpose','general')
 file.append('file',new Blob([jpeg],{type:'image/jpeg'}),'meal.jpg')
 const {id}=await request('загрузка фото',base+'/files',bearer,file)
 if(typeof id!=='string'||!id)throw Error('Ошибка загрузки снимка.')
 const prompt=mealPrompt(description,mode)
 let estimate,trace,removed=false
 try{
  for(const model of models){
   let result
   try{
    result=await request('анализ фото · '+model,base+'/chat/completions',{...bearer,'Content-Type':'application/json'},JSON.stringify({
     model,stream:false,temperature:0.1,max_tokens:1600,
     messages:[{role:'user',content:prompt,attachments:[id]}]
    }))
   }catch(e){
    if(e.status===404&&model!==models.at(-1))continue
    throw e
   }
   const reply=result.choices?.[0]?.message?.content
   try{estimate=parseEstimate(reply)}
   catch{throw new GigaError('разбор ответа · '+model)}
   trace={model,prompt,reply,usage:result.usage&&{
    prompt_tokens:result.usage.prompt_tokens,completion_tokens:result.usage.completion_tokens,
    precached_prompt_tokens:result.usage.precached_prompt_tokens}}
   break
  }
 }finally{
  try{
   const response=await request('удаление фото',base+'/files/'+encodeURIComponent(id)+'/delete',bearer)
   removed=response.deleted===true||response.status==='deleted'
  }catch{}
  if(!removed)console.warn('GigaChat не подтвердил удаление файла. Проверьте хранилище проекта.')
 }
 return {estimate,removed,trace}
}
