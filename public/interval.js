import {nearest} from './data.js'

// Nearest-rank percentiles, consistent with the diagnostics panel.
export function distribution(rows,col,start,end){
  const sorted=[]
  for(let j=start;j<=end;j++){
    const value=rows[j][col]
    if(Number.isFinite(value))sorted.push(value)
  }
  if(!sorted.length)return null
  sorted.sort((a,b)=>a-b)
  const n=sorted.length,lo=sorted[0],hi=sorted[n-1]
  const count=lo===hi?1:Math.min(16,Math.ceil(Math.sqrt(n)))
  const step=(hi-lo)/count
  const bins=Array.from({length:count},(_,i)=>({
    min:lo+i*step,max:i===count-1?hi:lo+(i+1)*step,indices:[]
  }))
  for(let j=start;j<=end;j++){
    const value=rows[j][col]
    if(!Number.isFinite(value))continue
    const bin=step?Math.min(count-1,Math.floor((value-lo)/step)):0
    bins[bin].indices.push(j)
  }
  const q=f=>sorted[Math.ceil(n*f)-1]
  return {bins,n,p05:q(.05),p50:q(.5),p95:q(.95)}
}

export function intervalRows(rows,t,first,last,from,to){
  if(!Number.isFinite(from)||!Number.isFinite(to)||from>=to)return null
  if(to<rows[first][t]||from>rows[last][t])return null
  const a=nearest(rows,t,first,last,from),b=nearest(rows,t,first,last,to)
  return b>a?[a,b]:null
}

const fmt=x=>String(+x.toPrecision(5))
export function histogram(box,move){
  const details=document.createElement('details')
  details.className='distribution'
  const title=document.createElement('summary')
  const chart=document.createElement('div'),info=document.createElement('output'),help=document.createElement('small')
  chart.className='bars'
  info.setAttribute('aria-live','polite')
  help.textContent='Cada barra agrupa lecturas por valor. Tócala para ir a la primera coincidencia y vuelve a tocarla para avanzar.'
  const labels=document.createElement('div')
  labels.className='bar'
  details.append(title,chart,labels,info,help)
  box.append(details)
  let previous=''
  return (rows,col,start,end,name)=>{
    const key=[col,start,end].join('/')
    if(key===previous)return
    previous=key
    const summary=distribution(rows,col,start,end)
    chart.replaceChildren()
    details.hidden=!summary
    if(!summary)return
    const {bins,n,p05,p50,p95}=summary
    title.textContent='Histograma · P5 '+fmt(p05)+'   ·   Mediana '+fmt(p50)+'   ·   P95 '+fmt(p95)
    info.textContent=n.toLocaleString('es-MX')+' lecturas válidas de '+name
    const peak=Math.max(...bins.map(bin=>bin.indices.length))
    let lastBin=-1,cursor=-1
    for(const [i,bin] of bins.entries()){
      const bar=document.createElement('button')
      const count=bin.indices.length
      const range=bin.min===bin.max?fmt(bin.min):'['+fmt(bin.min)+', '+fmt(bin.max)+(i===bins.length-1?']':')')
      bar.title=range+' · '+count+' ('+fmt(100*count/n)+' %)'
      bar.setAttribute('aria-label',name+' '+bar.title)
      bar.setAttribute('aria-pressed','false')
      bar.style.setProperty('--level',count?Math.max(3,100*count/peak)+'%':'0%')
      bar.disabled=!count
      bar.onclick=()=>{
        cursor=i===lastBin?(cursor+1)%count:0
        lastBin=i
        for(const el of chart.children)el.setAttribute('aria-pressed',String(el===bar))
        info.textContent=range+' · '+(cursor+1)+' de '+count+' · '+fmt(100*count/n)+' %'
        move(bin.indices[cursor])
      }
      chart.append(bar)
    }
    labels.replaceChildren()
    for(const text of [fmt(bins[0].min),fmt(bins.at(-1).max)]){
      const label=document.createElement('small')
      label.textContent=text;labels.append(label)
    }
  }
}

// Brush both plots in time coordinates. A single tap still chooses a sample.
export function brush(canvas,getIndex,move,zoom,pause){
  const band=document.createElement('span')
  band.className='brush'
  band.hidden=true
  canvas.after(band)
  const x=e=>Math.max(72,Math.min(canvas.clientWidth-12,e.clientX-canvas.getBoundingClientRect().left))
  const at=px=>getIndex((px-72)/(canvas.clientWidth-84))
  let drag
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    pause()
    drag={id:e.pointerId,x:x(e)}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const right=x(e),width=Math.abs(right-drag.x)
    band.hidden=width<6
    band.style.left=Math.min(drag.x,right)+'px'
    band.style.width=width+'px'
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const a=drag.x,b=x(e)
    drag=null;band.hidden=true
    const left=at(Math.min(a,b)),right=at(Math.max(a,b))
    if(Math.abs(a-b)<6||left===right)move(at(b))
    else zoom(left,right)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;band.hidden=true}
}
