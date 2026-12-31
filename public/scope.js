import {zoneCenter,zoneSizes,zoneStays} from './geometry.js'
import {instrument} from './instrument.js'
import {brush,histogram,intervalRows} from './interval.js'
import {subsystemView} from './configure.js'
import {wpilog} from './wpilog.js'
import {grouped,presets,distanceIndex,deltaRead,routeSample,stateTrack} from './studio.js'
import {profile} from './diagnostics.js'
import {timeline,replay} from './lab.js'
import {fields,nearest,summarize} from './data.js'
const $=id=>document.getElementById(id)
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(6)):'—'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))

export function show(data,download,params){
  const {rows,t,stats,groups,lines,source}=data
  const channels=stats.filter(s=>s.count&&s.i!==t)
  if(!channels.length)channels.push(stats[t])
  const group=$('group'),slider=$('cursor')
  group.replaceChildren()
  groups.forEach(({label,start,end},i)=>{
    group.add(new Option((label?'Ensayo '+label:'Tramo '+(i+1))+' · '+(end-start+1)+' muestras',i))
  })
  let start,end,pos,first,last
  const time=i=>rows[i][t]
  const fraction=i=>time(end)===time(start)?(i-start)/(end-start||1):(time(i)-time(start))/(time(end)-time(start))
  const analysis=profile(data),{cuts}=analysis
  const history=[]
  const distances=distanceIndex(analysis.points,cuts)
  const states=stateTrack(data,analysis,move)
  let reference=null,mode,controller
  $('logStatus').textContent=''
  $('layer').value='trace'
  $('field').onclick=e=>{
    const layer=$('layer').value
    if(layer==='heat')return
    let begin=start
    if(layer==='trail'){
      begin=pos
      while(begin>start&&time(begin-1)>=time(pos)-3&&!cuts.has(begin))begin--
    }
    const next=routeSample(analysis.points,begin,layer==='route'?end:pos,pos,e.offsetX/e.currentTarget.clientWidth,e.offsetY/e.currentTarget.clientHeight)
    if(next>=0)move(next)
  }
  const cell=params?.get('cell')
  const size=Number(params?.get('size')??3)
  const zone=cell&&/^\d+$/.test(cell)&&zoneSizes.includes(size)&&Number(cell)<(144/size)**2?{cell:Number(cell),size}:null
  const omit=params?.get('omit')==='1'
  const stays=zone?zoneStays(data,analysis,zone.cell,omit,zone.size):[]
  const longest=stays.reduce((best,s,i)=>s.seconds>stays[best].seconds?i:best,0)
  let visit=longest,showZone=stays.length>0
  $('stayPanel').hidden=!showZone
  const mapState={}
  if(showZone){
    for(const key of ['map','pool','side','a','b'])if(params.has(key))mapState[key]=params.get(key)
    const back=new URLSearchParams({...mapState,map:mapState.map||'seconds',zone:zone.cell,size,omit:Number(omit)})
    $('stayMap').href='?'+back+'#heatmap'
  }
  const player=replay(data,()=>({pos,start,end,reference,zone:showZone?zone:null}),i=>move(i,true),()=>plots.forEach(p=>{p.draw();p.mark()}))
  if(['route','trail','heat'].includes(params?.get('view')))$('layer').value=params.get('view')
  const at=ratio=>time(start)===time(end)?Math.round(start+ratio*(end-start)):
    nearest(rows,t,start,end,time(start)+ratio*(time(end)-time(start)))
  const rail=timeline(data,event=>{
    const k=groups.findIndex(g=>g.start<=event.at&&g.end>=event.at)
    history.length=0
    if(Number(group.value)!==k)reference=null
    group.value=k
    first=groups[k].start
    last=groups[k].end
    pos=event.at
    start=Math.max(first,event.start)
    end=Math.min(last,event.end)
    while(start>first&&time(start)>time(event.start)-2)start--
    while(end<last&&time(end)<time(event.end)+2)end++
    render()
    $('play').focus({preventScroll:true})
    $('scope').scrollIntoView()
  })
  $('plots').replaceChildren()
  const plots=channels.slice(0,2).map((_,k)=>{
    const box=document.createElement('div')
    box.className='plot'
    box.style.setProperty('--signal',k?'#70d9e5':'#e7c952')
    box.innerHTML='<div class="bar"><select></select><strong></strong></div><div class="graph"><canvas></canvas><i></i></div><div class="tools"><button></button><button></button><small></small></div>'
    $('plots').append(box)
    const find=q=>box.querySelector(q)
    const select=find('select'),canvas=find('canvas'),[low,high]=box.querySelectorAll('button')
    select.setAttribute('aria-label','Canal '+(k+1))
    grouped(select,channels.map(s=>[s.name,s.i]),data.layout)
    const preferred=channels.find(s=>s.name===(k?'loop_ms':'hub_v'))||channels[k]
    const prior=box.previousElementSibling?.querySelector('select').value
    select.value=String(preferred.i)===prior?channels.find(s=>String(s.i)!==prior).i:preferred.i
    select.onchange=render
    const indicator=document.createElement('span')
    indicator.className='pinned'
    indicator.hidden=true
    canvas.after(indicator)
    const histogramView=histogram(box,move)
    brush(canvas,at,move,applyRange,player.pause)
    function draw(){
      const i=Number(select.value),s=summarize(rows,i,start,end,stats[i].name)
      histogramView(rows,i,start,end,stats[i].name)
      low.textContent='Mín '+fmt(s.min)
      high.textContent='Máx '+fmt(s.max)
      low.disabled=high.disabled=!s.count
      low.onclick=()=>move(s.low)
      high.onclick=()=>move(s.high)
      find('small').textContent=(stats[i].name==='heading_deg'?'Media circular ':'Media ')+fmt(s.mean)+' · Sin dato '+s.missing
      const w=canvas.clientWidth,h=canvas.clientHeight,d=window.devicePixelRatio||1
      canvas.width=w*d;canvas.height=h*d
      const ctx=canvas.getContext('2d')
      ctx.scale(d,d)
      ctx.fillStyle='#bec3c8';ctx.font='11px monospace'
      canvas.setAttribute('aria-label',stats[i].name+' por tiempo en segundos')
      if(!s.count){ctx.fillText('Sin datos en este intervalo',8,30);return}
      const x=j=>72+fraction(j)*(w-84)
      const y=n=>14+(s.max===s.min ? 0.5 : (s.max-n)/(s.max-s.min))*(h-42)
      for(let j=0;j<=4;j++){
        if(s.min===s.max&&j!==2)continue
        const value=s.min+(s.max-s.min)*j/4
        ctx.fillText(fmt(value),0,y(value)+4,66)
        ctx.fillRect(72,y(value),w-84,.4)
      }
      const ticks=w<450?2:5
      for(let j=0;j<=ticks;j++){
        ctx.textAlign=j===ticks?'right':j===0?'left':'center'
        ctx.fillText(fmt(time(start)+(time(end)-time(start))*j/ticks)+' s',72+j*(w-84)/ticks,h-5,(w-84)/ticks)
      }
      ctx.strokeStyle=ctx.fillStyle=box.style.getPropertyValue('--signal')
      ctx.lineWidth=1.5;ctx.beginPath()
      let connected=false
      for(let j=start;j<=end;j++){
        const value=rows[j][i]
        if(!Number.isFinite(value)){connected=false;continue}
        const px=x(j),py=y(value)
        if(!connected||cuts.has(j)||source[j]!==source[j-1]+1){
          ctx.moveTo(px,py);ctx.fillRect(px-1.5,py-1.5,3,3)
        }else ctx.lineTo(px,py)
        connected=true
      }
      ctx.stroke()
    }
    function mark(){
      find('strong').textContent=fmt(rows[pos][Number(select.value)])
      indicator.hidden=reference===null||reference<start||reference>end
      if(!indicator.hidden)indicator.style.left=(72+fraction(reference)*(canvas.clientWidth-84))+'px'
      find('i').style.left=(72+fraction(pos)*(canvas.clientWidth-84))+'px'
    }
    return {draw,mark,select}
  })
  const syncPreset=presets(plots,render)
  const updateValues=subsystemView(data,plots,render)
  const {bounds,robot}=analysis
  $('profileTag').textContent=(data.layout?.name||'Perfil')+' · Configurar'
  $('boundInfo').hidden=!analysis.valid
  $('boundRead').textContent='Centro fuera · '+bounds.outside+'   /   Solo borde del chasis · '+bounds.edges+'   /   '+analysis.valid+' posiciones'
  $('boundGeometry').textContent=(data.robot?'Geometría del perfil':'Geometría del equipo')+' · '+robot.width+' × '+robot.length+' in · '+
    (analysis.hasCenter||(!robot.pivotMm&&!robot.leftMm)?'Pose del centro':'Corrección de origen aplicada')
  $('boundJump').hidden=bounds.worst===null
  $('boundJump').textContent='Mayor cruce · '+fmt(bounds.max)+' in ↗'
  $('boundJump').onclick=()=>{
    const g=groups.findIndex(g=>g.start<=bounds.worst&&bounds.worst<=g.end)
    if(g!==Number(group.value)){group.value=g;group.onchange()}
    if(bounds.worst<start||bounds.worst>end)applyRange(first,last)
    move(bounds.worst)
    $('replay').scrollIntoView()
  }
  const columns=()=>mode==='control'?controller.columns():plots.map(p=>Number(p.select.value))
  $('pin').onclick=()=>{reference=pos;move(pos)}
  $('unpin').onclick=()=>{reference=null;move(pos)}
  $('wpilog').onclick=()=>{
    player.pause()
    try{
      const state=$('discrete').value
      const blob=wpilog(data,analysis,start,end,columns(),state===''?null:Number(state))
      download(blob,'telemetria-'+(source[start]+2)+'-'+(source[end]+2)+'.wpilog')
      $('logStatus').textContent=(end-start+1)+' muestras · '+(blob.size/1024).toFixed(1)+' KiB'
    }catch(e){$('logStatus').textContent=e.message}
  }
  function inspect(){
    if(!$('inspect').open)return
    const raw=fields(lines[source[pos]])
    $('values').replaceChildren()
    for(const {i,name} of stats){
      if(!name.toLowerCase().includes($('filter').value.toLowerCase()))continue
      const row=$('values').insertRow()
      row.insertCell().textContent=data.original[i]
      row.insertCell().textContent=raw[i]||'—'
    }
  }
  function move(index,playing=false){
    if(!playing)player.pause()
    pos=clamp(index,start,end)
    slider.value=pos
    $('stamp').textContent=fmt(time(pos))+' s · Fila '+(source[pos]+2)
    $('play').disabled=start===end
    $('prev').disabled=pos===start
    $('next').disabled=pos===end
    if(mode==='control')controller.mark(pos,fraction(pos))
    else plots.forEach(p=>p.mark())
    states.mark(pos)
    updateValues(pos)
    $('unpin').hidden=reference===null
    $('pin').textContent=reference===null?'Fijar referencia':'Mover referencia'
    if(mode!=='control')$('pinRead').textContent=reference===null?'Fija un instante y mueve el cursor para medir el cambio.':
      'R '+fmt(time(reference))+' s   ·   '+deltaRead(data,columns(),distances,reference,pos)
    player.draw()
    inspect()
  }
  function note(){
    if(!showZone)return
    const s=stays[visit]
    const [x,y]=zoneCenter(zone.cell,size)
    $('zoneLabel').textContent='Zona de '+size+' in · X '+x+' · Y '+y+' · Visita '+(visit+1)+' de '+stays.length
    $('stayNote').textContent=(visit===longest?'Más larga · ':'')+fmt(s.seconds)+' s · Filas '+(source[s.begin]+2)+' a '+(source[s.end]+2)
    $('stayPrev').disabled=visit===0
    $('stayNext').disabled=visit===stays.length-1
  }
  function render(){
    $('rangeError').textContent=''
    $('rangeFrom').value=+time(start).toFixed(6)
    $('rangeTo').value=+time(end).toFixed(6)
    $('undoZoom').disabled=!history.length
    syncPreset()
    $('logStatus').textContent=''
    note()
    states.draw(start,end)
    rail(start,end)
    slider.min=start;slider.max=end
    $('period').textContent=fmt(time(start))+' – '+fmt(time(end))+' s · '+(end-start+1)+' muestras visibles'
    $('zoom').disabled=end-start<=1
    $('out').disabled=start===first&&end===last
    if(mode==='control')controller.draw(start,end)
    else plots.forEach(p=>p.draw())
    move(pos)
  }
  function applyRange(a,b){
    if(a===start&&b===end){$('rangeError').textContent='';return}
    history.push({start,end,pos})
    if(history.length>30)history.shift()
    start=a;end=b
    if(pos<start||pos>end)pos=start
    render()
  }
  $('undoZoom').onclick=()=>{
    if(!history.length)return
    const before=history.pop()
    start=before.start;end=before.end;pos=before.pos
    render()
  }
  $('rangeForm').onsubmit=e=>{
    e.preventDefault()
    const pair=intervalRows(rows,t,first,last,$('rangeFrom').valueAsNumber,$('rangeTo').valueAsNumber)
    if(!pair){$('rangeError').textContent='Elige un rango con al menos dos muestras en el tramo actual.';return}
    applyRange(...pair)
  }
  function zoom(scale){
    if(last===first)return
    const span=clamp(Math.round((end-start)*scale),1,last-first)
    const a=clamp(pos-Math.floor(span/2),first,last-span)
    applyRange(a,a+span)
  }
  group.onchange=()=>{
    reference=null
    history.length=0
    const g=groups[group.value]
    first=start=pos=g.start
    last=end=g.end
    render()
  }
  $('reset').onclick=()=>applyRange(first,last)
  $('zoom').onclick=()=>zoom(.5)
  $('out').onclick=()=>zoom(2)
  $('prev').onclick=()=>move(pos-1)
  $('next').onclick=()=>move(pos+1)
  slider.oninput=()=>move(Number(slider.value))
  $('filter').oninput=$('inspect').ontoggle=inspect
  $('clip').onclick=()=>{
    const csv=[data.original.map(name=>'"'+name.replaceAll('"','""')+'"').join(','),...source.slice(start,end+1).map(i=>lines[i])]
    download(new Blob([csv.join('\r\n')],{type:'text/csv'}),'filas-'+(source[start]+2)+'-'+(source[end]+2)+'.csv')
  }
  function setMode(next){
    if(next==='scope'&&!analysis.valid)next='charts'
    if(mode===next)return
    mode=next
    const pid=mode==='control'
    $('scope').classList.remove('wide')
    $('expand').textContent='Ampliar campo'
    $('expand').setAttribute('aria-pressed','false')
    $('scope').classList.toggle('chartsOnly',mode==='charts')
    $('scopeTitle').textContent=pid?'PID / Feedforward':mode==='charts'?'Gráficas':'Replay y señales'
    $('plotTools').hidden=$('pinBar').hidden=$('replayWorkspace').hidden=pid
    $('replay').hidden=mode!=='scope'
    $('fieldMode').hidden=!analysis.valid
    $('control').hidden=!pid
    for(const a of $('modeBar').querySelectorAll('a')){
      if(a.hash==='#'+mode)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    if(pid&&!controller)controller=instrument(data,cuts,params,{at,move,zoom:applyRange,pause:player.pause,refresh:redraw})
  }
  function redraw(){
    if(!$('scope').clientWidth)return
    states.draw(start,end)
    states.mark(pos)
    if(mode==='control'){
      controller.draw(start,end)
      controller.mark(pos,fraction(pos))
    }else{
      plots.forEach(p=>{p.draw();p.mark()})
      player.draw(true)
    }
  }
  window.onbeforeprint=window.onafterprint=window.onresize=redraw
  function goVisit(index){
    visit=clamp(index,0,stays.length-1)
    const stay=stays[visit]
    group.value=groups.findIndex(g=>g.start<=stay.begin&&g.end>=stay.begin)
    const g=groups[group.value]
    if(first!==g.start)reference=null
    first=g.start;last=g.end
    pos=nearest(rows,t,stay.begin,stay.end,time(stay.begin)+stay.seconds/2)
    start=stay.begin;end=stay.end
    while(start>first&&time(start)>time(stay.begin)-3)start--
    while(end<last&&time(end)<time(stay.end)+3)end++
    history.length=0
    render()
  }
  $('stayPrev').onclick=()=>goVisit(visit-1)
  $('stayNext').onclick=()=>goVisit(visit+1)
  $('stayView').onclick=()=>goVisit(visit)
  $('stayLongest').onclick=()=>goVisit(longest)
  $('stayClose').onclick=()=>{showZone=false;$('stayPanel').hidden=true;player.draw(true)}
  const initial=params?.get('panel')
  setMode(['charts','control'].includes(initial)?initial:'scope')
  const row=source.indexOf(Number(params?.get('row'))-2)
  if(showZone&&row<0)goVisit(longest)
  else if(row>=0){
    group.value=groups.findIndex(g=>g.start<=row&&g.end>=row)
    const g=groups[group.value]
    first=g.start;last=g.end;pos=row
    const a=source.indexOf(Number(params.get('from'))-2),b=source.indexOf(Number(params.get('to'))-2)
    start=a>=first&&a<=row?a:first
    end=b>=row&&b<=last?b:last
    if(showZone&&stays[Number(params.get('visit'))]&&params.has('visit'))visit=Number(params.get('visit'))
    plots.forEach(({select},i)=>{
      const match=channels.find(s=>s.name===params.get('c'+i))
      if(match)select.value=match.i
    })
    const pinned=source.indexOf(Number(params.get('ref'))-2)
    if(pinned>=first&&pinned<=last)reference=pinned
    if([...$('discrete').options].some(o=>o.text===params.get('state')))
      $('discrete').value=stats.find(s=>s.name===params.get('state')).i
    render()
  }else group.onchange()
  return {pause:player.pause,redraw,setMode,mode:()=>mode,state:()=>({
    panel:mode,...(mode==='control'?controller.state():{}),
    ...(reference===null?{}:{ref:source[reference]+2}),
    ...($('discrete').value?{state:$('discrete').selectedOptions[0].text}:{}),
    ...(showZone?{...mapState,visit,cell:zone.cell,zone:zone.cell,size,omit:Number(omit)}:{}),
    row:source[pos]+2,from:source[start]+2,to:source[end]+2,view:$('layer').value,
    ...Object.fromEntries(plots.map(({select},i)=>['c'+i,stats[select.value].name]))
  })}
}
