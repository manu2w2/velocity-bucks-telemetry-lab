import {sectionOf} from './robots.js'
import {fields,nearest} from './data.js'
import {center,FIELD,OVERHANG} from './geometry.js'

const $=id=>document.getElementById(id)
const fmt=n=>Number.isFinite(n)?String(+n.toPrecision(5)):'—'
const signed=n=>(n>0?'+':'')+fmt(n)

export function family(name,layout){
  const section=sectionOf(name,layout)
  if(section)return section
  if(/^(pivot_|heading_|v[xy]_ips|turn_dps|strafe$|forward$|turn$|distance_in$)/.test(name))return 'Movimiento'
  if(/(_ms$|^cycle$|^ciclo$)/.test(name))return 'Tiempos'
  if(/_v$/.test(name))return 'Voltajes'
  return name.includes('/')?name.split('/')[0]:'Otros canales'
}
export function grouped(select,options,layout){
  const groups=new Map()
  for(const [name,value] of options){
    const title=family(name,layout)
    if(!groups.has(title)){
      const group=document.createElement('optgroup')
      group.label=title
      groups.set(title,group)
    }
    groups.get(title).append(new Option(name,value))
  }
  select.replaceChildren(...[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label)))
}
export function presets(plots,render){
  const bar=$('presetBar')
  bar.replaceChildren()
  const templates=[
    ['Voltaje y ciclo','hub_v','loop_ms'],['Objetivo y control','effective_target_ticks_s','control_ticks_s'],['Salida y FF','applied_v','ff_v'],['Posición X/Y','pivot_x_in','pivot_y_in'],['Centro X/Y','center_x_in','center_y_in'],
    ['Velocidad X/Y','vx_ips','vy_ips'],['Rumbo y giro','heading_deg','turn_dps'],
    ['Tiempos de lectura','pinpoint_ms','drive_ms']
  ]
  const options=Array.from(plots[0].select.options)
  const available=templates.filter(row=>plots.length===2&&row.slice(1).every(name=>options.some(o=>(o.title||o.text)===name)))
  bar.hidden=!available.length
  for(const [title,...names] of available){
    const button=document.createElement('button')
    button.textContent=title
    button.onclick=()=>{
      plots.forEach(({select},k)=>select.value=options.find(o=>(o.title||o.text)===names[k]).value)
      render()
    }
    bar.append(button)
  }
  return ()=>available.forEach((row,i)=>{
    const match=plots.every(({select},k)=>(select.selectedOptions[0].title||select.selectedOptions[0].text)===row[k+1])
    bar.children[i].setAttribute('aria-pressed',String(match))
  })
}

export function distanceIndex(points,cuts){
  const length=new Float64Array(points.length),lost=new Uint32Array(points.length)
  let prev
  for(let i=0;i<points.length;i++){
    const p=points[i]&&center(points[i])
    const cur=p&&p[0]>=0&&p[0]<=FIELD&&p[1]>=0&&p[1]<=FIELD?p:null
    if(i){
      const ok=cur&&prev&&!cuts.has(i)
      length[i]=length[i-1]+(ok?Math.hypot(cur[0]-prev[0],cur[1]-prev[1]):0)
      lost[i]=lost[i-1]+(ok?0:1)
    }
    prev=cur
  }
  return {length,lost}
}

export function deltaRead(d,cols,route,anchor,pos){
  const {rows,t,stats}=d
  const delta=i=>rows[pos][i]-rows[anchor][i]
  const parts=['Δt '+signed(delta(t))+' s']
  const missing=Math.abs(route.lost[pos]-route.lost[anchor])
  if(pos!==anchor&&missing<Math.abs(pos-anchor)){
    parts.push((missing?'Distancia parcial ':'Recorrido ')+fmt(Math.abs(route.length[pos]-route.length[anchor]))+' in')
  }
  for(const i of cols){
    const name=stats[i].name,v=delta(i)
    parts.push('Δ '+name+' '+signed(name==='heading_deg'?((v%360+540)%360)-180:v))
  }
  return parts.join('   ·   ')
}

export function routeSample(points,begin,end,pos,rx,ry){
  const x=rx*144-OVERHANG,y=(1-ry)*144-OVERHANG
  let best=-1,min=6
  for(let j=begin;j<=end;j++){
    if(!points[j])continue
    const [a,b]=center(points[j])
    if(a<0||a>FIELD||b<0||b>FIELD)continue
    const dist=Math.hypot(x-a,y-b)
    if(dist<min||dist===min&&Math.abs(pos-j)<Math.abs(pos-best)){min=dist;best=j}
  }
  return best
}

// Retain the CSV's original categorical strings. Numerics in rows cannot
// distinguish a label, a boolean and an unavailable reading.
export function segments(values,cuts,begin,end){
  const blocks=[]
  for(let i=begin;i<=end;i++){
    const prev=blocks.at(-1)
    if(!prev||cuts.has(i)||prev.value!==values[i])blocks.push({start:i,end:i,value:values[i]})
    else prev.end=i
  }
  return blocks
}

export function stateTrack(d,analysis,move){
  const {rows,stats,source,lines,t}=d
  const list=$('discrete'),canvas=$('stateChart'),panel=$('stateTrack')
  const candidates=stats.filter(s=>s.i!==t&&(
    /^(fault|cell|standby|velocity_source|cache_mode|test_mode|valid|mode|state|status|phase|driver|alliance)$/i.test(s.name)||
    /(_state|_enabled|_status|_mode)$/.test(s.name)||s.count===0))
  list.replaceChildren(...candidates.map(s=>new Option(s.name,s.i)))
  panel.hidden=!candidates.length
  if(panel.hidden)return {draw(){},mark(){}}
  const preferred=['cell','state','mode','standby','valid','fault'].map(n=>candidates.find(c=>c.name===n)).find(Boolean)
  if(preferred)list.value=preferred.i
  let values,blocks,column,begin,end,index,position
  const time=i=>rows[i][t]
  const x=i=>time(begin)===time(end)?(i-begin)/(end-begin||1):(time(i)-time(begin))/(time(end)-time(begin))
  function draw(start,stop){
    begin=start;end=stop
    if(column!==list.value){
      column=list.value
      values=source.map(i=>fields(lines[i])[Number(column)]?.trim()||'')
    }
    blocks=segments(values,analysis.cuts,begin,end)
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio)
    canvas.width=w*ratio;canvas.height=h*ratio
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    ctx.font='600 12px sans-serif'
    const colors=['#68d9d3','#efd173','#a6bcff','#f7a28c','#d1a8ee','#99d896']
    const keys=new Map()
    for(const block of blocks){
      const {start,end:last,value}=block
      if(!keys.has(value))keys.set(value,keys.size%colors.length)
      const left=x(start)*w
      const edge=last===end?w:x(analysis.cuts.has(last+1)?last:last+1)*w
      const width=Math.max(1,edge-left-1)
      ctx.fillStyle=value?colors[keys.get(value)]:'#505d69'
      ctx.fillRect(left,2,width,h-4)
      if(width>45){
        ctx.fillStyle=value?'#101418':'#fff'
        ctx.fillText(value||'Vacío',left+6,h/2+4,width-12)
      }
    }
  }
  function mark(pos){
    position=pos
    let low=0,high=blocks.length-1
    while(low<high){
      const mid=(low+high)>>1
      if(blocks[mid].end<pos)low=mid+1
      else high=mid
    }
    index=low
    $('stateRead').textContent=(values[pos]||'Vacío')+' · '+(index+1)+' de '+blocks.length+' tramos'
    $('statePrev').disabled=index===0
    $('stateNext').disabled=index===blocks.length-1
    $('stateLine').lastElementChild.style.left=x(pos)*100+'%'
  }
  $('statePrev').onclick=()=>move(blocks[index-1].start)
  $('stateNext').onclick=()=>move(blocks[index+1].start)
  list.onchange=()=>{draw(begin,end);mark(position)}
  canvas.onclick=e=>{
    const f=e.offsetX/canvas.clientWidth
    move(time(end)===time(begin)?Math.round(begin+f*(end-begin)):nearest(rows,t,begin,end,time(begin)+f*(time(end)-time(begin))))
  }
  return {draw,mark}
}
