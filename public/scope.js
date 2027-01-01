import {initialView,recommend,restoreChannels} from './recommendations.js'
import {desk,label,unit} from './desk.js'
import {zoneCenter,zoneSizes,zoneStays} from './geometry.js'
import {instrument} from './instrument.js'
import * as plot from './plot.js'
import {navigation} from './navigation.js'
import {zoom as windowZoom} from './gestures.js'
import {histogram,intervalRows} from './interval.js'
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
  const plan=recommend(data)
  const channels=stats.filter(s=>s.count&&s.i!==t)
  if(!channels.length)channels.push(stats[t])
  const group=$('group'),slider=$('cursor')
  group.hidden=groups.length===1
  group.replaceChildren()
  groups.forEach(({label,start,end},i)=>{
    group.add(new Option((label?'Ensayo '+label:'Tramo '+(i+1))+' · '+(end-start+1)+' muestras',i))
  })
  let start,end,pos,first,last
  const time=i=>rows[i][t]
  const fraction=i=>time(end)===time(start)?(i-start)/(end-start||1):(time(i)-time(start))/(time(end)-time(start))
  const analysis=profile(data),{cuts}=analysis
  const history=[],future=[]
  let before,frame
  function clearHistory(){
    history.length=future.length=0
    before=null
    cancelAnimationFrame(frame)
    frame=null
  }
  const distances=distanceIndex(analysis.points,cuts)
  const states=stateTrack(data,analysis,move)
  let reference=null,mode,controller
  $('logStatus').textContent=''
  const readValue=value=>Number.isFinite(value)?(Math.abs(value)<.005?0:value).toFixed(2):'—'
  const health=plan.health.map(name=>stats.find(s=>s.name===name))
  $('health').hidden=!health.length
  $('healthCaption').textContent=health.length>1?'Hub y ciclo · al cursor':health[0]?.name==='hub_v'?'Hub · al cursor':'Ciclo · al cursor'
  $('markers').hidden=true
  $('incidents').setAttribute('aria-expanded','false')
  $('incidents').onclick=()=>{
    $('markers').hidden=!$('markers').hidden
    $('incidents').setAttribute('aria-expanded',String(!$('markers').hidden))
    redraw()
  }
  const firstValid=(a,b)=>{
    for(let i=a;i<=b;i++)if(analysis.points[i])return i
    return -1
  }
  $('firstPose').onclick=()=>{
    const i=firstValid(first,last)
    if(i<0)return
    if(i<start||i>end)applyRange(first,last)
    move(i)
    $('prev').focus()
  }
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
  const player=replay(data,()=>({pos,start,end,reference,zone:showZone?zone:null}),i=>move(i,true),()=>ui.used().forEach(p=>{p.draw();p.mark()}))
  if(['trace','route','trail','heat'].includes(params?.get('view')))$('layer').value=params.get('view')
  function jump(event){
    const k=groups.findIndex(g=>g.start<=event.at&&g.end>=event.at)
    clearHistory()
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
    if(!document.body.classList.contains('working'))location.hash=mode
    $('play').focus({preventScroll:true})
    $('scope').scrollIntoView()
  }
  const rail=timeline(data,jump)
  const read=()=>({first,last,start,end,pos,time,index:seconds=>nearest(rows,t,first,last,seconds)})
  function signals(){
    if(mode==='control')return controller.signals()
    return ui.visible().flatMap(p=>p.view.signals())
  }
  const nav=navigation({rows,source,analysis,read,move,pause:player.pause,preview,commit,signals,jump})
  nav.signal.addEventListener('abort',clearHistory)
  $('plotSettings').replaceChildren()
  $('plots').replaceChildren()
  $('channelStats').replaceChildren()
  const requested=channels.slice(0,4).map((_,i)=>params?.get('c'+i))
  const restored=restoreChannels(channels.map(s=>s.name),plan.order,requested)
  const plots=channels.slice(0,4).map((_,k)=>{
    const box=document.createElement('div')
    box.className='plot'
    box.style.setProperty('--signal',k?'#70d9e5':'#e7c952')
    box.innerHTML='<div class="bar"><select></select><strong></strong></div><div class="graph"><canvas></canvas><i></i></div><div class="tools"><button></button><button></button><small></small></div>'
    $('plots').append(box)
    const find=q=>box.querySelector(q)
    const select=find('select'),canvas=find('canvas'),[low,high]=box.querySelectorAll('button')
    select.setAttribute('aria-label','Canal '+(k+1))
    grouped(select,channels.map(s=>[s.name,s.i]),data.layout)
    for(const o of select.options){
      o.title=o.text
      o.text=label(o.title)
    }
    select.value=channels.find(s=>s.name===restored.channels[k]).i
    const indicator=document.createElement('span')
    indicator.className='pinned'
    indicator.hidden=true
    canvas.after(indicator)
    const enlarge=document.createElement('button')
    enlarge.className='maximize'
    const card=document.createElement('section'),title=document.createElement('b'),mean=find('small')
    card.className='statCard'
    card.style.setProperty('--signal',['#efce60','#70d9e5','#ff9882','#b9a6ff'][k])
    card.append(title,low.parentElement)
    $('channelStats').append(card)
    const histogramView=histogram(card,move)
    nav.attach(canvas)
    const view=plot.view(canvas,'Canal '+(k+1),k,redraw)
    find('.bar').append(enlarge)
    function draw(preview=false){
      const i=Number(select.value),name=stats[i].name
      if(!preview){
        const s=summarize(rows,i,start,end,name)
        histogramView(rows,i,start,end,name)
        low.textContent='Mín '+fmt(s.min)
        high.textContent='Máx '+fmt(s.max)
        low.disabled=high.disabled=!s.count
        low.onclick=()=>move(s.low)
        high.onclick=()=>move(s.high)
        title.textContent=label(name);title.title=name
        let n=0,avg=0,m2=0
        for(let j=start;j<=end;j++){
          const v=rows[j][i]
          if(!Number.isFinite(v))continue
          const delta=v-avg
          avg+=delta/++n
          m2+=delta*(v-avg)
        }
        mean.textContent=(name==='heading_deg'?'Media circular ':'Media ')+fmt(s.mean)+' · σ '+fmt(Math.sqrt(m2/n))+' · Sin dato '+s.missing
        canvas.setAttribute('aria-label',name+' por tiempo en segundos')
      }
      const list=k===0&&ui.layout()==='overlay'?ui.used():[plots[k]]
      view.draw(list.map(p=>{
        const col=Number(p.select.value)
        return {name:stats[col].name,color:p.box.style.getPropertyValue('--signal'),get:row=>row[col]}
      }),data,cuts,start,end)
    }

    function mark(){
      view.mark(rows[pos],fraction(pos))
      const value=rows[pos][Number(select.value)]
      find('strong').textContent=readValue(value)+' '+unit(stats[select.value].name)
      find('strong').title=Number.isFinite(value)?String(value):''
      indicator.hidden=reference===null||reference<start||reference>end
      if(!indicator.hidden)indicator.style.left=(72+fraction(reference)*(canvas.clientWidth-84))+'px'
      find('i').style.left=(72+fraction(pos)*(canvas.clientWidth-84))+'px'
    }
    return {draw,mark,select,canvas,box,card,view,enlarge}
  })
  const ui=desk({plots,data,channels,render,redraw,signal:nav.signal,params,plan})
  const syncPreset=presets(plots.slice(0,2),ui.selectPair,plan.control)
  const picker=$('chartProfile')
  picker.replaceChildren(new Option(plan.title+' · Automático','auto'))
  const profiles={motion:plan.motion,control:plan.control,health:plan.health}
  for(const [key,title] of [['motion','Movimiento'],['control','Control (PID / FF)'],['health','Diagnóstico']]){
    if(profiles[key].length)picker.add(new Option(title,key))
  }
  picker.add(new Option('Personalizado','custom'))
  picker.lastChild.disabled=true
  let chosen=requested.some(Boolean)?'custom':'auto'
  const graphMode=analysis.valid?'scope':'charts'
  function syncProfile(){
    const names=chosen==='auto'?plan.selected:profiles[chosen]
    const matches=names?.every((name,i)=>stats[plots[i].select.value].name===name)
    const autoControl=plan.mode==='control'&&chosen==='auto'
    picker.value=mode==='control'?(autoControl?'auto':plan.control.length?'control':'custom'):
      matches&&!autoControl?chosen:'custom'
  }
  picker.onchange=()=>{
    chosen=picker.value
    const next=chosen==='auto'?plan.mode:chosen==='control'?'control':chosen==='health'?'charts':graphMode
    if(next!=='control')ui.selectPair(chosen==='auto'?plan.selected:profiles[chosen])
    if(location.hash!=='#'+next)location.hash=next
    else redraw()
  }
  const updateValues=subsystemView(data,plots.slice(0,2),render)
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
  const columns=()=>mode==='control'?controller.columns():ui.used().map(p=>Number(p.select.value))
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
    nav.cursor()
    ui.readout(signals(),rows[pos])
    slider.value=pos
    $('stamp').textContent=readValue(time(pos))+' s'
    $('stamp').title=String(time(pos))+' s'
    $('rowLabel').textContent='Fila '+(source[pos]+2)
    $('healthValues').textContent=health.map(s=>readValue(rows[pos][s.i])+' '+unit(s.name)).join('   ')
    $('play').disabled=start===end
    $('prev').disabled=pos===start
    $('next').disabled=pos===end
    if(mode==='control')controller.mark(pos,fraction(pos))
    else ui.used().forEach(p=>p.mark())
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
    $('firstPose').disabled=!analysis.valid||firstValid(first,last)<0
    $('rangeFrom').value=+time(start).toFixed(6)
    $('rangeTo').value=+time(end).toFixed(6)
    $('undoZoom').disabled=!history.length
    $('redoZoom').disabled=!future.length
    ui.sync()
    syncPreset()
    syncProfile()
    $('logStatus').textContent=''
    note()
    states.draw(start,end)
    rail(start,end)
    slider.min=start;slider.max=end
    $('period').textContent=fmt(time(start))+' – '+fmt(time(end))+' s · '+(end-start+1)+' muestras visibles'
    $('zoom').disabled=end-start<=1
    $('out').disabled=start===first&&end===last
    if(mode==='control')controller.draw(start,end)
    else ui.used().forEach(p=>p.draw())
    nav.draw()
    move(pos)
  }
  function preview(a,b){
    if(a===start&&b===end){$('rangeError').textContent='';return}
    if(!before)before={start,end,pos}
    start=a;end=b
    pos=clamp(before.pos,start,end)
    if(frame!=null)return
    frame=requestAnimationFrame(()=>{
      frame=null
      nav.update()
      $('period').textContent=fmt(time(start))+' – '+fmt(time(end))+' s'
      if(mode==='control'){
        controller.preview(start,end)
        controller.mark(pos,fraction(pos))
      }else ui.visible().forEach(p=>{p.draw(true);p.mark()})
    })
  }
  function commit(){
    if(!before)return
    cancelAnimationFrame(frame)
    frame=null
    if(before.start!==start||before.end!==end){
      history.push(before)
      if(history.length>30)history.shift()
      future.length=0
    }
    before=null
    render()
  }
  function applyRange(a,b){
    preview(a,b)
    commit()
  }
  function restore(from,to){
    commit()
    if(!from.length)return
    to.push({start,end,pos})
    const state=from.pop()
    start=state.start;end=state.end;pos=state.pos
    render()
  }
  $('undoZoom').onclick=()=>restore(history,future)
  $('redoZoom').onclick=()=>restore(future,history)
  $('rangeForm').onsubmit=e=>{
    e.preventDefault()
    const pair=intervalRows(rows,t,first,last,$('rangeFrom').valueAsNumber,$('rangeTo').valueAsNumber)
    if(!pair){$('rangeError').textContent='Elige un rango con al menos dos muestras en el tramo actual.';return}
    applyRange(...pair)
  }
  function zoom(scale){
    const span=time(end)-time(start)||end-start||1
    const pair=windowZoom(read(),span*scale,fraction(pos))
    if(scale>1&&pair[0]===start&&pair[1]===end){
      applyRange(Math.max(first,start-1),Math.min(last,end+1))
    }else applyRange(...pair)
  }
  $('spanTime').onchange=e=>{
    const seconds=parseFloat(e.target.value)
    e.target.value=''
    if(Number.isFinite(seconds))applyRange(...windowZoom({...read(),start:pos,end:pos},seconds))
  }
  group.onchange=()=>{
    reference=null
    clearHistory()
    const g=groups[group.value]
    first=start=g.start
    last=end=g.end
    const valid=mode==='scope'?firstValid(start,end):-1
    pos=valid<0?start:valid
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
    if(next==='scope'&&!analysis.valid||next==='report')next='charts'
    $('reportTab').href='#'+(plan.mode==='report'?'report':next)
    if(mode===next)return
    player.pause()
    mode=next
    const pid=mode==='control'
    ui.mode(mode)
    $('scope').classList.remove('wide')
    $('expand').textContent='Ampliar campo'
    $('expand').setAttribute('aria-pressed','false')
    $('scope').classList.toggle('chartsOnly',mode==='charts')
    $('scopeTitle').textContent=pid?'Control (PID / FF)':mode==='charts'?'Gráficas':'Replay'
    $('plotTools').hidden=$('pinBar').hidden=$('replayWorkspace').hidden=pid
    $('replay').hidden=mode!=='scope'
    $('fieldMode').hidden=!analysis.valid
    $('control').hidden=!pid
    for(const a of $('modeBar').querySelectorAll('a')){
      if(a.hash==='#'+mode)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    syncProfile()
    if(pid&&!controller)controller=instrument(data,cuts,params,{bind:nav.attach,move,zoom:applyRange,pause:player.pause,refresh:redraw,control:plan.control})
  }
  function redraw(){
    if(!$('scope').clientWidth)return
    states.draw(start,end)
    states.mark(pos)
    ui.sync()
    if(mode==='control'){
      controller.draw(start,end)
      controller.mark(pos,fraction(pos))
    }else{
      ui.used().forEach(p=>{p.draw();p.mark()})
      player.draw(true)
    }
    ui.readout(signals(),rows[pos])
    nav.invalidate()
    nav.draw()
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
    clearHistory()
    render()
  }
  $('stayPrev').onclick=()=>goVisit(visit-1)
  $('stayNext').onclick=()=>goVisit(visit+1)
  $('stayView').onclick=()=>goVisit(visit)
  $('stayLongest').onclick=()=>goVisit(longest)
  $('stayClose').onclick=()=>{showZone=false;$('stayPanel').hidden=true;player.draw(true)}
  const initial=initialView(plan,params)
  const anchor=location.hash.slice(1)
  setMode(['scope','charts','control'].includes(anchor)?anchor:initial)
  const warnings=[]
  for(const key of ['goal','actual','applied','request','ff','p','i','d']){
    const name=params?.get('pid_'+key)
    if(name&&!channels.some(c=>c.name===name))restored.missing.push(name)
  }
  if(restored.missing.length){
    const replacements=requested.flatMap((name,i)=>name&&name!==restored.channels[i]?[name+' → '+restored.channels[i]]:[])
    warnings.push('Canales ausentes ('+restored.missing.join(', ')+'). '+(replacements.length?'Sustituciones · '+replacements.join(', '):'Revisa la asignación en Parámetros.'))
  }
  if(plan.mode==='report')warnings.push('Sin señales numéricas para graficar. Puedes revisar los datos originales en el resumen.')
  if(!analysis.valid&&[anchor,initial].includes('scope'))warnings.push('Sin posiciones completas. Se muestran las gráficas.')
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
    const pinned=source.indexOf(Number(params.get('ref'))-2)
    if(pinned>=first&&pinned<=last)reference=pinned
    if([...$('discrete').options].some(o=>o.text===params.get('state')))
      $('discrete').value=stats.find(s=>s.name===params.get('state')).i
    render()
  }else group.onchange()
  return {initial:initial==='report'?'report':mode,warning:warnings.join(' '),pause:player.pause,redraw,setMode,mode:()=>mode,state:()=>({
    panel:mode,layout:ui.layout(),...(mode==='control'?controller.state():{}),
    ...(reference===null?{}:{ref:source[reference]+2}),
    ...($('discrete').value?{state:$('discrete').selectedOptions[0].text}:{}),
    ...(showZone?{...mapState,visit,cell:zone.cell,zone:zone.cell,size,omit:Number(omit)}:{}),
    row:source[pos]+2,from:source[start]+2,to:source[end]+2,view:$('layer').value,
    ...Object.fromEntries(plots.map(({select},i)=>['c'+i,stats[select.value].name]))
  })}
}
