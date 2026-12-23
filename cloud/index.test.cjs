const test=require('node:test')
const assert=require('node:assert/strict')
const {handlerFor}=require('./index.cjs')
const code='z'.repeat(40)
const env={FERRUM_ACCESS_CODE:code,GIGACHAT_CREDENTIALS:'test-only'}
const headers={Origin:'https://justcoom.github.io','Content-Type':'application/json','X-Ferrum-Key':code}
const event={headers,httpMethod:'POST',body:JSON.stringify({photo:'data:image/jpeg;base64,/9j/AA==',description:''})}
test('Only authorized requests reach Sber',async()=>{
 let calls=0
 const f=handlerFor(async()=>{calls++;return {removed:true}},env)
 for(const [patch,status] of [[{httpMethod:'OPTIONS'},204],[{headers:{...headers,Origin:'https://example.com'}},403],[{headers:{...headers,'X-Ferrum-Key':''}},403],[{body:'{}'},400],[{body:'bad'},400],[{body:'x'.repeat(2100001)},413]]){
  assert.equal((await f({...event,...patch})).statusCode,status)
 }
 assert.equal(calls,0)
 for(const e of [event,{...event,isBase64Encoded:true,body:Buffer.from(event.body).toString('base64')}]){
  const res=await f(e)
  assert.equal(res.statusCode,200)
  assert.equal(JSON.parse(res.body).removed,true)
 }
 assert.equal(calls,2)
})
test('Missing configuration and provider errors do not disclose secrets',async()=>{
 assert.equal((await handlerFor(null,{})(event)).statusCode,503)
 const res=await handlerFor(async()=>{throw Error('test-only')},env)(event)
 assert.equal(res.statusCode,502)
 assert.ok(!res.body.includes('test-only'))
})
test('Ferrum accepts 16 to 64 characters, including existing codes',async()=>{
 for(const size of [15,16,32,64,65]){
  const key='!@#'+'x'.repeat(size-3)
  const handler=handlerFor(async()=>({removed:true}),{...env,FERRUM_ACCESS_CODE:key})
  const res=await handler({...event,headers:{...headers,'X-Ferrum-Key':key}})
  assert.equal(res.statusCode,size<16||size>64?503:200)
 }
})
