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
