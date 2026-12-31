import {site} from './site.js'
import {FIELD,center,boundary} from './geometry.js'
import {fields,summarize,bearing} from './data.js'

const sorted=xs=>xs.filter(Number.isFinite).sort((a,b)=>a-b)
const q=(xs,p)=>xs[Math.ceil(xs.length*p)-1]
const median=xs=>q(sorted(xs),.5)
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(5)):'—'
const cache=new WeakMap()
export function useProfile(d,analysis){
  cache.set(d,analysis)
  return d
}
export function profile(d){
  if(cache.has(d))return cache.get(d)
  const {rows,t,v,source,lines,stats,groups}=d
  const column=name=>stats.findIndex(s=>s.name===name)
  const loop=column('loop_ms'),fault=column('fault')
  const hasCenter=['center_x_in','center_y_in'].every(n=>column(n)>=0)
  const pose=(hasCenter?['center_x_in','center_y_in']:['pivot_x_in','pivot_y_in']).concat('heading_deg').map(column)
  const robot=d.robot||site.robot
  const offset=hasCenter?[0,0]:[robot.pivotMm/25.4,(robot.leftMm||0)/25.4]
  const events=[],cuts=new Set(groups.map(g=>g.start))
  const boundaries=new Set(cuts)
  const span=groups.reduce((sum,g)=>sum+rows[g.end][t]-rows[g.start][t],0)
  let valid=0,elapsed=0
  const points=rows.map(r=>pose.every(i=>Number.isFinite(r[i]))?[...pose.map(i=>r[i]),...offset]:null)
  const bounds={outside:0,edges:0,worst:null,max:0}
  for(let i=0;i<points.length;i++){
    const limit=boundary(points[i],robot)
    if(!limit)continue
    if(limit.outside)bounds.outside++
    else if(limit.excess)bounds.edges++
    if(limit.excess>bounds.max){bounds.max=limit.excess;bounds.worst=i}
  }
  const gaps=rows.map((r,i)=>cuts.has(i)?NaN:r[t]-rows[i-1][t])
  const typical=median(gaps.filter(x=>x>0))
  const last=new Map()
  let segment=0
  function emit(kind,title,i,detail='',from=i){
    const key=kind+title,prior=last.get(key)
    const continuous=kind==='fault'?!boundaries.has(i)&&source[i]===source[i-1]+1:!cuts.has(i)
    const nearby=prior&&['stat','shift'].includes(kind)&&rows[i][t]-rows[prior.end][t]<=0.5&&prior.end>=segment
    if(prior&&continuous&&(i===prior.end+1||nearby)){
      prior.end=i
      prior.count++
      return
    }
    const event={kind,title,detail,start:from,end:i,count:1,at:i}
    events.push(event)
    last.set(key,event)
  }
  for(let i=0;i<rows.length;i++){
    const dt=gaps[i]
    if(dt>3*typical||source[i]>source[i-1]+1||dt===0){
      cuts.add(i)
      if(dt>3*typical)emit('data','Intervalo largo',i,fmt(dt*1000)+' ms entre lecturas',i-1)
      if(dt===0)emit('data','Tiempo repetido',i)
      if(source[i]>source[i-1]+1)emit('data','Filas descartadas',i)
    }
    if(!cuts.has(i))elapsed+=dt
    if(fault>=0){
      const label=fields(lines[source[i]])[fault]?.trim()
      if(label&&!/^(false|0|none|ok|nan)$/i.test(label))emit('fault',label,i,'Columna fault')
    }
    if(i===0&&d.initialZero)emit('data','Posible lectura de arranque de 0 V',i,'Excluida de las estadísticas')
    else if(v>=0&&!Number.isFinite(rows[i][v]))emit('data','Voltaje ausente',i)
    if(loop>=0&&!Number.isFinite(rows[i][loop]))emit('data','Ciclo sin dato',i)
    if(points[i]){
      valid++
      if(center(points[i]).slice(0,2).some(n=>n<0||n>FIELD))emit('data','Posición fuera de referencia',i,'Campo de 0 a 141.5 in')
    }else if(pose.every(j=>j>=0))emit('data','Posición incompleta',i)
  }
  // Median and MAD use only the preceding contiguous measurements.
  for(const [col,title,sign,unit] of [[v,'Voltaje bajo',-1,'V'],[loop,'Ciclo alto',1,'ms']]){
    if(col<0)continue
    const window=[]
    segment=0
    for(let i=0;i<rows.length;i++){
      if(cuts.has(i)){segment=i;window.length=0}
      const x=rows[i][col]
      if(!Number.isFinite(x)){window.length=0;continue}
      if(window.length>=20){
        const m=median(window),mad=median(window.map(a=>Math.abs(a-m)))
        const limit=Math.max(6*1.4826*mad,Math.abs(m)*(sign===1 ? .5 : .05),1e-8)
        if(sign*(x-m)>limit)emit('stat',title,i,fmt(x)+' '+unit+' · mediana previa '+fmt(m)+' '+unit)
        if(window.length===40&&i%10===0){
          const a=median(window.slice(0,20)),b=median(window.slice(20))
          const noise=median(window.slice(0,20).map(y=>Math.abs(y-a)))
          if(Math.abs(a-b)>Math.max(6*1.4826*noise,Math.abs(a)*(sign===1 ? .3 : .05),1e-8))
            emit('shift','Cambio sostenido · '+stats[col].name,i,fmt(a)+' → '+fmt(b)+' '+unit,i-20)
        }
      }
      window.push(x)
      if(window.length>40)window.shift()
    }
  }
  events.sort((a,b)=>a.start-b.start)
  const loops=sorted(rows.map(r=>r[loop]))
  const result={events,cuts,points,robot,bounds,hasCenter,valid,typical,span,elapsed,fault,rate:span?(rows.length-groups.length)/span:NaN,
    p99:q(loops,.99),p50:q(loops,.5),coverage:span?100*elapsed/span:NaN}
  cache.set(d,result)
  return result
}
export function diagnose(d){
  const {events,fault}=profile(d)
  const result=[]
  if(d.skipped)result.push(d.skipped+' filas omitidas')
  if(!events.some(e=>e.kind==='fault'))result.push(fault<0?'Sin columna fault.':'Sin avisos registrados en fault.')
  for(const kind of ['fault','shift','stat','data']){
    const group=events.filter(e=>e.kind===kind)
    for(const e of group.slice(0,4))result.push(e.title+' · '+e.detail+' · fila '+(d.source[e.at]+2))
    if(group.length>4)result.push(group.length===5?'Otro episodio de esta categoría':'Otros '+(group.length-4)+' episodios de esta categoría')
  }
  return result
}

export function weighted(d,i,begin,end){
  const {cuts}=profile(d)
  const angular=d.stats[i]?.name==='heading_deg'
  let sum=0,seconds=0,cos=0,sin=0
  for(let j=begin+1;j<=end;j++){
    if(cuts.has(j))continue
    const a=d.rows[j-1][i],b=d.rows[j][i],dt=d.rows[j][d.t]-d.rows[j-1][d.t]
    if(Number.isFinite(a)&&Number.isFinite(b)&&dt>0){
      if(angular){
        const x=a*Math.PI/180,y=b*Math.PI/180
        cos+=dt*(Math.cos(x)+Math.cos(y))/2
        sin+=dt*(Math.sin(x)+Math.sin(y))/2
      }else sum+=dt*(a+b)/2
      seconds+=dt
    }
  }
  return {mean:angular?bearing(cos,sin,seconds):seconds?sum/seconds:NaN,seconds}
}

// Reference motion starts at the first measured centre 4 inches away
// from the start of the current uninterrupted sequence of poses.
export function motionAnchor(p){
  let origin
  for(let i=0;i<p.points.length;i++){
    if(p.cuts.has(i))origin=null
    const point=p.points[i]&&center(p.points[i])
    if(!point||point.slice(0,2).some(x=>x<0||x>FIELD)){origin=null;continue}
    if(!origin)origin=point
    if(Math.hypot(point[0]-origin[0],point[1]-origin[1])>=4)return {at:i}
  }
  return null
}

export function compare(sets,mode='common',weight=false,ranges=[]){
  if(sets.some(d=>d.groups.length!==1||d.rows.length<2))throw Error('Selecciona sesiones continuas o exporta cada ensayo por separado.')
  const lengths=sets.map(d=>d.rows.at(-1)[d.t]-d.rows[0][d.t])
  if(Math.min(...lengths)<=0)throw Error('Intervalo insuficiente.')
  const shared=Math.min(...lengths)
  const series=sets.map((d,k)=>{
    const {rows,t}=d,base=rows[0][t]
    const p=profile(d)
    let begin=0,end=rows.length-1
    if(mode==='manual'){
      const [left,right]=ranges[k]
      if(!(left>=0&&right>left))throw Error('Revisa el inicio y el fin de cada intervalo.')
      while(begin<end&&rows[begin][t]-base<left)begin++
      while(end>0&&rows[end][t]-base>right)end--
    }
    if(mode==='common')while(end>0&&rows[end][t]-base>shared+1e-9)end--
    const start=rows[begin][t],length=rows[end][t]-start
    if(length<=0)throw Error('Intervalo sin dos tiempos distintos. Amplía el rango.')
    const anchor=mode==='motion'?motionAnchor(p):mode==='event'?p.events.find(e=>e.kind==='fault'):null
    if(mode==='motion'&&!anchor)throw Error('La sesión '+('ABCDE'[k])+' no alcanza 4 in de desplazamiento continuo. Elige otra alineación.')
    if(mode==='event'&&!anchor)throw Error('La alineación requiere un aviso fault en cada sesión.')
    const offset=anchor?start-rows[anchor.at][t]:0
    const scale=mode==='percent'?100/length:1
    return {...d,begin,end,start,length,offset,scale,cuts:p.cuts,points:p.points,robot:p.robot}
  })
  const origin=Math.min(...series.map(d=>d.offset))
  const duration=Math.max(...series.map(d=>d.offset+d.length*d.scale))-origin
  const channels=[]
  for(const s of sets[0].stats){
    if(!s.count||s.i===sets[0].t)continue
    const summaries=series.map((d,k)=>{
      const i=d.stats.findIndex(a=>a.name===s.name)
      if(i<0)return null
      const summary=summarize(d.rows,i,d.begin,d.end,s.name)
      if(weight)Object.assign(summary,weighted(sets[k],i,d.begin,d.end))
      return summary.count?summary:null
    })
    if(summaries.every(Boolean))channels.push({name:s.name,summaries})
  }
  if(!channels.length)throw Error('Sin canales numéricos comunes.')
  return {duration,origin,series,channels,mode}
}
