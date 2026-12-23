import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze} from './giga.js'
import {readFileSync} from 'node:fs'
const meal={photo:'data:image/jpeg;base64,'+readFileSync('public/ferrum.jpg').toString('base64'),description:'Рис 150 г'}
for(const ok of [true,false]){
 test('GigaChat · очистка файлов при '+(ok?'успехе':'ошибке'),async()=>{
  const routes=[]
  async function mock(url,options){
   routes.push(new URL(url).pathname)
   if(url.endsWith('/oauth'))return Response.json({access_token:'access'})
   assert.equal(options.headers.Authorization,'Bearer access')
   if(url.endsWith('/models'))return Response.json({data:[{id:'GigaChat-2-Pro'}]})
   if(url.endsWith('/files')){
    assert.equal(options.body.get('purpose'),'general')
    return Response.json({id:'food'})
   }
   if(url.endsWith('/delete'))return Response.json({deleted:true})
   const message=JSON.parse(options.body).messages[0]
   assert.deepEqual(message.attachments,['food'])
   assert.match(message.content,/Рис 150 г/)
   return Response.json({choices:[{message:{content:ok?'{"parts":[{"name":"рис","g":150,"k":130,"p":2,"f":1,"c":28}]}':'ошибка'}}]})
  }
  const task=analyze(meal,'test',mock)
  if(ok)assert.equal((await task).estimate.parts[0].g,150)
  else await assert.rejects(task)
  assert.equal(routes.at(-1),'/v1/files/food/delete')
 })
}
for(const stage of ['авторизация','список моделей','загрузка фото','анализ фото']){
 test('404 · '+stage,async()=>{
  let deleted=false
  const mock=async url=>{
   if(url.endsWith('/delete')){deleted=true;return Response.json({deleted:true})}
   const [label,body]=url.endsWith('oauth')?['авторизация',{access_token:'access'}]:
    url.endsWith('models')?['список моделей',{data:[{id:'GigaChat-2-Pro'}]}]:
    url.endsWith('files')?['загрузка фото',{id:'food'}]:['анализ фото',{}]
   return label===stage?new Response('private',{status:404}):Response.json(body)
  }
  await assert.rejects(analyze(meal,'test',mock),e=>e.message.includes(stage)&&e.status===404&&!e.message.includes('private'))
  assert.equal(deleted,stage==='анализ фото')
 })
}
test('Переход между версиями Pro при 404 без второй загрузки',async()=>{
 const tried=[]
 let uploads=0
 const mock=async(url,{body})=>{
  if(url.endsWith('oauth'))return Response.json({access_token:'access'})
  if(url.endsWith('models'))return Response.json({data:[{id:'GigaChat-Pro'},{id:'GigaChat-2-Pro'}]})
  if(url.endsWith('files')){uploads++;return Response.json({id:'food'})}
  if(url.endsWith('delete'))return Response.json({deleted:true})
  tried.push(JSON.parse(body).model)
  if(tried.length===1)return new Response(null,{status:404})
  return Response.json({choices:[{message:{content:'{"parts":[{"name":"рис","g":150,"k":130,"p":2,"f":1,"c":28}]}'}}]})
 }
 assert.equal((await analyze(meal,'test',mock)).removed,true)
 assert.equal(uploads,1)
 assert.deepEqual(tried,['GigaChat-2-Pro','GigaChat-Pro'])
})
test('Удаление отправляется методом POST, даже если у запроса нет тела',async()=>{
 const calls=[]
 const mock=async(url,{method})=>{
  calls.push([new URL(url).pathname,method])
  if(url.endsWith('oauth'))return Response.json({access_token:'access'})
  if(url.endsWith('models'))return Response.json({data:[{id:'GigaChat-2-Pro'}]})
  if(url.endsWith('files'))return Response.json({id:'photo'})
  if(url.endsWith('/delete'))return Response.json({status:'deleted'})
  return Response.json({choices:[{message:{content:'{"parts":[{"name":"пицца","g":150,"k":270,"p":11,"f":10,"c":33}]}'}}]})
 }
 const result=await analyze(meal,'test',mock)
 assert.equal(result.removed,true)
 assert.deepEqual(calls.map(x=>x[1]),['POST','GET','POST','POST','POST'])
 assert.deepEqual(calls.at(-1),['/v1/files/photo/delete','POST'])
})
test('Гибридный режим и просмотр запроса без авторизации в выводе',async()=>{
 const mock=async(url,{body})=>{
  if(url.endsWith('oauth'))return Response.json({access_token:'private-bearer'})
  if(url.endsWith('models'))return Response.json({data:[{id:'GigaChat-Pro'}]})
  if(url.endsWith('files'))return Response.json({id:'photo'})
  if(url.endsWith('delete'))return Response.json({deleted:true})
  const prompt=JSON.parse(body).messages[0].content
  assert.match(prompt,/Режим «По отдельности»/)
  assert.match(prompt,/пасту болоньезе/)
  return Response.json({usage:{prompt_tokens:100,completion_tokens:40},choices:[{message:{content:'{"parts":[{"name":"рис","g":150,"k":130,"p":2,"f":1,"c":28}]}'}}]})
 }
 const {trace}=await analyze({...meal,mode:'split'},'private-key',mock)
 assert.equal(trace.usage.completion_tokens,40)
 assert.match(trace.prompt,/Рис 150 г/)
 assert.doesNotMatch(JSON.stringify(trace),/private-key|private-bearer|base64/)
})
