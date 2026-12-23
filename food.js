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
 modal('Приём пищи',`
 <div id="picture"></div>
 <label class="file meal-photo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h4l2-3h6l2 3h4v15H3Z"/><circle cx="12" cy="13" r="4"/></svg><span>Добавить фото</span><input type="file" accept="image/*"></label>
 ${field('Что в блюде?','name',m?.name,'placeholder="Например, паста 300 г"')}
 <div id="giga"><div class="cloud"></div><p role="status"></p><div class="estimate"></div></div>
 <output aria-live="polite"></output><small class="assumptions"></small>
 <div id="parts"></div>${button('part','＋ Добавить ингредиент','add-part')}
 <details id="manual"><summary>Ввести КБЖУ вручную</summary>На всю порцию${nutrients(m?.parts?.length?null:m,'')}</details>
 <div class="other">
 <details id="analysis"><summary>Анализ на устройстве</summary><small>Фото остаётся на устройстве. Для первого запуска нужна загрузка модели (10 МБ). Можно указать продукты и вес через запятую.</small><button type="button">Распознать на устройстве</button><p role="status"></p><div></div></details>
 <details class="chat-import"><summary>Ввести ответ из чата вручную</summary><p>Скопируйте запрос, откройте чат и приложите фото там. Вы сами выбираете, что отправить Сберу.</p><button class="copy" type="button">Скопировать запрос</button><p class="copy-status" aria-live="polite"></p><textarea class="prompt" hidden readonly aria-label="Запрос для GigaChat"></textarea><a href="https://giga.chat/" target="_blank" rel="noopener noreferrer">Открыть GigaChat ↗</a><label>Ответ из чата<textarea maxlength="20000" rows="3" placeholder="Вставьте ответ целиком"></textarea></label></details>
 </div>`+
 (i!=null?button('erase:'+i,'Удалить запись'):''),v=>{
 const parts=read()
 if(!parts.length&&!manual.open)return
 const result=parts.length?totals(parts):Object.fromEntries(keys.map(k=>[k,num(v[k])]))
 const record={name:v.name,parts,photo,...result}
 if(!validMeal(record))return form.querySelector('#error').textContent='Проверьте граммовку и значения КБЖУ'
 store(record)
 },'Сохранить в дневник')
 const form=document.querySelector('form'),list=form.querySelector('#parts'),pic=form.querySelector('#picture')
 const submit=form.querySelector('.primary'),error=form.querySelector('#error'),manual=form.querySelector('#manual')
 const other=form.querySelector('.other'),notes=form.querySelector('.assumptions')
 other.before(error,submit)
 manual.open=!!m&&!m.parts?.length
 manual.ontoggle=()=>update()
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
 manual.querySelectorAll('input').forEach(el=>el.disabled=manual.hidden||!manual.open)
 submit.hidden=!parts.length&&!manual.open
 if(!parts.length)notes.textContent=''
 const result=totals(parts)
 const out=form.querySelector('output')
 out.replaceChildren()
 if(!parts.length)return
 if(!validMeal({name:'meal',parts,...result})){out.textContent='Проверьте массу и КБЖУ ингредиентов';return}
 const grams=+parts.reduce((sum,x)=>sum+x.g,0).toFixed(1)
 out.innerHTML='<strong>'+result.k+' ккал</strong><span>'+grams+' г</span><div>'+keys.slice(1).map((k,j)=>'<div><small>'+['Белки','Жиры','Углеводы'][j]+'</small>'+result[k]+' г</div>').join('')+'</div>'
 }
 function add(part){
 const prefix='item'+serial+++'-'
 const row=document.createElement('fieldset')
 row.innerHTML='<div class="ingredient">'+field('Продукт',prefix+'name',part?.name)+numeric('Масса, г',prefix+'g',part?.g)+'</div><details '+(part?'':'open')+'><summary>КБЖУ на 100 г</summary>'+nutrients(part,prefix)+button('drop','Убрать ингредиент')+'</details>'
 row.querySelector('button').onclick=()=>{row.remove();update()}
 list.append(row);update()
 return row
 }
 function show(){
 resetGiga()
 if(list.children.length)notes.textContent='Фотография изменилась. Проверьте прежний состав или запустите анализ ещё раз.'
 form.querySelector('.meal-photo span').textContent=photo?'Заменить фото':'Добавить фото'
 form.querySelector('.meal-photo').classList.toggle('compact',!!photo)
 pic.innerHTML=photo?'<img alt="Фото блюда" src="'+photo+'">'+button('clear','Удалить фото'):''
 if(photo)pic.querySelector('button').onclick=()=>{reset();photo='';show()}
 }
 function apply(parts,estimate){
  if((list.children.length||[...form.querySelectorAll('#manual input')].some(x=>x.value))&&!confirm('Заменить введённые ингредиенты и КБЖУ?'))return false
  list.replaceChildren()
 manual.open=false
 form.querySelector('#analysis').open=false
 error.textContent=''
 notes.textContent=estimate?'Уверенность — '+estimate.confidence+'. '+estimate.assumptions+(estimate.parts.filter(x=>x.g===100).length>=3?' Проверьте порции по 100 г.':''):''
  form.querySelectorAll('#manual input').forEach(x=>x.value='')
  parts.forEach(add)
  update()
  return true
 }
 const reset=attachAssistant({form,getPhoto:()=>photo,apply})
 const resetGiga=attachGiga({form,apply,reset,totals,stats,getPhoto:()=>photo})
 update()
 show()
 m?.parts?.forEach(add)
 form.querySelector('[data-act=part]').onclick=()=>add().querySelector('input').focus()
 list.oninput=update
 const upload=form.querySelector('[type=file]')
 upload.onchange=async e=>{
 e.stopPropagation()
 if(!upload.files.length)return
 reset();submit.disabled=upload.disabled=true
 try{photo=await thumbnail(upload.files[0]);reset();show();error.textContent=''}
 catch{error.textContent='Не удалось загрузить фото. Попробуйте JPEG или PNG.'}
 finally{submit.disabled=upload.disabled=false;upload.value=''}
 }
}
