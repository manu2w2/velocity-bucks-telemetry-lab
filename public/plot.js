import {edge} from './resize.js'
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(6)):'—'
export const visible=canvas=>canvas.dataset.muted!=='true'

export function fold(node,label){
  if(node.parentElement.classList.contains('plotStats'))return
  const details=document.createElement('details'),summary=document.createElement('summary')
  details.className='plotStats'
  details.open=true
  summary.textContent=label
  node.before(details)
  details.append(summary,node)
}

// For each continuous run keep first, min, max and last in chronological
// order per pixel. Breaks within a pixel must still start a fresh run.
export function envelope({rows,source},cuts,start,end,get,x){
  const points=[]
  let first=-1,low,high,last,pixel,breakHere=true,lo=Infinity,hi=-Infinity
  function add(i){
    points.push({x:x(i),v:get(rows[i]),gap:breakHere})
    breakHere=false
  }
  function flush(){
    if(first<0)return
    add(first)
    const a=Math.min(low,high),b=Math.max(low,high)
    if(a>first&&a<last)add(a)
    if(b!==a&&b>first&&b<last)add(b)
    if(last>first)add(last)
    first=-1
  }
  let min,max
  for(let j=start;j<=end;j++){
    const value=get(rows[j]),ok=Number.isFinite(value)
    if(!ok||cuts.has(j)||(source&&j>start&&source[j]!==source[j-1]+1)){
      flush()
      breakHere=true
      if(!ok)continue
    }
    const column=Math.floor(x(j))
    if(pixel!==column)flush()
    if(first<0){
      first=low=high=j
      min=max=value
      pixel=column
    }
    if(value<min){min=value;low=j}
    if(value>max){max=value;high=j}
    last=j
    lo=Math.min(lo,value);hi=Math.max(hi,value)
  }
  flush()
  return {points,lo,hi}
}

function settings(label,index,redraw){
  const parent=document.getElementById('plotSettings')
  if(!index){
    parent.innerHTML='<label>Altura de las gráficas <output>Auto</output><input type="range" min="140" max="600" step="10" value="140" aria-valuetext="Auto" aria-label="Altura en píxeles"></label>'
    const height=parent.querySelector('input'),scope=document.getElementById('scope')
    scope.style.removeProperty('--chart-height')
    let frame
    height.oninput=()=>{
      const auto=height.value==='140'
      parent.querySelector('output').textContent=auto?'Auto':height.value+' px'
      height.setAttribute('aria-valuetext',parent.querySelector('output').textContent)
      if(auto)scope.style.removeProperty('--chart-height')
      else scope.style.setProperty('--chart-height',height.value+'px')
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(redraw)
    }
  }
  const field=document.createElement('fieldset')
  field.className=index<4?'regularAxis':'pidAxis'
  field.dataset.axis=index
  field.innerHTML='<legend></legend><select aria-label="Escala vertical"><option value="auto">Automática</option><option value="fixed">Fijar escala actual</option><option value="custom">Personalizada</option></select><div hidden><label>Mínimo<input type="number" step="any"></label><label>Máximo<input type="number" step="any"></label></div><label class="logScale"><input type="checkbox">Escala logarítmica</label><small role="status"></small>'
  field.querySelector('legend').textContent=label+' · Eje Y'
  const mode=field.querySelector('select'),fields=field.querySelector('div'),hint=field.querySelector('small')
  const [min,max]=field.querySelectorAll('input')
  const log=field.querySelector('[type=checkbox]')
  log.onchange=redraw
  parent.append(field)
  let bounds
  mode.onchange=()=>{
    fields.hidden=mode.value!=='custom'
    if(bounds){min.value=bounds[0];max.value=bounds[1]}
    redraw()
  }
  min.onchange=max.onchange=redraw
  return (a,b)=>{
    if(mode.value==='custom'){
      const m=min.valueAsNumber,n=max.valueAsNumber
      if(m<n&&Number.isFinite(n-m))bounds=[m,n]
      else if(bounds){hint.textContent='El mínimo debe ser menor que el máximo.';return scale(...bounds,log.checked)}
    }
    if(mode.value==='auto'||!bounds)bounds=[a,b]
    const result=scale(...bounds,log.checked)
    const message=[mode.value==='fixed'?bounds.map(fmt).join(' … '):'',result.label].filter(Boolean).join(' · ')
    if(hint.textContent!==message)hint.textContent=message
    return result
  }
}

// Keep bounds, measurements, tolerance bands and cursor values in original units.
export function scale(a,b,log){
  const positive=log&&a>0
  const forward=!log?v=>v:positive?v=>(v>0?Math.log10(v):Math.log10(a)-1):
    v=>Math.sign(v)*Math.log1p(Math.abs(v))
  const inverse=!log?v=>v:positive?v=>10**v:v=>Math.sign(v)*Math.expm1(Math.abs(v))
  const low=forward(a),span=forward(b)-low
  return {a,b,label:!log?'':positive?'Log₁₀':'Log simétrica · incluye cero y negativos',
    fraction:v=>(forward(v)-low)/span,tick:f=>inverse(low+span*f)}
}

function paint(canvas,data,cuts,start,end,series,axis){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(w<=84||!h)return
  const ratio=Math.min(window.devicePixelRatio||1,2)
  const width=Math.round(w*ratio),height=Math.round(h*ratio)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const ctx=canvas.getContext('2d')
  ctx.setTransform(ratio,0,0,ratio,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.font='12px Consolas,monospace'
  ctx.textAlign='left'
  const {rows,t}=data,from=rows[start][t],duration=rows[end][t]-from
  const x=i=>72+(duration?(rows[i][t]-from)/duration:(i-start)/(end-start||1))*(w-84)
  let lo=Infinity,hi=-Infinity
  const paths=series.map(s=>{
    const values=envelope(data,cuts,start,end,s.get,x)
    lo=Math.min(lo,values.lo-s.band);hi=Math.max(hi,values.hi+s.band)
    return values.points
  })
  ctx.fillStyle='#bec5cb'
  if(!Number.isFinite(lo)){
    ctx.fillText(series.length?'Sin lecturas en este intervalo':'Señales ocultas',10,30)
    return
  }
  if(lo===hi){const pad=Math.abs(lo)*.05||1;lo-=pad;hi+=pad}
  const {a,b,label,fraction,tick}=axis(lo,hi)
  const y=v=>13+(h-40)*(1-fraction(v))
  if(label){
    ctx.textAlign='right'
    ctx.fillText(label.split(' · ')[0],w-12,11,90)
    ctx.textAlign='left'
  }
  const count=Math.max(2,Math.min(10,Math.floor((h-40)/42)))
  for(let j=0;j<=count;j++){
    const value=tick(j/count)
    ctx.fillStyle='#bec5cb';ctx.fillText(label?fmt(value):String(+value.toFixed(Math.min(10,Math.max(0,1-Math.floor(Math.log10((b-a)/count)))))),2,y(value)+4,64)
    ctx.fillStyle='#ffffff19';ctx.fillRect(72,y(value),w-84,1)
  }
  if(a<0&&b>0){ctx.fillStyle='#ffffff44';ctx.fillRect(72,y(0),w-84,1)}
  const ticks=Math.max(1,Math.floor((w-84)/94))
  const digits=duration>0?Math.max(0,Math.min(10,2-Math.floor(Math.log10(duration/ticks)))):3
  for(let j=0;j<=ticks;j++){
    const px=72+j*(w-84)/ticks
    ctx.fillStyle='#ffffff10';ctx.fillRect(px,10,1,h-34)
    ctx.textAlign=j===0?'left':j===ticks?'right':'center'
    ctx.fillStyle='#bec5cb'
    ctx.fillText(+(from+duration*j/ticks).toFixed(digits)+' s',px,h-5,(w-84)/(ticks+1))
  }
  ctx.save()
  ctx.beginPath();ctx.rect(70,10,w-80,h-34);ctx.clip()
  paths.forEach((points,index)=>{
    const {color,band,dashed}=series[index]
    if(band>0){
      ctx.fillStyle='#d9b84b23'
      for(let i=0;i<points.length;i++){
        const first=i
        ctx.beginPath();ctx.moveTo(points[i].x,y(points[i].v+band))
        while(i+1<points.length&&!points[i+1].gap){
          i++;ctx.lineTo(points[i].x,y(points[i].v+band))
        }
        for(let j=i;j>=first;j--)ctx.lineTo(points[j].x,y(points[j].v-band))
        ctx.closePath();ctx.fill()
      }
    }
    ctx.strokeStyle=ctx.fillStyle=color
    ctx.setLineDash(dashed?[6,4]:[])
    ctx.lineWidth=1.6
    ctx.beginPath()
    for(const p of points){
      if(p.gap){ctx.moveTo(p.x,y(p.v));ctx.fillRect(p.x-1,y(p.v)-1,2,2)}
      else ctx.lineTo(p.x,y(p.v))
    }
    ctx.stroke()
  })
  ctx.restore()
  if(hi<a||lo>b){
    ctx.fillStyle='#efd05e'
    ctx.textAlign='center'
    ctx.fillText('Fuera de la escala Y',72+(w-84)/2,h/2,w-84)
  }
  return value=>value>=a&&value<=b?y(value):NaN
}

export function view(canvas,label,index,redraw,legend){
  const axis=settings(label,index,redraw)
  const box=canvas.closest('.plot,.controlPlot')
  const handle=box.querySelector('.resizeEdge')||document.createElement('div')
  box.append(handle)
  edge(handle,'Altura de gráficas · '+label,false,()=>box.offsetHeight-58,()=>[150,600],value=>{
    const height=document.querySelector('#plotSettings input[type=range]')
    height.value=value===null?140:Math.round(value/10)*10
    height.oninput()
  })
  const marker=canvas.parentElement.querySelector('i')
  const pid=!!legend
  if(!pid){
    legend=document.createElement('div')
    legend.className='traceKey'
    canvas.closest('.plot').querySelector('.bar').append(legend)
  }
  let series=[],data,cuts,key,project
  const hidden=new Set()
  const signals=()=>series.filter(s=>!hidden.has(s.name))
  function preview(start,end){
    if(data)project=paint(canvas,data,cuts,start,end,signals(),axis)
  }
  function draw(list,session,breaks,start,end,band=0){
    data=session;cuts=breaks
    const next=JSON.stringify(list.map(s=>s.name))
    if(key!==next){
      key=next
      legend.replaceChildren()
      marker.replaceChildren()
      hidden.clear()
      list.forEach(({name,color})=>{
        const dot=document.createElement('span')
        dot.style.backgroundColor=color
        marker.append(dot)
        const button=document.createElement('button')
        button.type='button';button.style.setProperty('--series-color',color)
        button.setAttribute('aria-label','Mostrar '+name)
        button.setAttribute('aria-pressed','true')
        button.append(pid||list.length>1?name:'Visible',document.createElement('b'))
        button.onclick=()=>{
          if(hidden.has(name))hidden.delete(name)
          else hidden.add(name)
          button.setAttribute('aria-pressed',String(!hidden.has(name)))
          canvas.dataset.muted=String(!signals().length)
          redraw()
        }
        legend.append(button)
      })
    }
    series=list.map((s,i)=>({...s,band:i===0?band:0,dashed:i===0&&list.length>1}))
    canvas.dataset.muted=String(!signals().length)
    preview(start,end)
  }
  function mark(row,fraction){
    marker.style.left=72+(canvas.clientWidth-84)*fraction+'px'
    series.forEach((s,i)=>{
      const value=s.get(row),dot=marker.children[i]
      legend.children[i].lastChild.textContent=fmt(value)
      const y=project?.(value)
      dot.hidden=hidden.has(s.name)||!Number.isFinite(y)
      if(!dot.hidden)dot.style.top=y+'px'
    })
  }
  return {draw,preview,mark,signals}
}
