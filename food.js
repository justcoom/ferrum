import {attachGiga} from './gigachat.js'
import {attachAssistant} from './assistant.js'
export const keys=['k','p','f','c']
const labels=['Ккал','Белки, г','Жиры, г','Углеводы, г']
export const stats=m=>m.k+' ккал · Б '+m.p+' · Ж '+m.f+' · У '+m.c
export const photoOK=value=>value===undefined||value===''||typeof value==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(value)
export function validMeal(m){
 const values=o=>keys.every(k=>Number.isFinite(o[k])&&o[k]>=0)
 const named=o=>typeof o.name==='string'&&o.name.trim()&&o.name.length<=100
 return named(m)&&values(m)&&photoOK(m.photo)&&(!m.parts||Array.isArray(m.parts)&&m.parts.every(o=>named(o)&&values(o)&&Number.isFinite(o.g)&&o.g>0))
}
async function thumbnail(file){
 const img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url
 await img.decode()
 const scale=Math.min(1,720/Math.max(img.width,img.height))
 const canvas=document.createElement('canvas')
 canvas.width=Math.max(1,Math.round(img.width*scale))
 canvas.height=Math.max(1,Math.round(img.height*scale))
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
 return canvas.toDataURL('image/jpeg',0.76)
 }finally{URL.revokeObjectURL(url)}
}
export function openMeal({i,copy,meals,modal,field,button,store}){
 const m=copy||meals[i]
 const numeric=(title,k,v)=>field(title,k,v,'inputmode="decimal"')
 const nutrients=(o,prefix)=>'<div class="grid">'+keys.map((k,j)=>numeric(labels[j],prefix+k,o?.[k])).join('')+'</div>'
 let photo=m?.photo||'',serial=0
 modal('Приём пищи',field('Что в блюде?','name',m?.name)+
 '<div id="picture"></div><label class="file">＋ Фото блюда<input type="file" accept="image/*"></label>'+
 '<section id="analysis"><small>Локальный анализ оставляет фото на устройстве. Первый анализ фото требует загрузки модели (~10 МБ). Состав можно указать через запятую с весом в граммах.</small><button type="button">Распознать КБЖУ на устройстве</button><p role="status"></p><div></div></section>'+
 '<details id="giga"><summary>Разобрать в GigaChat</summary><p role="status"></p><div class="estimate"></div><details class="chat-import"><summary>Ввести ответ из чата вручную</summary><p>Скопируйте запрос, откройте чат и приложите фото там. Вы сами выбираете, что отправить Сберу.</p><button class="copy" type="button">Скопировать запрос</button><p class="copy-status" aria-live="polite"></p><textarea class="prompt" hidden readonly aria-label="Запрос для GigaChat"></textarea><a href="https://giga.chat/" target="_blank" rel="noopener noreferrer">Открыть GigaChat ↗</a><label>Ответ из чата<textarea maxlength="20000" rows="3" placeholder="Вставьте ответ целиком"></textarea></label></details></details><output></output><div id="parts"></div>'+button('part','＋ Добавить ингредиент')+
 '<div id="manual">На всю порцию'+nutrients(m,'')+'</div>'+
 (i!=null?button('erase:'+i,'Удалить запись'):''),v=>{
 const parts=read()
 const result=parts.length?totals(parts):Object.fromEntries(keys.map(k=>[k,num(v[k])]))
 const record={name:v.name,parts,photo,...result}
 if(!validMeal(record))return form.querySelector('#error').textContent='Проверьте граммовку и значения КБЖУ'
 store(record)
 })
 const form=document.querySelector('form'),list=form.querySelector('#parts'),pic=form.querySelector('#picture')
 const num=s=>Number(s.replace(',','.'))
 function read(){
 return [...list.children].map(row=>{
 const values=[...row.querySelectorAll('input')].map(el=>el.value.trim())
 return {name:values[0],g:num(values[1]),...Object.fromEntries(keys.map((k,j)=>[k,num(values[j+2])]))}
 })
 }
 function totals(parts){
 return Object.fromEntries(keys.map(k=>[k,+parts.reduce((s,x)=>s+x.g*x[k]/100,0).toFixed(1)]))
 }
 function update(){
 const parts=read(),manual=form.querySelector('#manual')
 manual.hidden=!!parts.length
 manual.querySelectorAll('input').forEach(el=>el.disabled=manual.hidden)
 const result=totals(parts)
 form.querySelector('output').textContent=parts.length&&keys.every(k=>Number.isFinite(result[k]))?stats(result):''
 }
 function add(part){
 const prefix='item'+serial+++'-'
 const row=document.createElement('fieldset')
 row.innerHTML=field('Продукт',prefix+'name',part?.name)+numeric('Масса порции, г',prefix+'g',part?.g)+'На 100 г'+nutrients(part,prefix)+button('drop','Убрать ингредиент')
 row.querySelector('button').onclick=()=>{row.remove();update()}
 list.append(row);update()
 return row
 }
 function show(){
 resetGiga()
 pic.innerHTML=photo?'<img alt="Фото блюда" src="'+photo+'">'+button('clear','Удалить фото'):''
 if(photo)pic.querySelector('button').onclick=()=>{reset();photo='';show()}
 }
 function apply(parts){
  if((list.children.length||[...form.querySelectorAll('#manual input')].some(x=>x.value))&&!confirm('Заменить введённые ингредиенты и КБЖУ?'))return false
  list.replaceChildren()
  form.querySelectorAll('#manual input').forEach(x=>x.value='')
  parts.forEach(add)
  update()
  return true
 }
 const reset=attachAssistant({form,getPhoto:()=>photo,apply})
 const resetGiga=attachGiga({form,apply,reset,totals,stats,getPhoto:()=>photo})
 show()
 m?.parts?.forEach(add)
 form.querySelector('[data-act=part]').onclick=()=>add().querySelector('input').focus()
 list.oninput=update
 const upload=form.querySelector('[type=file]'),submit=form.querySelector('.primary'),error=form.querySelector('#error')
 upload.onchange=async e=>{
 e.stopPropagation()
 if(!upload.files.length)return
 reset();submit.disabled=upload.disabled=true
 try{photo=await thumbnail(upload.files[0]);reset();show();error.textContent=''}
 catch{error.textContent='Не удалось загрузить фото. Попробуйте JPEG или PNG.'}
 finally{submit.disabled=upload.disabled=false;upload.value=''}
 }
}
