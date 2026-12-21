import foods from './foods.json'
function item(id,g){
 const [name,,portion,k,p,f,c]=foods[id]
 return {name,g:g??portion,k,p,f,c}
}
export function parseFood(text){
 const parts=[],unknown=[]
 for(const chunk of text.toLowerCase().replace(/(\d),(?=\d)/g,"$1.").split(/[,;\n+]|\s+(?:и|с|со)\s+/)){
  if(!chunk.trim())continue
  const id=foods.findLastIndex(row=>new RegExp('(?:^|[^а-яё])('+row[7]+')','iu').test(chunk))
  if(id<0){unknown.push(chunk);continue}
  const grams=chunk.match(/(\d+(?:\.\d+)?)\s*(кг|грамм[аов]*|гр|г)(?![а-яё])/u)
  const g=grams?Number(grams[1])*(grams[2]==='кг'?1000:1):undefined
  parts.push({...item(id,g||undefined),estimated:!g})
 }
 return {parts,unknown}
}
async function pixels(photo){
 const image=new Image()
 image.src=photo
 await image.decode()
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=224
 const ctx=canvas.getContext('2d'),size=Math.min(image.width,image.height)
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,224,224)
 const data=ctx.getImageData(0,0,224,224).data,n=224*224
 const input=new Float32Array(n*3)
 const mean=[.48145466,.4578275,.40821073],std=[.26862954,.26130258,.27577711]
 for(let i=0;i<n;i++)for(let c=0;c<3;c++)input[c*n+i]=(data[i*4+c]/255-mean[c])/std[c]
 return input
}
export function attachAssistant({form,getPhoto,apply}){
 const panel=form.querySelector('#analysis'),name=form.elements.name
 const run=panel.querySelector('button'),message=panel.querySelector('p'),choices=panel.querySelector('div')
 let worker,timeout,revision=0
 function reset(){
  revision++
  clearTimeout(timeout)
  worker?.terminate();worker=null
  choices.replaceChildren()
  message.textContent=''
  run.disabled=false
 }
 form.closest('dialog').addEventListener('close',reset,{once:true})
 name.oninput=reset
 function choice(label,parts){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=label
  b.onclick=()=>{
   if(!apply(parts))return
   if(!name.value.trim())name.value=parts.map(x=>x.name).join(', ').slice(0,100)
   reset()
   message.textContent='Проверьте массу и состав. КБЖУ примерные, добавленные масла и соусы учитываются отдельно.'
  }
  choices.append(b)
 }
 run.onclick=async()=>{
  reset()
  const current=revision
  const photo=getPhoto(),parsed=parseFood(name.value)
  if(parsed.parts.length){
   choice('Из описания · '+parsed.parts.map(x=>x.name+' '+x.g+' г'+(x.estimated?'*':'')).join(', '),parsed.parts)
   message.textContent='* Примерная порция. '+(parsed.unknown.length?'Не учтено: '+parsed.unknown.join(', '):'')
  }
  if(!photo){
   if(!parsed.parts.length)message.textContent='Добавьте фото или перечислите продукты через запятую, например «рис 150 г, курица 100 г».'
   return
  }
  run.disabled=true
  const status=document.createElement('p')
  status.textContent='Запускаю модель на устройстве… При первом запуске загружается около 10 МБ.'
  choices.append(status)
  function stop(){
   worker?.terminate();worker=null
   clearTimeout(timeout);run.disabled=false
  }
  function fail(){
   if(current!==revision)return
   stop()
   status.textContent='Не удалось запустить модель. Проверьте интернет и повторите или добавьте продукты вручную.'
  }
  try{
   const input=await pixels(photo)
   if(current!==revision)return
   worker=new Worker(new URL('./vision.worker.js',import.meta.url),{type:'module'})
   worker.onerror=fail
   timeout=setTimeout(fail,300000)
   worker.onmessage=({data})=>{
    if(current!==revision)return
    if(!data)return fail()
    if(data.received||data.loading){
     clearTimeout(timeout)
     timeout=setTimeout(fail,300000)
     status.textContent=data.loading?'Анализирую фото…':'Загрузка модели · '+(data.received/1e6).toFixed(1)+' из '+(data.total/1e6).toFixed(1)+' МБ. Оставьте окно открытым.'
     return
    }
    stop()
    const ranks=data.map((score,id)=>({score,id})).sort((a,b)=>b.score-a.score)
    if(ranks[0].id>=foods.length||ranks[0].score<.34){
     status.textContent='Не удалось уверенно распознать еду. Снимите блюдо крупнее или укажите состав.'
     return
    }
    const gap=ranks[0].score-ranks[1].score
    const level=gap>.045?'высокая':gap>.018?'средняя':'низкая'
    status.textContent='По фото · уверенность в первом варианте — '+level+'. Выберите один вариант. Масса примерная, по фото не измеряется.'
    for(const {id} of ranks.filter(x=>x.id<foods.length).slice(0,3)){
     const part=item(id)
     choice(part.name+' · '+part.g+' г · ≈ '+Math.round(part.k*part.g/100)+' ккал',[part])
    }
   }
   worker.postMessage({pixels:input,base:new URL(import.meta.env.BASE_URL,location.href).href},[input.buffer])
  }catch{fail()}
 }
 return reset
}
