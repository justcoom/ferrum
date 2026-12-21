import {openMeal,keys,stats,validMeal} from './food.js'
import '@fontsource/oswald/cyrillic-600.css'
import '@fontsource/oswald/latin-600.css'
import './style.css'
import {get,set} from 'idb-keyval'
const $=s=>document.querySelector(s), dialog=$('dialog'),form=$('form')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const date=d=>d.toLocaleDateString('sv-SE')
const today=()=>date(new Date())
let day=today(),page=0,data,save
const shift=n=>{const d=new Date(day+'T12:00'); d.setDate(d.getDate()+n);return date(d)}
const workout=()=>data.days[day]
const meals=()=>data.food[day]||[]
const button=(a,t,c='')=>`<button type="button" class="${c}" data-act="${a}">${t}</button>`
const paths=['M2 9v6M5 5v14M8 8v8M8 12h8M16 8v8M19 5v14M22 9v6','M4 3v6q3 5 6 0V3M7 3v18M18 21V3q-5 3-4 11h4','M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z']
let timer
function notify(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3200)}
function calendar(){
 const first=-(new Date(day+'T12:00').getDay()+6)%7
 const dates=Array.from({length:7},(_,i)=>shift(first+i))
 const fmt=(s,month=true)=>new Date(s+'T12:00').toLocaleDateString('ru',{day:'numeric',...(month?{month:'long'}:{})})
 return `<div class="week">${button('prev','‹')}<span>${fmt(dates[0],dates[0].slice(0,7)!==dates[6].slice(0,7))}–${fmt(dates[6])}</span>${button('next','›')}</div>
 <div class="dates">${dates.map((d,i)=>button('date:'+d,`<small>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</small>${+d.slice(-2)}<b>${page?(data.food[d]?.length?'•':''):(data.days[d]?.done?'✓':data.days[d]?'•':'')}</b>`,(d===day?'selected ':'')+(d===today()?'today':''))).join('')}</div>${day!==today()?button('today','К сегодня','link'):''}`
}
function planner(){
 const w=workout()
 if(!w)return '<section><h1>Тренировок нет</h1>'+button('create','＋ Создать тренировку','primary')+button('repeat','Повторить прошлую тренировку')+'</section>'
 const n=w.items.filter(x=>x.done).length
 return `<div class="row"><h1>${esc(w.title)}</h1>${button('options','•••','plain')}</div>
 <div class="row">${n} из ${w.items.length}<progress max="${w.items.length||1}" value="${n}"></progress></div>`+
 w.items.map((x,i)=>`<article>${button('check:'+i,x.done?'✓':'','check '+(x.done?'checked':''))}
 ${button('edit:'+i,esc(x.name)+'<small>'+x.sets+' × '+esc(x.reps)+' · '+esc(x.weight)+'</small>','text')}${button('order:'+i,'⠿','plain')}</article>`).join('')+
 button('edit','＋ Добавить упражнение')+(w.items.length?button('finish',w.done?'✓ Выполнено · Отменить':'Завершить тренировку','primary'):button('repeat','Повторить прошлую тренировку'))
}
function nutrition(){
 const total=Object.fromEntries(keys.map(k=>[k,+meals().reduce((s,m)=>s+m[k],0).toFixed(1)]))
 const recent=recentMeals()
 return '<h1>Питание</h1><h2>'+stats(total)+'</h2>'+meals().map((m,i)=>button('meal:'+i,(m.photo?'<img class="thumb" alt="" src="'+m.photo+'">':'')+esc(m.name)+'<small>'+stats(m)+'</small>')).join('')+button('meal','＋ Добавить приём пищи','primary')+(recent.length?'<h2>Недавние блюда</h2>'+recent.map((m,i)=>button('again:'+i,'＋ '+esc(m.name)+'<small>'+stats(m)+'</small>')).join(''):'')
}
function render(){
 $('nav').innerHTML=['Тренировки','Питание','Настройки'].map((t,i)=>button('page:'+i,`<svg viewBox="0 0 24 24"><path d="${paths[i]}"/></svg>${t}`,page===i?'active':'')).join('')
 $('main').innerHTML=page===2?'<h1>Настройки</h1><p>Записи хранятся только на этом устройстве. Перед очисткой данных сайта или сменой телефона сохраните копию в «Файлы».</p>'+button('export','Сохранить копию','primary')+'<label class="file">Загрузить копию<input type="file" accept=".json,application/json"></label><p>На iPhone откройте сайт в Safari и выберите «Поделиться» → «На экран Домой». Установите приложение до начала ведения дневника.</p>':calendar()+(page?nutrition():planner())
 document.querySelectorAll('.check').forEach((el,i)=>el.setAttribute('aria-label',(workout().items[i].done?'Снять отметку · ':'Выполнено · ')+workout().items[i].name))
}
function modal(title,html,fn,label='Сохранить'){
 save=fn
 form.innerHTML='<div class="row"><h2>'+title+'</h2>'+button('cancel','×','plain')+'</div>'+html+'<p id="error"></p>'+(fn?'<button class="primary">'+label+'</button>':'')
 if(!dialog.open)dialog.showModal()
}
const field=(title,key,value='',attrs='')=>`<label>${title}<input name="${key}" value="${esc(value)}" required maxlength="100" ${attrs}></label>`
async function commit(fn){
 const old=structuredClone(data)
 try{fn();await set('ferrum',data);dialog.close();render()}
 catch{data=old;if(dialog.open){$('#error').textContent='Ошибка записи. Проверьте свободную память.';return}notify('Не удалось сохранить запись. Проверьте память устройства.')}
}
form.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries([...new FormData(form)].map(([k,s])=>[k,s.trim()]))
 if(Object.values(v).includes(''))return $('#error').textContent='Заполните все поля'
 save(v)}
function exercise(i){
 const w=workout(),x=w.items[i]
 const modes=['Свой вес','Без веса','Кг']
 modal(x?'Упражнение':'Новое упражнение',field('Название','name',x?.name)+
 '<div class="row">'+field('Подходы','sets',x?.sets,'type="number" min="1" max="999" inputmode="numeric"')+field('Повторения','reps',x?.reps,'placeholder="8–10"')+'</div><label>Нагрузка<select name="mode">'+modes.map(m=>'<option '+(x&&(x.weight===m||m==='Кг'&&x.weight.endsWith(' кг'))?'selected':'')+'>'+m+'</option>').join('')+'</select></label>'+field('Вес, кг','kg',x?.weight.endsWith(' кг')?x.weight.slice(0,-3):'','inputmode="decimal"')+(x?button('remove:'+i,'Удалить упражнение'):''),v=>{
 if(!/^[1-9]\d{0,3}(?:\s*[-–—]\s*[1-9]\d{0,3})?$/.test(v.reps)||+v.reps.split(/[-–—]/)[0]>+v.reps.split(/[-–—]/)[1])return $('#error').textContent='Укажите число или диапазон, например 8–10'
 const kg=Number(v.kg?.replace(',','.'))
 if(v.mode==='Кг'&&!(kg>0&&kg<10000))return $('#error').textContent='Проверьте вес'
 commit(()=>{w.items[i??w.items.length]={name:v.name,sets:+v.sets,reps:v.reps,weight:v.mode==='Кг'?kg+' кг':v.mode,done:x?.done||false};if(!x)w.done=false})
 })
 const mode=form.elements.mode, kg=form.elements.kg
 mode.onchange=()=>kg.parentElement.hidden=kg.disabled=mode.value!=='Кг';mode.onchange()
}
function meal(i,copy){
 openMeal({i,copy,meals:meals(),modal,field,button,store:record=>commit(()=>{(data.food[day]??=[])[i??meals().length]=record})})
}
function confirmDelete(fn){modal('Удалить запись?','Это действие нельзя отменить.',()=>commit(fn),'Удалить')}
document.onclick=e=>{
 const a=e.target.closest('[data-act]')?.dataset.act
 if(!a)return
 const [action,arg]=a.split(':'),i=arg===undefined?undefined:+arg,w=workout()
 switch(action){
 case 'cancel':return dialog.close()
 case 'page':page=i;window.scrollTo(0,0);break
 case 'prev':day=shift(-7);break
 case 'next':day=shift(7);break
 case 'date':day=arg;break
 case 'today':day=today();break
 case 'create':return modal(w?'Название':'Новая тренировка',field('Название','title',w?.title||'Тренировка'),v=>commit(()=>{if(w)w.title=v.title;else data.days[day]={...v,items:[],done:false}}))
 case 'options':return modal('Тренировка',button('create','Изменить название')+button('move','Перенести на другую дату')+button('delete','Удалить тренировку'))
 case 'move':return modal('Перенос',field('Новая дата','to',shift(1),'type="date" min="1000-01-01" max="9999-12-31"'),({to})=>{
 if(data.days[to])return $('#error').textContent='День занят. Выберите другую дату.'
 commit(()=>{data.days[to]=w;delete data.days[day];day=to})})
 case 'delete':return confirmDelete(()=>delete data.days[day])
 case 'edit':return exercise(i)
 case 'remove':return confirmDelete(()=>{w.items.splice(i,1);if(!w.items.length)w.done=false})
 case 'repeat':{
 const last=Object.keys(data.days).sort().reverse().find(d=>d<day&&data.days[d].items.length)
 if(!last)return notify('До этой даты ещё нет тренировок с упражнениями')
 const prev=data.days[last]
 return modal('Повторить тренировку?',esc(prev.title)+' · '+last.split('-').reverse().join('.'),()=>commit(()=>{data.days[day]={title:w?.title||prev.title,done:false,items:prev.items.map(x=>({...x,done:false}))}}),'Повторить')}
 case 'order':return modal('Порядок упражнений',(i?button('up:'+i,'↑ Выше'):'')+(i<w.items.length-1?button('down:'+i,'↓ Ниже'):'')+button('edit:'+i,'Редактировать'))
 case 'up':case 'down':return commit(()=>w.items.splice(i+(action==='up'?-1:1),0,...w.items.splice(i,1)))
 case 'check':return commit(()=>{const x=w.items[i];x.done=!x.done;if(!x.done)w.done=false})
 case 'finish':return commit(()=>{w.done=!w.done;if(w.done)w.items.forEach(x=>x.done=true)})
 case 'meal':return meal(i)
 case 'again':return meal(undefined,recentMeals()[i])
 case 'erase':return confirmDelete(()=>data.food[day].splice(i,1))
 case 'export':{
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));el.download='Ferrum-'+today()+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),60000);return}
 }
 render()
}
function valid(d){
 const map=(o,test)=>o&&o.constructor===Object&&Object.entries(o).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&test(v))
 const str=v=>typeof v==='string'&&v.length>0&&v.length<=100
 return d.version===1&&map(d.days,w=>str(w.title)&&typeof w.done==='boolean'&&Array.isArray(w.items)&&w.items.every(x=>str(x.name)&&str(x.weight)&&str(x.reps)&&Number.isInteger(x.sets)&&typeof x.done==='boolean'))&&map(d.food,list=>Array.isArray(list)&&list.every(validMeal))
}
document.onchange=async e=>{
 if(!e.target.closest('main')||e.target.type!=='file'||!e.target.files.length)return
 try{
 const d=JSON.parse(await e.target.files[0].text())
 if(!valid(d))throw Error()
 modal('Восстановить копию?','Все текущие записи будут заменены. Тренировок в копии — '+Object.keys(d.days).length,()=>commit(()=>{data=d}),'Заменить данные')
 }catch{notify('Не удалось прочитать копию Ferrum')}
 e.target.value=''
}
get('ferrum').then(d=>{data=d??{version:1,days:{},food:{}};render()}).catch(()=>notify('Не удалось открыть локальную базу'))
function recentMeals(){
 return [...new Set(Object.keys(data.food).sort().reverse().flatMap(d=>data.food[d].slice().reverse().map(m=>JSON.stringify(m))))].slice(0,5).map(s=>JSON.parse(s))
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
 const base = import.meta.env.BASE_URL
 navigator.serviceWorker.register(base + 'sw.js', {scope:base})
   .catch(() => notify('Офлайн-режим пока недоступен'))
}
