import {FIELD,center,compactGrid} from './geometry.js'
import {profile} from './diagnostics.js'

// A window measures translation of the chassis, not rotation of its pivot.
export function movement(d){
  const {points,cuts,span,coverage}=profile(d)
  let valid=0,active=0,anchor=null
  for(let i=0;i<points.length;i++){
    const t=d.rows[i][d.t]
    const pt=points[i]&&center(points[i])
    if(!pt||pt[0]<0||pt[0]>FIELD||pt[1]<0||pt[1]>FIELD){
      anchor=null
      continue
    }
    valid++
    if(!anchor||cuts.has(i)){
      anchor={pt,t}
      continue
    }
    const dt=t-anchor.t
    if(dt<.25)continue
    const speed=Math.hypot(pt[0]-anchor.pt[0],pt[1]-anchor.pt[1])/dt
    if(dt<=.5&&speed>=4&&speed<=100)active+=dt
    anchor={pt,t}
  }
  const reliable=valid>=.9*points.length&&coverage>=90&&d.groups.length===1
  return {active:+active.toFixed(1),moving:reliable&&active>=5&&active>=span*.2}
}

export function metricsFor(d){
  const p=profile(d)
  const volts=Array.from({length:48},(_,k)=>{
    const vals=d.rows.slice(Math.floor(k*d.rows.length/48),Math.floor((k+1)*d.rows.length/48)).map(r=>r[d.v]).filter(Number.isFinite)
    return vals.length?Math.min(...vals):null
  })
  const grid=compactGrid({points:p.points,cuts:p.cuts,rows:d.rows,t:d.t,from:0,to:d.rows.length-1})
  return {...grid,duration:+p.span.toFixed(3),rows:d.rows.length,coverage:Number.isFinite(p.coverage)?+p.coverage.toFixed(1):null,pose:p.valid,
    faults:p.fault<0?null:p.events.filter(e=>e.kind==='fault').length,minimum:d.stats[d.v]?.count?d.stats[d.v].min:null,
    p95:d.p95,volts,...movement(d)}
}

function captureTime(id){
  return Number(id.slice(51,-3).match(/^teleop-(?:red|blue)-(\d{13})\.csv$/i)?.[1])||0
}

// Limit before evaluating movement. Never backfill with older runs.
export function latestTeleOp(files){
  return files.filter(captureTime).sort((a,b)=>captureTime(b)-captureTime(a)||b.localeCompare(a)).slice(0,20)
}
