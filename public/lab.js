import {site} from './site.js'
import {FIELD,OVERHANG,center,boundary,occupancy} from './geometry.js'
import {profile,weighted} from './diagnostics.js'
import {historyData} from './history.js'
const $=id=>document.getElementById(id)
const fmt=n=>Number.isFinite(n)?n.toLocaleString('es-MX',{maximumFractionDigits:3}):'—'
const labels={fault:'Registro',data:'Datos',stat:'Extremo',shift:'Cambio'}
function append(el,tag,text){
  const child=document.createElement(tag)
  child.textContent=text
  el.append(child)
  return child
}
export function dashboard(d){
  const p=profile(d),v=d.stats[d.v],volts=weighted(d,d.v,0,d.rows.length-1).mean
  const faults=p.events.filter(e=>e.kind==='fault').length
  $('metrics').replaceChildren()
  for(const [label,value,unit] of [
    ['Duración',p.span,'s'],['Muestras',d.rows.length,''],['Frecuencia',p.rate,'Hz'],['Cobertura',p.coverage,'%'],
    ['Voltaje mín.',v?.min,'V'],['Media temporal',volts,'V'],['Voltaje máx.',v?.max,'V'],['Posición válida',100*p.valid/d.rows.length,'%'],
    ['Ciclo p50',p.p50,'ms'],['Ciclo p95',d.p95,'ms'],['Ciclo p99',p.p99,'ms'],['Avisos fault',p.fault<0?NaN:faults,'']
  ]){
    const item=append($('metrics'),'div',label)
    append(item,'strong',fmt(value)+' '+(Number.isFinite(value)?unit:''))
  }
  $('baseline').replaceChildren()
  const badge=append($('baseline'),'a',p.events.length+' episodios · '+(p.fault<0?'sin columna fault':faults+' avisos del registro')+' ↘')
  badge.href='#timeline'
  badge.className=faults?'fault':'data'
  if(!historyData||!site.historyRuns)return
  append($('baseline'),'b','Histórico · '+site.historyRuns+' sesiones')
  for(const [label,key,x,unit] of [['Ciclo p95','p95',d.p95,'ms'],['Media del hub','volts',volts,'V'],['Cadencia','hz',p.rate,'Hz']]){
    const sorted=historyData[key]
    if(!sorted)continue
    const mid=sorted[1]
    const status=!Number.isFinite(x)?'Sin datos':x<sorted[0]||x>sorted.at(-1)?'Fuera del rango':'En rango'
    const item=append($('baseline'),'span',label+' · '+status+(Number.isFinite(x)?' · Δ '+(x>=mid?'+':'')+fmt(x-mid)+' '+unit:''))
    item.className=status==='En rango'?'ok':status==='Sin datos'?'data':'stat'
  }
}

export function timeline(d,jump){
  const {events}=profile(d)
  const seconds=i=>d.rows[i][d.t]
  const kind=$('kind')
  kind.value='all'
  $('counts').replaceChildren()
  for(const [key,label] of Object.entries(labels)){
    const n=events.filter(e=>e.kind===key).length
    const button=append($('counts'),'button',label+' · '+n)
    button.className=key
    button.disabled=!n
    button.onclick=()=>{kind.value=kind.value===key?'all':key;kind.dispatchEvent(new Event('change'))}
  }
  const rail=$('rail')
  let visible,start,end
  function paint(a,b){
    start=a;end=b
    rail.replaceChildren()
    const duration=seconds(b)-seconds(a)
    const occupied=new Set()
    for(const e of visible){
      if(e.start>b||e.end<a)continue
      const bin=e.kind+Math.floor(500*(seconds(Math.max(a,e.start))-seconds(a))/(duration||1))
      if(occupied.has(bin))continue
      occupied.add(bin)
      const mark=append(rail,'button','')
      mark.className=e.kind
      mark.title=e.title+' · '+fmt(seconds(e.at))+' s'
      mark.setAttribute('aria-label',mark.title)
      mark.tabIndex=-1
      mark.style.left=100*(seconds(Math.max(a,e.start))-seconds(a))/(duration||1)+'%'
      mark.style.width=100*(seconds(Math.min(b,e.end))-seconds(Math.max(a,e.start)))/(duration||1)+'%'
      mark.onclick=()=>jump(e)
    }
    rail.hidden=!rail.childElementCount
    const n=visible.filter(e=>e.start<=b&&e.end>=a).length
    $('incidents').textContent='Incidentes · '+n
    $('incidents').title=n+' en el intervalo y filtro actuales · '+events.length+' en la sesión. Mostrar estados y marcadores.'
    $('incidents').disabled=!events.length&&$('stateTrack').hidden
  }
  kind.onchange=()=>{
    for(const button of $('counts').children)button.setAttribute('aria-pressed',String(button.className===kind.value))
    visible=events.filter(e=>kind.value==='all'||kind.value===e.kind)
    $('eventCount').textContent=visible.length+' de '+events.length+' episodios · Selecciona uno para explorar su contexto.'
    $('eventList').replaceChildren()
    $('eventList').scrollTop=0
    let shown=0
    function page(){
    for(const e of visible.slice(shown,shown+100)){
      const button=append($('eventList'),'button','')
      append(button,'b',labels[e.kind]+' · '+fmt(seconds(e.at))+' s').className=e.kind
      append(button,'span',e.title+(e.detail?' · '+e.detail:''))
      append(button,'small','Fila '+(d.source[e.at]+2)+' · '+fmt(seconds(e.end)-seconds(e.start))+' s · '+e.count+' observ.')
      button.onclick=()=>jump(e)
    }
    shown+=100
    if(shown<visible.length){
      const more=append($('eventList'),'button','Mostrar más episodios')
      more.onclick=()=>{more.remove();page()}
    }
    }
    page()
    if(start!==undefined)paint(start,end)
  }
  kind.onchange()
  return paint
}

export const palette=['#5148af','#1677d9','#12d7cd','#ffdf52','#ff6839','#fff4de']
export const differencePalette=['#43e2ff','#3085cc','#292f3d','#da8436','#ffe27b']

export function heatImage(cells,linear=false,delta=false){
  const peak=delta?Math.max(...cells.map(Math.abs)):Math.max(...cells)
  const image=document.createElement('canvas')
  const side=Math.sqrt(cells.length)
  image.width=image.height=side
  const ctx=image.getContext('2d')
  const colors=delta?differencePalette:palette
  const pixels=ctx.createImageData(side,side)
  const log=Math.log1p(peak*100)
  const rgb=colors.map(color=>[1,3,5].map(k=>parseInt(color.slice(k,k+2),16)))
  cells.forEach((value,i)=>{
    if(!value)return
    const intensity=delta?Math.sqrt(Math.abs(value)/peak):linear?value/peak:Math.log1p(value*100)/log
    const fraction=delta?(1+Math.sign(value)*intensity)/2:intensity
    const x=fraction*(rgb.length-1),a=Math.min(Math.floor(x),rgb.length-2)
    const color=rgb[a].map((v,k)=>v+(rgb[a+1][k]-v)*(x-a))
    pixels.data.set([...color,delta?Math.min(255,75+440*intensity):175+80*intensity],i*4)
  })
  ctx.putImageData(pixels,0,0)
  return {peak,image,log,colors}
}
const maps=new WeakMap()
function heatMap(c,track,canvas){
  let heatCache=maps.get(canvas)
  const multi=canvas.id==='multiField'
  const ticks=$(multi?'multiTicks':'ticks'),read=$(multi?'multiRead':'heatRead')
  const scale=$(multi?'multiScale':'scale')
  const {points,from,to}=track
  if(heatCache?.points!==points||heatCache.from!==from||heatCache.to!==to){
    const cells=occupancy(track)
    const {peak,image,log}=heatImage(cells)
    heatCache={points,from,to,image}
    maps.set(canvas,heatCache)
    ticks.replaceChildren()
    for(const f of [0,.25,.5,.75,1])append(ticks,'small',fmt(Math.expm1(log*f)/100)+' s')
    read.textContent=peak?'Máx. '+fmt(peak)+' s':'Sin tiempo medible'
    canvas.onpointerdown=event=>{
      if(scale.hidden)return
      const x=Math.floor(event.offsetX*48/canvas.clientWidth)
      const y=47-Math.floor(event.offsetY*48/canvas.clientHeight)
      read.textContent=fmt(cells[y*48+x])+' s en esta celda'
    }
  }
  c.save()
  c.fillStyle='rgba(5,9,19,.36)';c.fillRect(0,0,FIELD,FIELD)
  c.imageSmoothingEnabled=true
  c.drawImage(heatCache.image,-OVERHANG,-OVERHANG,144,144)
  c.restore()
}

function chassis(c,point,color,id,robot=site.robot){
  const {length:LENGTH,width:WIDTH}=robot
  const [x,y,heading]=center(point)
  if(x<0||y<0||x>FIELD||y>FIELD)return
  c.save()
  c.translate(x,y);c.rotate(heading*Math.PI/180)
  c.fillStyle='#101722ed';c.strokeStyle='#07090e';c.lineWidth=1.8
  c.fillRect(-LENGTH/2,-WIDTH/2,LENGTH,WIDTH)
  c.strokeRect(-LENGTH/2,-WIDTH/2,LENGTH,WIDTH)
  c.strokeStyle=color;c.lineWidth=.85
  c.strokeRect(-LENGTH/2,-WIDTH/2,LENGTH,WIDTH)
  c.fillStyle=color
  c.fillRect(LENGTH/2-1.2,-WIDTH/2,1.2,WIDTH)
  c.beginPath();c.moveTo(5,0);c.lineTo(0,3.6);c.lineTo(1.4,0);c.lineTo(0,-3.6);c.closePath();c.fill()
  c.translate(-3,0);c.rotate(-heading*Math.PI/180);c.scale(1,-1)
  c.font='bold 5px monospace';c.textAlign='center';c.textBaseline='middle'
  c.fillText(id||site.initials,0,0,5.6)
  c.restore()
}

export function field(canvas,tracks,heat=false){
  const size=canvas.clientWidth
  if(!size)return
  const dpi=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.floor(size*dpi)||canvas.height!==canvas.width)canvas.width=canvas.height=size*dpi
  const c=canvas.getContext('2d')
  c.resetTransform()
  c.clearRect(0,0,canvas.width,canvas.height)
  c.save()
  // Image covers six full tiles. Coordinate zero is inside the perimeter.
  c.scale(canvas.width/144,canvas.height/144)
  c.translate(OVERHANG,144-OVERHANG);c.scale(1,-1)
  c.beginPath();c.rect(0,0,FIELD,FIELD);c.clip()
  c.lineJoin='round';c.lineCap='round'
  for(const track of tracks){
    const {points,cuts,from,to,color,index=0}=track
    if(heat){heatMap(c,track,canvas);continue}
    c.save()
    c.setLineDash([[],[4,1.7],[1,1.7],[6,2,1,2],[2.5,1]][index])
    function path(start,end,opacity,width){
      let linked=false
      c.beginPath()
      for(let i=start;i<=end;i++){
        if(!points[i]){linked=false;continue}
        const [x,y]=center(points[i])
        if(!linked||cuts.has(i))c.moveTo(x,y)
        else c.lineTo(x,y)
        linked=true
      }
      c.globalAlpha=opacity
      c.lineWidth=width+.57;c.strokeStyle='rgba(5,10,16,.7)';c.stroke()
      c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    if(track.showProgress){
      path(track.marker,to,.72,.6)
      path(from,track.marker,1,1.14)
    }else path(from,to,1,.78)
    c.restore()
  }
  for(const {reference,robot} of tracks){
    if(!reference)continue
    c.save()
    c.globalAlpha=.68
    c.setLineDash([1.5,.9])
    chassis(c,reference,'#8cecf3','R',robot)
    c.restore()
  }
  for(const {zone} of tracks){
    if(!zone)continue
    const dim=144/zone.size
    const x=zone.cell%dim*zone.size-OVERHANG,y=Math.floor(zone.cell/dim)*zone.size-OVERHANG
    c.fillStyle='#ffe26038';c.fillRect(x,y,zone.size,zone.size)
    c.strokeStyle='#fff4aa';c.lineWidth=.55;c.strokeRect(x,y,zone.size,zone.size)
  }
  for(const {points,to,marker=to,hideMarker,color,id,robot} of tracks){
    if(!hideMarker&&points[marker])chassis(c,points[marker],color,id,robot)
  }
  c.restore()
}

export function replay(d,get,move,refreshPlots){
  const p=profile(d),canvas=$('field')
  maps.delete(canvas);canvas.onpointerdown=null
  const button=$('play')
  const repeat=$('repeat')
  repeat.setAttribute('aria-pressed','false')
  repeat.onclick=()=>repeat.setAttribute('aria-pressed',String(repeat.getAttribute('aria-pressed')!=='true'))
  const time=i=>d.rows[i][d.t]
  let token=0,playing=false,lastDraw=0
  function pause(){
    cancelAnimationFrame(token)
    playing=false
    button.textContent='Reproducir'
  }
  function draw(force=false){
    if($('replay').hidden||(!force&&playing&&performance.now()-lastDraw<45))return
    lastDraw=performance.now()
    const {pos,start,end,zone,reference}=get(),pt=p.points[pos]&&center(p.points[pos])
    const heat=$('layer').value==='heat'&&p.valid>0
    $('scale').hidden=!heat
    const mode=$('layer').value
    let from=start
    if(mode==='trail'){
      from=pos
      while(from>start&&time(from-1)>=time(pos)-3&&!p.cuts.has(from))from--
    }
    field(canvas,[{...p,zone,reference:p.points[reference],rows:d.rows,t:d.t,from,to:heat||mode==='route'?end:pos,marker:pos,showProgress:mode==='route',color:'#ecd061'}],heat)
    const limit=boundary(p.points[pos],p.robot)
    $('firstPose').hidden=!!pt||!p.valid
    $('pose').textContent=pt?'X '+pt[0].toFixed(2)+' in     Y '+pt[1].toFixed(2)+' in     Rumbo '+pt[2].toFixed(2)+'°':'Sin posición en este instante'
    $('limitNote').textContent=limit?.outside?'Centro fuera de campo':limit?.excess>=.01?'Chasis fuera '+limit.excess.toFixed(2)+' in':''
  }
  $('poseNote').textContent=p.valid?'Centro del chasis · '+p.robot.width+' × '+p.robot.length+' in. La flecha y la barra dorada marcan el frente.':'Este archivo no contiene posiciones completas. Puedes reproducir las señales.'
  canvas.hidden=$('layer').disabled=!p.valid
  $('expand').hidden=!p.valid
  $('scope').classList.remove('wide')
  $('expand').textContent='Ampliar campo'
  $('expand').setAttribute('aria-pressed','false')
  $('expand').onclick=()=>{
    const wide=$('scope').classList.toggle('wide')
    $('expand').textContent=wide?'Ver gráficas':'Ampliar campo'
    $('expand').setAttribute('aria-pressed',String(wide))
    draw(true)
    if(!wide)refreshPlots()
    $('replay').scrollIntoView({block:'start'})
  }
  $('layer').value='route'
  $('layer').onchange=()=>{canvas.onpointerdown=null;maps.delete(canvas);draw(true)}
  button.onclick=()=>{
    if(playing){pause();return}
    const {start,end,pos}=get()
    if(start===end)return
    if(pos===end)move(start)
    playing=true;button.textContent='Pausar'
    let last=performance.now(),clock=time(get().pos)
    function frame(now){
      clock+=Math.max(0,now-last)*Number($('speed').value)/1000
      last=now
      let i=get().pos
      while(i<end&&time(i+1)<=clock)i++
      if(i!==get().pos)move(i)
      if(i>=end&&repeat.getAttribute('aria-pressed')==='true'&&time(end)>time(start)){
        move(start);clock=time(start);token=requestAnimationFrame(frame)
      }else if(i>=end){pause();draw(true)}
      else token=requestAnimationFrame(frame)
    }
    token=requestAnimationFrame(frame)
  }
  return {pause,draw}
}
