import test from 'node:test'
import assert from 'node:assert/strict'
import {weekSummary,lifts} from './progress.js'
test('Среднее за дни с едой и максимум за тренировку',()=>{
 const data={days:{'2026-01-01':{done:true,items:[50,70,80].map(kg=>({name:'Жим',sets:3,weight:kg+' кг',done:kg!==80}))}},food:{a:[{k:300},{k:500}],b:[{k:1200}],c:[]}}
 assert.equal(weekSummary(data,['a','b','c']).average,1000)
 assert.equal(weekSummary(data,['c']).average,'—')
 assert.equal(weekSummary(data,['2026-01-01']).sets,6)
 assert.equal(lifts(data,'2026-01-01')[0].points['2026-01-01'],70)
})
import {periodDates,priorExercises,validDimensions} from './progress.js'
test('Календарные периоды на границе года',()=>{
 const quarter=periodDates('2026-01-03',3)
 assert.equal(quarter[0],'2025-11-01')
 assert.equal(quarter.at(-1),'2026-01-31')
 assert.equal(periodDates('2024-02-11',1).length,29)
 assert.equal(periodDates('2024-06-15',12).length,366)
 assert.equal(periodDates('2025-02-11',12).length,365)
 const days={'2024-01-01':{items:[{name:'Тяга',done:true,weight:'50 кг'}]}}
 assert.equal(lifts({days},'2024-02-29','2024-02-01').length,0)
})
test('История содержит только последний день выполнения до выбранной даты',()=>{
 const w=(weight,done=true)=>({items:[{name:'Жим  лёжа',weight,done}]})
 const days={a:w(40),b:w(45),c:w(60,false),d:w(80),e:w(90)}
 assert.equal(priorExercises(days,'d').get('жим лежа').items[0].weight,45)
 assert.ok(validDimensions({waist:80.2}))
 for(const value of [{},{waist:0},{arm:'42'},{test:2},{hips:40.45}])assert.ok(!validDimensions(value))
})
