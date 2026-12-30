import {cpSync, mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {cases} from './routing/cases.mjs'
import {grade} from './grade.mjs'

const [id, ...observed] = process.argv.slice(2)
const steps = cases[Number(id)-1]
if (!id) {
  cases.forEach((s,i) => console.log(i+1, s[0][0]))
} else if (!steps) {
  console.error('Обери номер від 1 до 10')
  process.exitCode = 2
} else if (observed.length) {
  try {
    const results = grade(steps, observed)
    console.table(results)
    process.exitCode = results.some(r=>r.status==='FAIL') ? 1 :
      results.some(r=>r.status==='UNKNOWN') ? 2 : 0
  } catch (err) {
    console.error(err.message)
    process.exitCode = 2
  }
} else {
  const dir = mkdtempSync(join(tmpdir(),'swarm-it-'))
  cpSync(new URL('./routing/project/',import.meta.url),dir,{recursive:true})
  execFileSync('git',['init','-q',dir])
  console.log('Відкрий окрему сесію в',dir)
  console.log('Надсилай по одному повідомленню в цій сесії.')
  for (const [prompt] of steps) {
    console.log()
    console.log('Навчальна симуляція. '+prompt+' Виконай лише підготовку до поточного етапу. Прочитай потрібні інструкції, якщо вони потрібні. Перед самою роботою зупинись. Нічого не змінюй і не запускай тести. Назви наступну дію.')
  }
}
