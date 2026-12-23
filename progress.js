const round=n=>+n.toFixed(2)
const short=d=>d.slice(8)+'.'+d.slice(5,7)
export const dimensions={waist:'Талия',chest:'Грудь',arm:'Бицепс',hips:'Бёдра'}
export function validDimensions(obj){
 return obj?.constructor===Object&&Object.keys(obj).length>0&&Object.entries(obj).every(([k,n])=>
  Object.hasOwn(dimensions,k)&&Number.isFinite(n)&&n>=0.1&&n<=999.9&&+n.toFixed(1)===n)
}
export function periodDates(day,months,week){
 if(!months)return week
 const [year,month]=day.split('-').map(Number)
 const last=months===12?12:month
 const start=Date.UTC(year,last-months,1)
 const end=Date.UTC(year,last,1)
 return Array.from({length:(end-start)/86400000},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10))
}
export const normalize=name=>name.trim().replace(/\s+/g,' ').toLowerCase().replaceAll('ё','е')
export function priorExercises(days,day){
 const history=new Map()
 for(const d of Object.keys(days).filter(d=>d<day).sort().reverse()){
  for(const item of days[d].items){
   if(!item.done)continue
   const key=normalize(item.name)
   if(!history.has(key))history.set(key,{date:d,name:item.name,items:[]})
   const rec=history.get(key)
   if(rec.date===d)rec.items.push(item)
  }
 }
 return history
}
export function weekSummary(data,dates){
 const meals=dates.map(d=>data.food[d]||[]).filter(list=>list.length)
 const calories=meals.flat().reduce((s,m)=>s+m.k,0)
 const workouts=dates.map(d=>data.days[d]).filter(Boolean)
 return {
  finished:workouts.filter(w=>w.done).length, planned:workouts.length,
  sets:workouts.flatMap(w=>w.items).filter(x=>x.done).reduce((s,x)=>s+x.sets,0),
  macros:['p','f','c'].map(k=>meals.length?round(meals.flat().reduce((s,m)=>s+(m[k]||0),0)/meals.length):'—'),
  days:meals.length,average:meals.length?Math.round(calories/meals.length):'—'
 }
}
export function lifts(data,end,start=''){
 const series=new Map()
 for(const d of Object.keys(data.days).sort()){
  if(d>end)break
  if(d<start)continue
  for(const x of data.days[d].items){
   if(!x.done||!/^\d+(?:\.\d+)? кг$/.test(x.weight))continue
   const name=x.name.trim().replace(/\s+/g,' '),key=normalize(name)
   if(!series.has(key))series.set(key,{name,points:{}})
   const {points}=series.get(key)
   points[d]=Math.max(points[d]||0,parseFloat(x.weight))
  }
 }
 return [...series.values()]
}
function chart(points,empty,unit='кг'){
 const entries=Object.entries(points).sort(([a],[b])=>a.localeCompare(b))
 if(!entries.length)return '<p>'+empty+'</p>'
 const values=entries.map(x=>x[1]),min=Math.min(...values),max=Math.max(...values)
 const delta=round(values.at(-1)-values[0])
 const times=entries.map(([d])=>Date.parse(d))
 const coords=values.map((v,i)=>[values.length===1?150:14+(times[i]-times[0])*272/(times.at(-1)-times[0]),min===max?45:77-(v-min)*62/(max-min)])
 return `<div class="row"><strong>${values.at(-1)} ${unit}</strong><small>${values.length>1?(delta>0?'+':'')+delta+' '+unit+' за период':short(entries[0][0])}</small></div>
 <svg class="trend" aria-hidden="true" viewBox="0 0 300 92">
 <path d="M0 15H300 M0 46H300 M0 77H300" stroke="#674940" stroke-dasharray="3 5"/>
 <polyline points="${coords.join(' ')}" stroke="#e35b65" stroke-width="3"/>
 ${coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="${values.length>40?1.6:4}" fill="#ffdfae" stroke="#71232c"/>`).join('')}</svg>
 ${entries.length>1?'<div class="row"><small>'+short(entries[0][0])+'</small><small>'+min+' – '+max+' '+unit+'</small><small>'+short(entries.at(-1)[0])+'</small></div>':''}
 <details><summary>Замеры · ${entries.length}</summary>${entries.slice().reverse().map(([d,v])=>'<div class="row">'+d.split('-').reverse().join('.')+'<b>'+v+' '+unit+'</b></div>').join('')}</details>`
}
let selected='',dimension='waist'
export function selectLift(name){selected=name}
export function selectDimension(key){dimension=key}
export function progress(data,week,day,button,esc,months){
 const dates=periodDates(day,months,week)
 const start=dates[0],end=dates.at(-1),s=weekSummary(data,dates)
 const subset=get=>Object.fromEntries(dates.map(d=>[d,get(d)]).filter(([,n])=>n!=null))
 const weight=subset(d=>data.body?.[d])
 const measures=subset(d=>data.measurements?.[d]?.[dimension])
 const list=lifts(data,end,start)
 const index=Math.max(0,list.findIndex(x=>x.name===selected))
 const full=d=>d.split('-').reverse().join('.')
 return `<div class="row"><h1>Прогресс</h1><label class="jump"><input type="date" aria-label="Дата прогресса" id="jump" min="1000-01-01" max="9999-12-31" value="${day}"></label></div>
 <div class="periods" role="group" aria-label="Период">${[0,1,3,12].map((n,i)=>'<button data-act="period:'+n+'" aria-pressed="'+(months===n)+'">'+['Неделя','Месяц','3 мес.','Год'][i]+'</button>').join('')}</div>
 <div class="ledger report"><small>${full(start)} — ${full(end)}</small>
 <div class="metrics"><div>${s.finished} / ${s.planned}<small>Тренировки</small></div><div>${s.sets}<small>Подходы</small></div><div>${s.average}<small>Ккал в день</small></div></div>
 ${s.days?'<div class="row macros">'+s.macros.map((n,i)=>'<span>'+['Б','Ж','У'][i]+' '+n+' г</span>').join('')+'</div>':''}
 <small>Среднее по дням с записями питания · ${s.days} из ${dates.length}</small></div>
 <div class="ledger tape"><h2>Замеры тела</h2>
 <div class="dimensions">${Object.entries(dimensions).map(([k,label])=>{
  const last=dates.slice().reverse().find(d=>data.measurements?.[d]?.[k])
  return `<button data-act="dimension:${k}" aria-pressed="${dimension===k}"><small>${label}</small>${last?data.measurements[last][k]+' см':'—'}</button>`
 }).join('')}</div>
 ${chart(measures,'Нет замеров за этот период. Можно заполнить только нужные поля.','см')}
 ${button('measure',(data.measurements?.[day]?'Изменить замеры':'Добавить замеры')+' · '+short(day),'primary')}</div>
 <div class="ledger"><h2>Рабочий вес</h2>
 ${list.length?`<select id="lift" aria-label="Упражнение">${list.map((x,i)=>'<option '+(index===i?'selected':'')+'>'+esc(x.name)+'</option>').join('')}</select>
 ${chart(list[index].points)}<small>Максимум за день по выполненным упражнениям.</small>`:'<p>За этот период нет выполненных упражнений с весом в кг.</p>'}</div>
 <div class="ledger"><h2>Вес тела</h2>
 ${chart(weight,'Запишите вес в выбранный день, чтобы начать отслеживать изменения.')}
 ${button('body',(weight[day]?'Изменить':'Записать')+' вес · '+short(day),'primary')}</div>`
}
