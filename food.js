export function resize(weights,target){
 const units=Math.round(target*10)
 if(!Number.isSafeInteger(units)||!weights.length||units<weights.length||weights.some(x=>!Number.isFinite(x)||x<=0))return null
 const total=weights.reduce((a,b)=>a+b,0)
 if(!Number.isFinite(total))return null
 const exact=weights.map(g=>g/total*units)
 const result=exact.map(x=>Math.max(1,Math.floor(x)))
 let rest=units-result.reduce((a,b)=>a+b,0)
 while(rest){
  const step=Math.sign(rest)
  let best=-1
  for(let i=0;i<result.length;i++){
   if(result[i]+step<1)continue
   if(best<0||step*(exact[i]-result[i])>step*(exact[best]-result[best]))best=i
  }
  if(best<0)return null
  result[best]+=step
  rest-=step
 }
 return result.map(v=>v/10)
}
import {attachGiga} from './gigachat.js'
import {attachAssistant} from './assistant.js'
export const keys=['k','p','f','c']
const labels=['Ккал','Белки, г','Жиры, г','Углеводы, г']
export const stats=m=>m.k+' ккал · Б '+m.p+' · Ж '+m.f+' · У '+m.c
export const photoOK=value=>value===undefined||value===''||typeof value==='string'&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(value)
export function validMeal(m){
 const values=o=>keys.every(k=>Number.isFinite(o[k])&&o[k]>=0)
 const named=o=>typeof o.name==='string'&&o.name.trim()&&o.name.length<=100
 return named(m)&&(m.grams===undefined||Number.isFinite(m.grams)&&m.grams>0)&&values(m)&&photoOK(m.photo)&&(!m.parts||Array.isArray(m.parts)&&m.parts.every(o=>named(o)&&values(o)&&Number.isFinite(o.g)&&o.g>0))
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
 <label class="mode">Как считать<select id="mealMode"><option value="auto">Автоматически</option><option value="whole">Одно блюдо</option><option value="split">По отдельности</option></select></label>
 <div id="giga"><div class="cloud"></div><p role="status"></p><div class="estimate"></div></div>
 <output aria-live="polite"></output><small class="assumptions"></small>
 <label id="portion" hidden>Вес блюда, г<input type="text" inputmode="decimal" aria-label="Вес блюда, г" maxlength="10"><small>Вес съедобной части без костей. Пропорции сохранятся.</small></label>
 <div id="parts"></div>${button('part','＋ Добавить ингредиент','add-part')}
 <details id="manual"><summary>Ввести КБЖУ вручную</summary><label>Вес блюда, г (необязательно)<input id="manualGrams" inputmode="decimal" maxlength="10" value="${m?.grams??''}"></label>На всю порцию${nutrients(m?.parts?.length?null:m,'')}</details>
 <div class="other">
 <details id="trace" hidden><summary>Запрос и ответ GigaChat</summary><small>Доступны только в этой форме до её закрытия.</small><pre></pre></details>
 <details id="analysis"><summary>Анализ на устройстве</summary><small>Фото остаётся на устройстве. Для первого запуска нужна загрузка модели (10 МБ). Можно указать продукты и вес через запятую.</small><button type="button">Распознать на устройстве</button><p role="status"></p><div></div></details>
 <details class="chat-import"><summary>Ввести ответ из чата вручную</summary><p>Скопируйте запрос, откройте чат и приложите фото там. Вы сами выбираете, что отправить Сберу.</p><button class="copy" type="button">Скопировать запрос</button><p class="copy-status" aria-live="polite"></p><textarea class="prompt" hidden readonly aria-label="Запрос для GigaChat"></textarea><a href="https://giga.chat/" target="_blank" rel="noopener noreferrer">Открыть GigaChat ↗</a><label>Ответ из чата<textarea maxlength="20000" rows="3" placeholder="Вставьте ответ целиком"></textarea></label></details>
 </div>`+
 (i!=null?button('erase:'+i,'Удалить запись'):''),v=>{
 const parts=read()
 if(!parts.length&&!manual.open)return
 const result=parts.length?totals(parts):Object.fromEntries(keys.map(k=>[k,num(v[k])]))
 const record={name:v.name,parts,photo,...result}
 if(!parts.length&&manualGrams.value.trim())record.grams=num(manualGrams.value.trim())
 if(!validMeal(record))return form.querySelector('#error').textContent='Проверьте граммовку и значения КБЖУ'
 store(record)
 },'Сохранить в дневник')
 const form=document.querySelector('form'),list=form.querySelector('#parts'),pic=form.querySelector('#picture')
 const submit=form.querySelector('.primary'),error=form.querySelector('#error'),manual=form.querySelector('#manual')
 const other=form.querySelector('.other'),notes=form.querySelector('.assumptions')
 other.before(error,submit)
 manual.open=!!m&&!m.parts?.length
 manual.ontoggle=()=>update()
 const portion=form.querySelector('#portion'),mass=portion.querySelector('input')
 const manualGrams=form.querySelector('#manualGrams')
 let reference=m?.grams?{grams:m.grams,values:m}:null
 manualGrams.oninput=()=>{
  const grams=num(manualGrams.value)
  if(!reference||!Number.isFinite(grams)||grams<=0)return
  for(const k of keys)form.elements[k].value=+((reference.values[k]*grams/reference.grams).toFixed(1))
 }
 function rememberPortion(){
  const grams=num(manualGrams.value)
  reference=grams>0&&keys.every(k=>form.elements[k].value.trim())?{grams,values:Object.fromEntries(keys.map(k=>[k,num(form.elements[k].value)]))}:null
 }
 manualGrams.onchange=rememberPortion
 for(const k of keys)form.elements[k].onchange=rememberPortion
 let basis=[]
 mass.oninput=()=>{
  const text=mass.value.trim()
  const target=num(text)
  const weights=/^\d+([.,]\d)?$/.test(text)?resize(basis,target):null
  mass.setCustomValidity(weights?'':'Укажи положительный вес с точностью до 0,1 г.')
  if(!weights){form.querySelector('output').textContent='Проверь вес блюда';return}
  list.querySelectorAll('input[name$="-g"]').forEach((el,i)=>el.value=weights[i])
  update(true)
 }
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
 function update(scaling=false){
 const parts=read(),manual=form.querySelector('#manual')
 if(scaling!==true){
  basis=parts.map(x=>x.g)
  portion.hidden=mass.disabled=!basis.length||basis.some(x=>!Number.isFinite(x)||x<=0)
  mass.setCustomValidity('')
  mass.value=portion.hidden?'':+basis.reduce((a,b)=>a+b,0).toFixed(1)
 }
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
  reference=null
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
