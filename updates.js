export const version=__FERRUM_VERSION__
let registration,checking,available=false
const notice=document.querySelector('#updateNotice')
const dialog=document.querySelector('dialog')
let deferred=false
function reveal(){
 notice.hidden=!available||deferred||dialog.open
}
export function deferUpdate(){
 deferred=true
 reveal()
 const status=document.querySelector('#updateStatus')
 if(status)status.textContent='Обновление отложено. Чтобы вернуться к нему, нажми «Проверить обновления».'
}
function ready(){
 available=true
 reveal()
}
export function installUpdates(){
 if(!import.meta.env.PROD||!('serviceWorker' in navigator))return
 dialog.addEventListener('close',reveal)
 new MutationObserver(reveal).observe(dialog,{attributes:true,attributeFilter:['open']})
 const sw=navigator.serviceWorker
 let controlled=!!sw.controller
 sw.addEventListener('controllerchange',()=>{
  if(controlled){
   const worker=sw.controller
   if(worker?.state==='activated')ready()
   else worker?.addEventListener('statechange',()=>{if(worker.state==='activated')ready()})
  }
  controlled=true
 })
 registration=sw.register(import.meta.env.BASE_URL+'sw.js',{scope:import.meta.env.BASE_URL,updateViaCache:'none'})
 registration.then(reg=>{
  if(reg.waiting)reg.waiting.postMessage({type:'SKIP_WAITING'})
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&navigator.onLine&&!available)checkUpdate()
  })
  window.addEventListener('online',()=>checkUpdate())
  setInterval(()=>{if(!document.hidden&&navigator.onLine&&!available)checkUpdate()},30*60*1000)
 }).catch(()=>{})
}
export async function checkUpdate(manual=false){
 const status=document.querySelector('#updateStatus')
 const show=text=>{if(manual&&status)status.textContent=text}
 if(manual)deferred=false
 if(available){reveal();show('Обновление готово. Нажми «Обновить».');return}
 if(!registration){show('Обновления недоступны в этом браузере.');return}
 if(!navigator.onLine){show('Для проверки нужен интернет.');return}
 show('Проверяю обновления…')
 try{
  checking??=registration.then(async reg=>{
   await reg.update()
   const worker=reg.installing||reg.waiting
   if(worker){
    await new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>finish(false),45000)
     function finish(ok){
      clearTimeout(timeout)
      worker.removeEventListener('statechange',changed)
      if(ok)resolve()
      else reject(Error())
     }
     function changed(){
      if(worker.state==='installed')worker.postMessage({type:'SKIP_WAITING'})
      if(worker.state==='activated'||worker.state==='redundant')finish(worker.state==='activated')
     }
     worker.addEventListener('statechange',changed)
     changed()
    })
    ready()
   }
  }).finally(()=>{checking=null})
  await checking
  show(available?'Обновление готово. Нажми «Обновить».':'Новых версий не найдено.')
 }catch{show('Не удалось проверить обновление. Попробуй ещё раз при стабильной связи.')}
}
