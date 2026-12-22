import {randomUUID} from 'node:crypto'
import {mealPrompt,parseEstimate} from '../gigachat.js'

const base='https://api.giga.chat/v1'
const auth='https://ngw.devices.sberbank.ru:9443/api/v2/oauth'
export async function analyze({photo,description},key,send=fetch){
 if(!key)throw Error('Не настроен GigaChat API.')
 const prefix='data:image/jpeg;base64,'
 if(typeof photo!=='string'||!photo.startsWith(prefix)||photo.length>1500000||typeof description!=='string')throw Error('Проверьте фото и описание.')
 const jpeg=Buffer.from(photo.slice(prefix.length),'base64')
 if(jpeg[0]!==255||jpeg[1]!==216)throw Error('Требуется фото JPEG.')
 async function post(url,headers,body){
  const res=await send(url,{method:'POST',headers,body,redirect:'error',signal:AbortSignal.timeout(60000)})
  if(!res.ok)throw Error('GigaChat HTTP '+res.status)
  return res.json()
 }
 const token=await post(auth,{Authorization:'Basic '+key,RqUID:randomUUID()},new URLSearchParams({scope:'GIGACHAT_API_PERS'}))
 if(!token.access_token)throw Error('Проверьте авторизацию GigaChat.')
 const bearer={Authorization:'Bearer '+token.access_token}
 const file=new FormData()
 file.append('purpose','general')
 file.append('file',new Blob([jpeg],{type:'image/jpeg'}),'meal.jpg')
 const {id}=await post(base+'/files',bearer,file)
 if(typeof id!=='string'||!id)throw Error('Ошибка загрузки снимка.')
 let estimate,removed=false
 try{
  const result=await post(base+'/chat/completions',{...bearer,'Content-Type':'application/json'},JSON.stringify({
   model:'GigaChat-Pro',stream:false,temperature:0.1,max_tokens:1600,
   messages:[{role:'user',content:mealPrompt(description),attachments:[id]}]
  }))
  estimate=parseEstimate(result.choices?.[0]?.message?.content)
 }finally{
  try{
   const response=await post(base+'/files/'+encodeURIComponent(id)+'/delete',bearer)
   removed=response.deleted===true
  }catch{}
  if(!removed)console.warn('GigaChat не подтвердил удаление файла. Проверьте хранилище проекта.')
 }
 return {estimate,removed}
}
