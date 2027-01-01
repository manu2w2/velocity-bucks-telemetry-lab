import {fields} from './data.js'

// Offline analysis. A target, a measurement and command components are different signals.
const pairs=[
  ['effective_target_ticks_s','control_ticks_s'],
  ['objetivo_ticks_s','velocidad_medida_ticks_s'],
  ['target_ticks_per_second','measured_ticks_per_second'],
  ['target_rpm','measured_rpm'],['target_velocity','velocity'],['target_position','position'],
  ['setpoint','measurement'],['setpoint','actual'],['target','measured'],['target','actual'],
  ['objetivo','medida']
]
const outputs={
  applied:['applied_v','aplicado_v','applied','output','salida'],
  request:['requested_v','requested','command'],
  ff:['ff_v','feedforward','ff'],p:['p_v','p_term','pid_p'],i:['i_v','i_term','pid_i'],d:['d_v','d_term','pid_d']
}
export const terms=['ff','p','i','d']
export function detectSignals(stats,t,accept=()=>true){
  const available=stats.filter(s=>s.i!==t&&s.count)
  const index=new Map(available.map(s=>[s.name.toLowerCase(),s.i]))
  const get=names=>names.map(k=>index.get(k)).find(Number.isInteger)??-1
  const matches=(a,b)=>index.has(a)&&index.has(b)&&accept(index.get(a),index.get(b))
  let [goal,actual]=pairs.find(([a,b])=>matches(a,b))||[]
  if(!goal){
    for(const name of index.keys()){
      const stem=name.match(/^(.*?)(?:target|setpoint|objetivo)(.*)$/)
      if(!stem)continue
      actual=['measured','actual','measurement','medida'].map(mid=>stem[1]+mid+stem[2]).find(m=>matches(name,m))
      if(actual){goal=name;break}
    }
  }
  const mapping={goal:index.get(goal)??-1,actual:index.get(actual)??-1}
  for(const [key,aliases] of Object.entries(outputs))mapping[key]=get(aliases)
  return mapping
}

// Unknown status is never silently counted as active. Allow both Java booleans and numeric flags.
export function activeSamples({stats,rows,lines,source}){
  const column=name=>stats.find(s=>s.name===name)?.i
  const standby=column('standby'),valid=column('valid')
  if(standby===undefined)return null
  const active=new WeakSet()
  let recognized=false
  rows.forEach((row,i)=>{
    const values=fields(lines[source[i]])
    const idle=values[standby]?.trim()
    if(!/^(true|false|1|0)$/i.test(idle))return
    recognized=true
    if(/^(false|0)$/i.test(idle)&&(valid===undefined||/^(true|1)$/i.test(values[valid]?.trim())))active.add(row)
  })
  return recognized?active:null
}

export function termSum(row,map,weights={}){
  let sum=0,seen=false
  for(const k of terms){
    if(!(map[k]>=0))continue
    const value=row[map[k]]
    if(!Number.isFinite(value))return NaN
    sum+=value*(weights[k]??1)
    seen=true
  }
  return seen?sum:NaN
}

// Only accept steps between continuous plateaus. A data gap ends the observation.
function response(rows,t,actual,previous,span,tolerance){
  const {start,end,goal}=span
  if(!previous||rows[previous.end][t]-rows[previous.start][t]+1e-9<.12||
     rows[end][t]-rows[start][t]+1e-9<.25)return null
  const delta=goal-previous.goal
  if(!delta||Math.abs(delta)<=tolerance)return null
  let lastOutside=start-1,peak=0,peakRow=start
  for(let j=start;j<=end;j++){
    const value=rows[j][actual]
    if(Math.abs(goal-value)>tolerance)lastOutside=j
    const excess=(value-goal)/delta
    if(excess>peak){peak=excess;peakRow=j}
  }
  const stable=lastOutside+1
  const settled=stable<=end&&rows[end][t]-rows[stable][t]+1e-9>=.2
  return {start,end,from:previous.goal,goal,peakRow,overshoot:peak*100,
    settle:settled?rows[stable][t]-rows[start][t]:null,
    duration:rows[end][t]-rows[start][t],before:previous.start}
}

export function tracking(data,cuts,start,end,map,band,mask=null){
  const {rows,t}=data,{goal,actual,applied,request,ff}=map
  if(!(goal>=0&&actual>=0)||goal===actual)return null
  let scale=0
  for(let i=start;i<=end;i++){
    if(mask&&!mask.has(rows[i]))continue
    const n=rows[i][goal]
    if(Number.isFinite(n))scale=Math.max(scale,Math.abs(n))
  }
  const tolerance=Number.isFinite(band)&&band>=0?band:scale*.05
  let count=0,absolute=0,sum=0,sq=0,inside=0,peak=-1,worst=null
  let gap=0,ffCount=0,limited=0,paired=0,previous,span
  const steps=[]
  function finish(){
    if(!span)return
    const step=response(rows,t,actual,previous,span,tolerance)
    if(step)steps.push(step)
    previous=span;span=null
  }
  for(let i=start;i<=end;i++){
    const row=rows[i],target=row[goal],e=target-row[actual]
    if(mask&&!mask.has(row)){finish();previous=null;continue}
    if(cuts.has(i)||!Number.isFinite(e)){
      finish();previous=null
      if(!Number.isFinite(e))continue
    }
    if(span&&target!==span.goal)finish()
    if(!span)span={start:i,end:i,goal:target}
    span.end=i
    const abs=Math.abs(e)
    count++;sum+=e;absolute+=abs;sq+=e*e
    if(abs<=tolerance)inside++
    if(abs>peak){peak=abs;worst=i}
    const u=row[applied],f=row[ff],r=row[request]
    if(Number.isFinite(u)&&Number.isFinite(f)){ffCount++;gap+=Math.abs(u-f)}
    if(Number.isFinite(u)&&Number.isFinite(r)){
      paired++
      if(Math.abs(r)-Math.abs(u)>Math.max(1e-6,.005*Math.abs(r)))limited++
    }
  }
  finish()
  return {count,inside,tolerance,worst,peak:count?peak:null,steps,
    bias:count?sum/count:null,mae:count?absolute/count:null,rmse:count?Math.sqrt(sq/count):null,
    gap:ffCount?gap/ffCount:null,ffCount,limited,paired}
}
