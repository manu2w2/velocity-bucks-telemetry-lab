import {envelope} from './plot.js'
import {bind,pan} from './gestures.js'
const $=id=>document.getElementById(id)
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(6)):'—'
const pct=x=>100*x+'%'
let session

export function measure(rows,get,a,b,dt){
  let count=0,mean=0,m2=0,min=Infinity,max=-Infinity
  for(let i=Math.min(a,b);i<=Math.max(a,b);i++){
    const v=get(rows[i])
    if(!Number.isFinite(v))continue
    min=Math.min(min,v);max=Math.max(max,v)
    const diff=v-mean
    mean+=diff/++count
    m2+=diff*(v-mean)
  }
  const x=get(rows[a]),y=get(rows[b])
  const delta=Number.isFinite(x)&&Number.isFinite(y)?y-x:NaN
  return [delta,dt?delta/dt:NaN,min,max,count?mean:NaN,Math.sqrt(m2/count),count]
}

export function navigation({rows,source,analysis,read,move,pause,preview,commit,signals,jump}){
  session?.abort()
  session=new AbortController()
  const {signal}=session
  const scope=$('scope'),track=$('miniTrack'),mini=$('miniTime'),win=$('miniWindow')
  const tip=document.createElement('div')
  tip.id='signalTip';tip.hidden=true;scope.append(tip)
  const plots=[]
  let a=null,b=null,groupStart,select=false,drag
  const events=[...analysis.events].sort((x,y)=>x.at-y.at)
  const fits=e=>$('kind').value==='all'||$('kind').value===e.kind
  let filtered=events.filter(fits)
  const nextEvent=forward=>{
    const {pos}=read()
    const event=forward?filtered.find(e=>e.at>pos):filtered.findLast(e=>e.at<pos)
    if(event)jump(event)
  }
  $('eventBack').onclick=()=>nextEvent(false)
  $('eventForward').onclick=()=>nextEvent(true)
  function tools(value){
    select=value
    scope.classList.toggle('selectTime',value)
    $('dragTime').setAttribute('aria-pressed',String(!value))
    $('boxTime').setAttribute('aria-pressed',String(value))
  }
  tools(false)
  $('dragTime').onclick=()=>tools(false)
  $('boxTime').onclick=()=>tools(true)
  $('openSettings').onclick=()=>$('settingsPanel').showModal()
  $('closeSettings').onclick=()=>$('settingsPanel').close()
  function focus(on){
    scope.classList.toggle('focusTime',on)
    $('focusTime').setAttribute('aria-pressed',String(on))
    $('focusTime').textContent=on?'⛶ Salir':'⛶ Ampliar'
    if(on)scope.scrollTop=0
    window.dispatchEvent(new Event('resize'))
  }
  $('focusTime').onclick=async()=>{
    if(document.fullscreenElement===scope)return document.exitFullscreen()
    if(scope.classList.contains('focusTime'))return focus(false)
    focus(true)
    try{await scope.requestFullscreen()}catch{/* Keep the in-page focus view. */}
  }
  document.addEventListener('fullscreenchange',()=>focus(document.fullscreenElement===scope),{signal})
  window.addEventListener('hashchange',()=>{
    if(!['#scope','#charts','#control'].includes(location.hash)&&scope.classList.contains('focusTime')){
      if(document.fullscreenElement===scope)document.exitFullscreen()
      focus(false)
    }
  },{signal})
  scope.onkeydown=e=>{
    if(e.target.matches('input,select,textarea,[contenteditable],.grip,.resizeEdge')||e.altKey||$('settingsPanel').open)return
    const ctrl=e.ctrlKey||e.metaKey
    if(ctrl&&e.key.toLowerCase()==='z')$(e.shiftKey?'redoZoom':'undoZoom').click()
    else if(ctrl)return
    else if(e.key==='Escape'&&scope.classList.contains('focusTime'))focus(false)
    else if(['+','='].includes(e.key))$('zoom').click()
    else if(e.key==='-')$('out').click()
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft')move(read().pos+(e.key==='ArrowRight'?1:-1))
    else return
    e.preventDefault()
  }
  function place(key,i){
    const {start,end,time}=read()
    for(const p of plots){
      const el=p[key]
      el.hidden=i==null||i<start||i>end
      if(!el.hidden){
        const ratio=time(end)===time(start)?(i-start)/(end-start||1):(time(i)-time(start))/(time(end)-time(start))
        el.style.left=72+ratio*(p.canvas.clientWidth-84)+'px'
      }
    }
  }
  function hover(i,e){
    place('line',i)
    tip.hidden=i==null
    if(i==null)return
    tip.textContent=[fmt(read().time(i))+' s',...signals().map(s=>s.name+'   '+fmt(s.get(rows[i])))].join('\n')
    tip.style.left=Math.max(4,e.clientX+tip.offsetWidth+20>innerWidth?e.clientX-tip.offsetWidth-14:e.clientX+14)+'px'
    tip.style.top=Math.max(4,Math.min(innerHeight-tip.offsetHeight-6,e.clientY+14))+'px'
  }
  function attach(canvas){
    const marker=text=>{
      const el=document.createElement('span')
      el.className='timeMark mark'+text;el.textContent=text;el.hidden=true
      canvas.after(el)
      return el
    }
    plots.push({canvas,line:marker(''),a:marker('A'),b:marker('B')})
    bind(canvas,{signal,read,move,pause,preview,commit,hover,select:()=>select})
  }
  signal.addEventListener('abort',()=>{
    tip.remove()
    for(const p of plots){p.line.remove();p.a.remove();p.b.remove()}
  })
  function markers(){
    place('a',a);place('b',b)
  }
  function measurement(){
    markers()
    const {time}=read()
    const table=$('measureTable')
    table.hidden=a==null||b==null
    $('clearAB').hidden=a==null&&b==null
    $('pointA').textContent=a==null?'Fijar A':'A · '+fmt(time(a))+' s'
    $('pointB').textContent=b==null?'Fijar B':'B · '+fmt(time(b))+' s'
    $('measureRead').textContent=table.hidden?'Elige dos muestras para medir el cambio.':'Δt  '+fmt(time(b)-time(a))+' s'
    table.replaceChildren()
    if(table.hidden)return
    const grid=document.createElement('table')
    table.append(grid)
    const headers=['Señal','Δ B − A','Pendiente / s','Mín','Máx','Media','Desv. est.','Muestras']
    const add=list=>{
      const row=grid.insertRow()
      list.forEach((value,i)=>{
        const cell=row.insertCell()
        cell.textContent=value
        if(i&&list!==headers)cell.setAttribute('data-label',headers[i])
      })
    }
    add(headers)
    for(const s of signals())add([s.name,...measure(rows,s.get,a,b,time(b)-time(a)).map(fmt)])
  }
  $('pointA').onclick=()=>{pause();a=read().pos;measurement()}
  $('pointB').onclick=()=>{pause();b=read().pos;measurement()}
  $('clearAB').onclick=()=>{a=b=null;measurement()}
  function globalRatio(i){
    const {time,first,last}=read()
    return time(first)===time(last)?(i-first)/(last-first||1):(time(i)-time(first))/(time(last)-time(first))
  }
  function cursor(){
    const {pos}=read()
    $('miniCursor').style.left=pct(globalRatio(pos))
    $('eventBack').disabled=!filtered.length||pos<=filtered[0].at
    $('eventForward').disabled=!filtered.length||pos>=filtered.at(-1).at
  }
  function update(){
    const {start,end,time}=read()
    $('visibleTime').textContent=time(start).toFixed(2)+' – '+time(end).toFixed(2)+' s · '+(end-start+1).toLocaleString('es-MX')+' muestras'
    win.classList.toggle('narrow',(globalRatio(end)-globalRatio(start))*track.clientWidth<45)
    win.style.left=pct(globalRatio(start))
    win.style.right=pct(1-globalRatio(end))
    markers();cursor();hover(null)
  }
  let cache=''
  function draw(){
    const {first,last,time}=read()
    if(groupStart!==first){a=b=null;groupStart=first}
    measurement();update()
    const s=signals()[0],w=track.clientWidth,h=track.clientHeight
    const key=[first,last,w,h,s?.name,$('kind').value].join('|')
    if(!w||cache===key)return
    cache=key
    $('overviewName').textContent='Tramo completo · '+(s?.name||'Tiempo')
    $('miniFirst').textContent=time(first).toFixed(2)+' s'
    $('miniLast').textContent=time(last).toFixed(2)+' s'
    mini.width=w;mini.height=h
    const ctx=mini.getContext('2d')
    if(s){
      const {points,lo,hi}=envelope({rows,source},analysis.cuts,first,last,s.get,i=>globalRatio(i)*(w-1))
      const y=v=>hi===lo?h/2:9+(h-14)*(hi-v)/(hi-lo)
      ctx.strokeStyle=ctx.fillStyle='#83cdd5'
      ctx.beginPath()
      for(const p of points){
        if(p.gap){ctx.moveTo(p.x,y(p.v));ctx.fillRect(p.x,y(p.v),1,1)}
        else ctx.lineTo(p.x,y(p.v))
      }
      ctx.stroke()
    }
    for(const event of filtered)if(event.at>=first&&event.at<=last){
      ctx.fillStyle=({fault:'#ff827e',shift:'#70d9e5',stat:'#efd05e'})[event.kind]||'#b7afff'
      ctx.fillRect(globalRatio(event.at)*(w-3),1,3,6)
    }
  }
  $('kind').addEventListener('change',()=>{filtered=events.filter(fits);draw()},{signal})
  track.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    pause()
    const state=read(),r=win.getBoundingClientRect()
    const edge=e.target===win.firstElementChild?'left':e.target===win.lastElementChild?'right':null
    drag={state,edge,x:e.clientX,id:e.pointerId,outside:e.clientX<r.left||e.clientX>r.right}
    track.setPointerCapture(e.pointerId)
    if(drag.outside&&!edge)track.onpointermove(e)
  }
  track.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const {state,edge,x,outside}=drag
    if(!outside&&Math.abs(e.clientX-x)<3&&!drag.moved)return
    drag.moved=true
    const {first,last,time,index,start,end}=state
    const full=time(last)-time(first),width=track.clientWidth
    const t=time(first)+full*(e.clientX-track.getBoundingClientRect().left)/width
    if(edge==='left')preview(Math.max(first,Math.min(end-1,index(t))),end)
    else if(edge==='right')preview(start,Math.min(last,Math.max(start+1,index(t))))
    else preview(...pan(state,outside?t-(time(start)+time(end))/2:(e.clientX-x)*full/width))
  }
  track.onpointerup=track.onpointercancel=track.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    const {state,x,edge,outside,moved}=drag
    drag=null
    commit()
    if(!moved&&!edge&&!outside&&Math.abs(x-e.clientX)<3&&e.type==='pointerup'){
      const r=(x-track.getBoundingClientRect().left)/track.clientWidth
      move(state.index(state.time(state.first)+r*(state.time(state.last)-state.time(state.first))))
    }
  }
  return {attach,update,draw,cursor,invalidate(){cache=''},signal}
}
