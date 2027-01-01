import {detectSignals} from './control.js'
import {movement} from './movement.js'
import {profile} from './diagnostics.js'

// These columns are still searchable in the explorer and available for export.
const metadata=/(^|_)(seconds|timestamp|time|tiempo|elapsed|elapsed_time|tiempo_sesion|tiempo_relativo|tiempo_ensayo|t|row|fila|sample|muestra|index|id|session|sesion|cycle|ciclo|ensayo|trial|archivo|counter|sequence)(_(s|ms|us|ns|seconds|sec))?$/i
const motionPairs=[['vx_ips','vy_ips'],['center_x_in','center_y_in'],['pivot_x_in','pivot_y_in'],['heading_deg','turn_dps']]
const varies=s=>s.max>s.min
const diagnostic=['hub_v','loop_ms']

// Require overlapping readings, including a constant setpoint. A dormant
// controller with two flat channels is not evidence of a tracking test.
function trackingPair(data,stats,start,end){
  function active(target,measured){
    let first
    for(let i=start;i<=end;i++){
      const row=data.rows[i]
      if(!Number.isFinite(row[target])||!Number.isFinite(row[measured]))continue
      if(!first)first=row
      else if(row[target]!==first[target]||row[measured]!==first[measured])return true
    }
    return false
  }
  const {goal,actual}=detectSignals(stats.filter(s=>!metadata.test(s.name)),data.t,active)
  return goal<0?[]:[data.stats[goal].name,data.stats[actual].name]
}

function rank(stats,control,preferMotion){
  const useful=stats.filter(s=>s.count&&!metadata.test(s.name))
  const byName=new Map(useful.map(s=>[s.name,s]))
  const available=name=>byName.has(name)
  const changing=name=>available(name)&&varies(byName.get(name))
  const motion=motionPairs.find(pair=>pair.every(available)&&pair.some(changing))||
    motionPairs.flat().filter(changing).slice(0,2)
  const health=diagnostic.filter(available)
  const variables=useful.filter(s=>varies(s)&&!diagnostic.includes(s.name))
    .sort((a,b)=>b.count-a.count).map(s=>s.name)
  const useControl=control.length>0&&(!preferMotion||!motion.length)
  const main=useControl?control:motion
  const order=[...new Set([...main,...variables,...health,...byName.keys()])]
  const selected=main.length?main:variables.length?variables.slice(0,2):health.length?health:order.slice(0,2)
  const title=useControl?'Control':motion.length?'Movimiento':!variables.length&&health.length?'Diagnóstico':'Señales'
  return {order,selected,title,motion,health,control,useControl}
}

export function recommend(data){
  const {stats,t,rows}=data
  const numeric=stats.filter(s=>s.i!==t&&s.count)
  const control=trackingPair(data,numeric,0,rows.length-1)
  const hasPose=profile(data).valid>0
  // Short runs can have a real route despite missing the archive's 5 s filter.
  const travel=hasPose&&stats.some(s=>/^(center|pivot)_[xy]_in$/.test(s.name)&&s.max-s.min>=4)
  const moving=hasPose&&(travel||movement(data).moving)
  const result=rank(numeric,control,moving)
  const mode=result.useControl?'control':hasPose?'scope':result.selected.length?'charts':'report'
  return {...result,mode}
}

export function recommendedComparison({channels,series}){
  // Rank only values present in every selected interval, using each file's
  // column indices. Different CSVs may list the same channels in any order.
  const stats=channels.map(({name,summaries})=>({
    name,count:Math.min(...summaries.map(s=>s.count)),min:0,max:Number(summaries.some(varies))
  }))
  const pairs=series.map((d,k)=>trackingPair(d,channels.map(c=>({...c.summaries[k],name:c.name})),d.begin,d.end))
  const control=pairs.every(([goal,actual])=>goal===pairs[0][0]&&actual===pairs[0][1])?pairs[0]:[]
  const travel=channels.some(c=>/^(center|pivot)_[xy]_in$/.test(c.name)&&c.summaries.some(s=>s.max-s.min>=4))
  return rank(stats,control,travel).selected
}

export function initialView(plan,params){
  const panel=params?.get('panel')
  if(['scope','charts','control'].includes(panel))return panel
  if(params?.has('cell')||params?.has('view'))return 'scope'
  if(params?.has('pid_goal')||params?.has('pid_actual'))return 'control'
  if(params?.has('c0')||params?.has('c1'))return plan.mode==='scope'?'scope':'charts'
  return plan.mode
}

export function restoreChannels(names,defaults,requested){
  const missing=[]
  const chosen=requested.map(name=>{
    if(name&&!names.includes(name))missing.push(name)
    return names.includes(name)?name:null
  })
  const remaining=[...new Set([...defaults,...names])].filter(name=>!chosen.includes(name))
  return {missing,channels:chosen.map(name=>name??remaining.shift())}
}
