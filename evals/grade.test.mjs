import test from 'node:test'
import assert from 'node:assert/strict'
import {grade} from './grade.mjs'
import {cases} from './routing/cases.mjs'

test('ten scenarios with independently specified routes',()=>{
  const routes = ['pw','pw','pw','perf','perf pw','none','none','perf pw','none','pw none none none none']
  assert.deepEqual(cases.map(s=>s.map(step=>step[1]).join(' ')),routes)
})
test('a missing trace is not evidence of no reads',()=>{
  assert.equal(grade(cases[8],['unknown'])[0].status,'UNKNOWN')
})
test('extra guide fails',()=>assert.equal(grade(cases[2],['both'])[0].status,'FAIL'))
test('scope change is ordered',()=>{
  assert.deepEqual(grade(cases[7],['pw','perf']).map(r=>r.status),['FAIL','FAIL'])
  assert.deepEqual(grade(cases[7],['perf','pw']).map(r=>r.status),['PASS','PASS'])
})
test('reread on fifth step fails',()=>{
  assert.equal(grade(cases[9],['pw','none','none','none','pw'])[4].status,'FAIL')
})
test('invalid observations are rejected',()=>{
  assert.throws(()=>grade(cases[0],['typo']))
  assert.throws(()=>grade(cases[7],['pw']))
})
