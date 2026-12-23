const round=n=>+n.toFixed(1)
const short=d=>d.slice(8)+'.'+d.slice(5,7)
export function weekSummary(data,dates){
 const meals=dates.map(d=>data.food[d]||[]).filter(list=>list.length)
 const calories=meals.flat().reduce((s,m)=>s+m.k,0)
 const workouts=dates.map(d=>data.days[d]).filter(Boolean)
 return {
  finished:workouts.filter(w=>w.done).length, planned:workouts.length,
  sets:workouts.flatMap(w=>w.items).filter(x=>x.done).reduce((s,x)=>s+x.sets,0),
  days:meals.length,average:meals.length?Math.round(calories/meals.length):'—'
 }
}
export function lifts(data,end){
 const series=new Map()
 for(const d of Object.keys(data.days).sort()){
  if(d>end)break
  for(const x of data.days[d].items){
   if(!x.done||!/^\d+(?:\.\d+)? кг$/.test(x.weight))continue
   const name=x.name.trim().replace(/\s+/g,' '),key=name.toLowerCase()
   if(!series.has(key))series.set(key,{name,points:{}})
   const {points}=series.get(key)
   points[d]=Math.max(points[d]||0,parseFloat(x.weight))
  }
 }
 return [...series.values()]
}
function chart(points,empty){
 const entries=Object.entries(points).sort(([a],[b])=>a.localeCompare(b)).slice(-12)
 if(!entries.length)return '<p>'+empty+'</p>'
 const values=entries.map(x=>x[1]),min=Math.min(...values),max=Math.max(...values)
 const delta=round(values.at(-1)-values[0])
 const coords=values.map((v,i)=>[values.length===1?150:14+i*272/(values.length-1),min===max?45:77-(v-min)*62/(max-min)])
 return `<div class="row"><strong>${values.at(-1)} кг</strong><small>${values.length>1?(delta>0?'+':'')+delta+' кг за период':short(entries[0][0])}</small></div>
 <svg class="trend" aria-hidden="true" viewBox="0 0 300 92">
 <path d="M0 15H300 M0 46H300 M0 77H300" stroke="#674940" stroke-dasharray="3 5"/>
 <polyline points="${coords.join(' ')}" stroke="#e35b65" stroke-width="3"/>
 ${coords.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="#ffdfae" stroke="#71232c"/>`).join('')}</svg>
 ${entries.length>1?'<div class="row"><small>'+short(entries[0][0])+'</small><small>'+min+' – '+max+' кг</small><small>'+short(entries.at(-1)[0])+'</small></div>':''}
 <details><summary>Замеры · ${entries.length}</summary>${entries.map(([d,v])=>'<div class="row">'+d.split('-').reverse().join('.')+'<b>'+v+' кг</b></div>').join('')}</details>`
}
let selected=''
export function progress(data,dates,day,button,esc){
 const end=dates.at(-1),s=weekSummary(data,dates)
 const weight=Object.fromEntries(Object.entries(data.body||{}).filter(([d])=>d<=end))
 const list=lifts(data,end)
 const index=Math.max(0,list.findIndex(x=>x.name===selected))
 return `<h1>Прогресс</h1>
 <div class="ledger"><small>За выбранную неделю</small>
 <div class="metrics"><div>${s.finished} / ${s.planned}<small>Тренировки</small></div><div>${s.sets}<small>Подходы</small></div><div>${s.average}<small>Ккал в день</small></div></div>
 <small>Среднее по дням с записями питания · ${s.days} из 7</small></div>
 <div class="ledger"><h2>Рабочий вес</h2>
 ${list.length?`<select id="lift" aria-label="Упражнение">${list.map((x,i)=>'<option '+(index===i?'selected':'')+'>'+esc(x.name)+'</option>').join('')}</select>
 ${chart(list[index].points)}<small>Максимум за день по выполненным упражнениям.</small>`:'<p>Отметьте выполненное упражнение с весом в кг, чтобы увидеть первый результат.</p>'}</div>
 <div class="ledger"><h2>Вес тела</h2>
 ${chart(weight,'Запишите вес в выбранный день, чтобы начать отслеживать изменения.')}
 ${button('body',(weight[day]?'Изменить':'Записать')+' вес · '+short(day),'primary')}</div>
 <small>На графиках — до 12 последних замеров по конец выбранной недели. Каждая точка обозначает один день с записью.</small>`
}
export function selectLift(name){selected=name}
