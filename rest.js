const key='ferrum.rest.v1'
let end=0,remaining=0,tick
const bar=document.querySelector('#rest')
export function pulse(){
 if(navigator.vibrate)try{navigator.vibrate(35)}catch{}
}
function persist(){
 try{localStorage.setItem(key,JSON.stringify({end,remaining}))}catch{}
}
function display(){
 const seconds=end?Math.ceil((end-Date.now())/1000):remaining
 if(seconds<=0){
  const done=!!end
  end=remaining=0
  clearInterval(tick)
  persist()
  if(done)pulse()
  bar.querySelector('strong').textContent='Отдых окончен'
  bar.classList.add('finished')
  return
 }
 bar.querySelector('strong').textContent=[Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
}
export function rest(action,time){
 if(action==='stop'){
  clearInterval(tick)
  end=remaining=0
  bar.hidden=true
  document.body.classList.remove('resting')
  persist()
  return
 }
 if(action==='start'){remaining=0;end=Date.now()+time*1000}
 if(action==='pause'){
  if(end){remaining=Math.max(1,Math.ceil((end-Date.now())/1000));end=0}
  else{end=Date.now()+remaining*1000;remaining=0}
 }
 if(action==='more'){if(end)end+=15000;else remaining+=15}
 bar.hidden=false
 bar.classList.remove('finished')
 document.body.classList.add('resting')
 bar.querySelector('[data-act=pause]').textContent=end?'Пауза':'Дальше'
 clearInterval(tick)
 if(end)tick=setInterval(display,250)
 display()
 persist()
}
try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(saved?.end>Date.now()||saved?.remaining>0){
  end=saved.end;remaining=saved.remaining;rest('resume')
 }
}catch{}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&end)display()})
