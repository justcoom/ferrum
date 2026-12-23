import {goalCard,goalEditor,validGoals} from './goals.js'
import {version,installUpdates,checkUpdate,deferUpdate} from './updates.js'
import {progress,selectLift,dimensions,selectDimension,validDimensions,priorExercises,normalize} from './progress.js'
import {pulse,rest} from './rest.js'
import {openMeal,keys,stats,validMeal} from './food.js'
import '@fontsource/oswald/cyrillic-600.css'
import '@fontsource/oswald/latin-600.css'
import './style.css'
import {get,set} from 'idb-keyval'
const $=s=>document.querySelector(s), dialog=$('dialog'),form=$('form')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const date=d=>d.toLocaleDateString('sv-SE')
const today=()=>date(new Date())
let day=today(),page=0,months=0,data,save
const shift=n=>{const d=new Date(day+'T12:00'); d.setDate(d.getDate()+n);return date(d)}
const workout=()=>data.days[day]
const meals=()=>data.food[day]||[]
const button=(a,t,c='')=>`<button type="button" class="${c}" data-act="${a}">${t}</button>`
const paths=['M2 9v6M5 5v14M8 8v8M8 12h8M16 8v8M19 5v14M22 9v6','M4 3v6q3 5 6 0V3M7 3v18M18 21V3q-5 3-4 11h4','M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z']
let timer
function notify(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',3200)}
function weekDates(){
 const first=-(new Date(day+'T12:00').getDay()+6)%7
 return Array.from({length:7},(_,i)=>shift(first+i))
}
function calendar(){
 const dates=weekDates()
 const fmt=(s,month=true)=>new Date(s+'T12:00').toLocaleDateString('ru',{day:'numeric',...(month?{month:'long'}:{})})
 return `<div class="week">${button('prev','‹')}<span>${fmt(dates[0],dates[0].slice(0,7)!==dates[6].slice(0,7))}–${fmt(dates[6])}</span>${button('next','›')}</div>
 <div class="dates">${dates.map((d,i)=>button('date:'+d,`<small>${['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][i]}</small>${+d.slice(-2)}<b>${page===3?(data.body?.[d]||data.measurements?.[d]?'•':''):page?(data.food[d]?.length?'•':''):(data.days[d]?.done?'✓':data.days[d]?'•':'')}</b>`,(d===day?'selected ':'')+(d===today()?'today':''))).join('')}</div>${day!==today()?button('today','К сегодня','link'):''}`
}
function planner(){
 const w=workout()
 if(!w)return '<section class="empty"><h1>Тренировок нет</h1>'+button('create','＋ Создать тренировку','primary')+(Object.keys(data.days).some(d=>d<day&&data.days[d].items.length)?button('repeat','Повторить прошлую тренировку'):'')+'</section>'
 const n=w.items.filter(x=>x.done).length
 return `<div class="row"><h1>${esc(w.title)}</h1>${button('options','•••','plain')}</div>
 <div class="row count">${n} из ${w.items.length}<progress max="${w.items.length||1}" value="${n}"></progress>${button('timer','◷ Отдых','clock')}</div>`+
 w.items.map((x,i)=>`<article>${button('check:'+i,x.done?'✓':'','check '+(x.done?'checked':''))}
 ${button('edit:'+i,esc(x.name)+'<small>'+x.sets+' × '+esc(x.reps)+' · '+esc(x.weight)+'</small>','text')}${button('order:'+i,'⠿','plain')}</article>`).join('')+
 button('edit','＋ Добавить упражнение')+(w.items.length?button('finish',w.done?'✓ Выполнено · Отменить':'Завершить тренировку','primary'):button('repeat','Повторить прошлую тренировку'))
}
function nutrition(){
 const total=Object.fromEntries(keys.map(k=>[k,+meals().reduce((s,m)=>s+m[k],0).toFixed(1)]))
 const recent=recentMeals()
 return '<h1>Питание</h1>'+(data.goals?'':'<h2>'+stats(total)+'</h2>')+goalCard(total,data.goals,button)+button('meal','＋ Добавить приём пищи','primary')+meals().map((m,i)=>button('meal:'+i,(m.photo?'<img class="thumb" alt="" src="'+m.photo+'">':'')+esc(m.name)+'<small>'+stats(m)+'</small>')).join('')+(recent.length?'<h2>Недавние блюда</h2>'+recent.map((m,i)=>button('again:'+i,'＋ '+esc(m.name)+'<small>'+stats(m)+'</small>')).join(''):'')
}
function settings(){
 return '<h1>Настройки</h1><div class="ledger"><h2>Ferrum · '+version+'</h2>'+button('update','Проверить обновления')+'<small id="updateStatus" role="status"></small></div><div class="ledger"><h2>Резервная копия</h2><p>Записи хранятся на этом устройстве. Сохрани копию в «Файлы» до смены телефона или очистки данных сайта.</p>'+button('export','Сохранить копию','primary')+'<label class="file">Загрузить копию<input type="file" accept=".json,application/json"></label><small>В копию входят тренировки, вес, замеры, цели и питание с фотографиями. Код Ferrum хранится отдельно.</small></div><div class="ledger"><h2>На экране «Домой»</h2><p>В Safari нажми «Поделиться» → «На экран Домой». Для переноса записей из браузера сохрани и загрузи копию.</p></div>'
}
function render(){
 document.body.dataset.page=page
 $('header').innerHTML=page===2||page===3?'<div><span>Ferrum</span><small>'+(page===2?'Разведкорпус':'Журнал наблюдений')+'</small></div>':''
 const order=[0,1,3,2]

 $('nav').innerHTML=order.map(i=>button('page:'+i,`<svg viewBox="0 0 24 24"><path d="${paths[i]||'M3 3v18h18M6 16l5-6 4 3 6-9'}"/></svg>${['Тренировки','Питание','Настройки','Прогресс'][i]}`,page===i?'active':'')).join('')
 $('main').innerHTML=page===2?settings():calendar()+(page===3?progress(data,weekDates(),day,button,esc,months):page?nutrition():planner())
 if($('#jump'))$('#jump').onchange=e=>{
  if(e.target.value&&e.target.validity.valid){day=e.target.value;render()}
 }
 if($('#lift'))$('#lift').onchange=e=>{selectLift(e.target.value);render();$('#lift').focus({preventScroll:true})}
 if($('.active'))$('.active').setAttribute('aria-current','page')
 for(const [a,title] of [['prev','Предыдущая неделя'],['next','Следующая неделя'],['options','Настройки тренировки']])document.querySelector('[data-act="'+a+'"]')?.setAttribute('aria-label',title)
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
 if([...form.elements].some(el=>el.required&&!el.disabled&&!el.value.trim()))return $('#error').textContent='Заполните все поля'
 save(v)}
function exercise(i){
 const w=workout(),x=w.items[i]
 const modes=['Свой вес','Без веса','Кг']
 modal(x?'Упражнение':'Новое упражнение',field('Название','name',x?.name,'autocomplete="off"')+'<div id="past" aria-live="polite"></div>'+
 '<div class="row">'+field('Подходы','sets',x?.sets,'type="number" min="1" max="999" inputmode="numeric"')+field('Повторения','reps',x?.reps,'placeholder="8–10"')+'</div><label>Нагрузка<select name="mode">'+modes.map(m=>'<option '+(x&&(x.weight===m||m==='Кг'&&x.weight.endsWith(' кг'))?'selected':'')+'>'+m+'</option>').join('')+'</select></label>'+field('Вес, кг','kg',x?.weight.endsWith(' кг')?x.weight.slice(0,-3):'','inputmode="decimal"')+(x?button('remove:'+i,'Удалить упражнение'):''),v=>{
 if(!/^[1-9]\d{0,3}(?:\s*[-–—]\s*[1-9]\d{0,3})?$/.test(v.reps)||+v.reps.split(/[-–—]/)[0]>+v.reps.split(/[-–—]/)[1])return $('#error').textContent='Укажите число или диапазон, например 8–10'
 const kg=Number(v.kg?.replace(',','.'))
 if(v.mode==='Кг'&&!(kg>0&&kg<10000))return $('#error').textContent='Проверьте вес'
 commit(()=>{w.items[i??w.items.length]={name:v.name,sets:+v.sets,reps:v.reps,weight:v.mode==='Кг'?kg+' кг':v.mode,done:x?.done||false};if(!x)w.done=false})
 })
 const history=priorExercises(data.days,day)
 const input=form.elements.name,past=$('#past')
 function showPast(){
  const key=normalize(input.value),prev=history.get(key)
  past.replaceChildren()
  if(!key)return
  if(prev){
   past.innerHTML='<small>В прошлый раз · '+prev.date.split('-').reverse().join('.')+'</small>'+
    prev.items.map(item=>'<div class="row"><b>'+esc(item.weight)+'</b><span>'+item.sets+' × '+esc(item.reps)+'</span></div>').join('')
   return
  }
  for(const [k,record] of [...history].filter(([k])=>k.includes(key)).slice(0,3)){
   const choice=document.createElement('button')
   choice.type='button'
   choice.textContent=record.name
   choice.onclick=()=>{input.value=history.get(k).name;showPast()}
   past.append(choice)
  }
 }
 input.oninput=showPast
 showPast()
 const mode=form.elements.mode, kg=form.elements.kg
 mode.onchange=()=>kg.parentElement.hidden=kg.disabled=mode.value!=='Кг';mode.onchange()
}
function measure(){
 const record=data.measurements?.[day]||{}
 const inputs=Object.entries(dimensions).map(([k,label])=>
  '<label>'+label+', см<input name="'+k+'" inputmode="decimal" maxlength="5" placeholder="—" value="'+(record[k]??'')+'"></label>').join('')
 modal('Замеры · '+day.split('-').reverse().join('.'),'<div class="grid">'+inputs+'</div><small>Заполни нужные поля. Чтобы убрать отдельный замер, очисти поле.</small>'+
  (data.measurements?.[day]?button('removeMeasure','Удалить замеры за день'):''),values=>{
  const filled=Object.entries(values).filter(([,v])=>v)
  const next=Object.fromEntries(filled.map(([k,v])=>[k,Number(v.replace(',','.'))]))
  if(!validDimensions(next)||filled.some(([,v])=>!/^\d+([.,]\d)?$/.test(v)))return $('#error').textContent='Укажи хотя бы один замер от 0,1 до 999,9 см.'
  selectDimension(filled.find(([k])=>record[k]!==next[k])?.[0]||filled[0][0])
  commit(()=>{data.measurements??={};data.measurements[day]=next})
 })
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
 case 'goals':return goalEditor({data,modal,field,button,commit})
 case 'clearGoals':return modal('Убрать цель?','Записи о еде сохранятся.',()=>commit(()=>delete data.goals),'Убрать')
 case 'update':return checkUpdate(true)
 case 'later':return deferUpdate()
 case 'reload':if(!dialog.open)location.reload();return
 case 'timer':return modal('Отдых между подходами','<div class="presets">'+[30,60,90,120,180].map(t=>button('start:'+t,t+' с')).join('')+'</div>'+field('Или укажи время в секундах','seconds','90','type="number" inputmode="numeric" min="1" max="3600"')+'<small>При блокировке экрана сигнал может задержаться до возвращения в приложение.</small>',({seconds})=>{dialog.close();rest('start',+seconds)},'Начать отсчёт')
 case 'start':dialog.close();return rest(action,i)
 case 'more':case 'pause':case 'stop':return rest(action)
 case 'period':months=i;break
 case 'dimension':selectDimension(arg);break
 case 'measure':return measure()
 case 'removeMeasure':return confirmDelete(()=>delete data.measurements[day])
 case 'body':return modal('Вес тела · '+day.split('-').reverse().join('.'),field('Вес, кг','weight',data.body?.[day],'inputmode="decimal"')+(data.body?.[day]?button('removeBody','Удалить замер'):''),({weight})=>{
 const kg=Number(weight.replace(',','.'))
 if(!(kg>=0.01&&kg<=999.99))return $('#error').textContent='Проверь вес в килограммах'
 commit(()=>{data.body??={};data.body[day]=+kg.toFixed(2)})})
 case 'removeBody':return confirmDelete(()=>delete data.body[day])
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
 case 'check':if(!w.items[i].done)pulse();return commit(()=>{const x=w.items[i];x.done=!x.done;if(!x.done)w.done=false})
 case 'finish':return commit(()=>{w.done=!w.done;if(w.done)w.items.forEach(x=>x.done=true)})
 case 'meal':return meal(i)
 case 'again':return meal(undefined,recentMeals()[i])
 case 'erase':return confirmDelete(()=>data.food[day].splice(i,1))
 case 'export':{
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));el.download='Ferrum-'+today()+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),60000);return}
 }
 render()
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const target=action==='page'?$('main'):action==='period'?$('.report'):action==='dimension'?$('.tape .trend'):null
  target?.animate([{opacity:.55,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'})
 }
 if(['prev','next'].includes(action)&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  $('.dates').animate([{transform:'translateX('+(action==='next'?1:-1)*30+'px)',opacity:.3},{transform:'translateX(0)',opacity:1}],{duration:240,easing:'ease-out'})
 }
}
function valid(d){
 const map=(o,test)=>o&&o.constructor===Object&&Object.entries(o).every(([k,v])=>/^\d{4}-\d\d-\d\d$/.test(k)&&test(v))
 const str=v=>typeof v==='string'&&v.length>0&&v.length<=100
 return d.version===1&&(d.measurements===undefined||map(d.measurements,validDimensions))&&(d.goals===undefined||validGoals(d.goals))&&(d.body===undefined||map(d.body,x=>Number.isFinite(x)&&x>0&&x<1000))&&map(d.days,w=>str(w.title)&&typeof w.done==='boolean'&&Array.isArray(w.items)&&w.items.every(x=>str(x.name)&&str(x.weight)&&str(x.reps)&&Number.isInteger(x.sets)&&typeof x.done==='boolean'))&&map(d.food,list=>Array.isArray(list)&&list.every(validMeal))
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

installUpdates()
