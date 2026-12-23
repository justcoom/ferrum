const fields=[['k','Калории','ккал'],['p','Белки','г'],['f','Жиры','г'],['c','Углеводы','г']]
const format=n=>String(+n.toFixed(1)).replace('.',',')
export function validGoals(value){
 return value&&typeof value==='object'&&!Array.isArray(value)&&fields.every(([k])=>Number.isFinite(value[k])&&value[k]>0&&value[k]<=99999&&+value[k].toFixed(1)===value[k])
}
export function goalEditor({data,modal,field,button,commit}){
 modal('Дневная цель','<p>Укажи свою норму на каждый день. При изменении цели записи о еде сохранятся.</p><div class="grid">'+
 fields.map(([k,label,unit])=>field(label+', '+unit,k,data.goals?.[k],'inputmode="decimal"')).join('')+'</div>'+
 (data.goals?button('clearGoals','Убрать цель'):''),
 v=>{
  const goals=Object.fromEntries(fields.map(([k])=>[k,Number(v[k].replace(',','.'))]))
  if(!validGoals(goals)||fields.some(([k])=>!/^\d+([.,]\d)?$/.test(v[k]))){
   document.querySelector('#error').textContent='Введи числа от 0,1 до 99999 с точностью до десятых.'
   return
  }
  commit(()=>{data.goals=goals})
 },'Сохранить цель')
}
export function goalCard(total,goals,button){
 if(!goals)return button('goals','＋ Задать дневную цель КБЖУ','set-goal')
 return '<div class="goal-card"><div class="row"><strong>Цель на день</strong>'+button('goals','Изменить','adjust')+'</div>'+
 fields.map(([k,label,unit])=>{
  const consumed=total[k],max=goals[k],left=+((max-consumed).toFixed(1))
  const state=left<0?'over':left===0?'met':''
  const note=left<0?'Сверх цели '+format(-left)+' '+unit:left===0?'Цель достигнута':'Осталось '+format(left)+' '+unit
  return `<div class="meter ${state}" data-goal="${k}"><div class="row"><b>${label}</b><span>${format(consumed)} / ${format(max)} ${unit}</span></div><progress aria-label="${label}" max="${max}" value="${Math.min(consumed,max)}"></progress><small>${note}</small></div>`
 }).join('')+'</div>'
}
