import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {analyze} from './public/data.js'
import {profile,weighted,compare} from './public/diagnostics.js'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const dir=process.argv[2]
if(!dir)throw Error('Indica la carpeta de los CSV originales.')
const records=[]
let batch=[]
for(const name of readdirSync(dir).filter(n=>/^teleop-(red|blue)-\d+\.csv$/.test(n))){
  const d=analyze(readFileSync(join(dir,name),'utf8'))
  const p=profile(d)
  assert.equal(d.skipped,0)
  const v=weighted(d,d.v,0,d.rows.length-1)
  records.push({name,hz:p.rate,p95:d.p95,volts:v.mean,coverage:p.coverage,pose:p.valid,events:p.events.length,
    faults:p.events.filter(e=>e.kind==='fault').length,rows:d.rows.length})
  batch.push(d)
  if(batch.length===5&&process.argv.includes("--verify-velocity")){
    for(const mode of ['common','full','percent','manual']){
      const c=compare(batch,mode,true,batch.map(()=>[0,5]))
      assert(c.duration>0&&c.channels.length>0)
    }
    batch=[]
  }
}
assert(records.length>=2,'Se necesitan dos sesiones o más.')
if(process.argv.includes('--verify-velocity')){
assert.equal(records.length,30)
console.log(records.reduce((sum,r)=>sum+r.rows,0),records.map(r=>r.events),records.reduce((n,r)=>n+r.faults,0))
assert.equal(records.reduce((n,r)=>n+r.faults,0),12)
assert.equal(records.filter(r=>r.pose).length,25)
}
const reference={}
for(const key of ['hz','volts','p95']){
  const values=records.map(r=>r[key]).filter(Number.isFinite).sort((a,b)=>a-b)
  if(values.length<2)continue
  const mid=Math.floor(values.length/2)
  reference[key]=[values[0],values.length%2?values[mid]:(values[mid-1]+values[mid])/2,values.at(-1)]
}
writeFileSync('public/history.js','export const historyData='+JSON.stringify(reference,null,2)+'\n')
console.log('historyRuns',records.length)
