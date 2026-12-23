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
