import {edge} from './resize.js'
import {family} from './studio.js'
const $=id=>document.getElementById(id)
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const titles={
  objetivo_ticks_s:'Velocidad objetivo',velocidad_medida_ticks_s:'Velocidad medida',aplicado_v:'Salida aplicada',
  setpoint:'Objetivo',measurement:'Medición',target:'Objetivo',actual:'Medición',measured:'Medición',
  pivot_x_in:'Posición X',pivot_y_in:'Posición Y',center_x_in:'Centro X',center_y_in:'Centro Y',
  hub_v:'Voltaje del Hub',loop_ms:'Tiempo de ciclo',heading_deg:'Orientación',turn_dps:'Velocidad angular',
  vx_ips:'Velocidad X',vy_ips:'Velocidad Y',distance_in:'Distancia',drive_ms:'Tiempo de conducción',
  measured_ticks_per_second:'Velocidad medida',target_ticks_per_second:'Velocidad objetivo',
  effective_target_ticks_s:'Objetivo efectivo',estimated_ticks_s:'Velocidad estimada',
  control_ticks_s:'Velocidad de control',error_ticks_s:'Error de velocidad',ff_v:'Feedforward',
  applied_v:'Salida aplicada',requested_v:'Salida solicitada',target_rpm:'Objetivo',measured_rpm:'Velocidad medida',
  turret_deg:'Ángulo de torreta',turret_error_deg:'Error angular',target_distance_in:'Distancia al objetivo',
  intake_power:'Potencia de entrada',transfer_power:'Potencia de transferencia',power:'Potencia',
  strafe:'Desplazamiento lateral',forward:'Avance',turn:'Giro',pinpoint_ms:'Lectura Pinpoint'
}
const units={ticks_per_second:'ticks/s',ticks_s2:'ticks/s²',ticks_s:'ticks/s',rpm:'rpm',deg:'°',dps:'°/s',ips:'in/s',in:'in',ms:'ms',v:'V',seconds:'s',s:'s'}
const suffix=/(?:^|_)(ticks_per_second|ticks_s2|ticks_s|rpm|deg|dps|ips|in|ms|v|seconds|s)$/
export const unit=name=>units[name.match(suffix)?.[1]]||''
export function label(name){
  const u=unit(name),base=titles[name]||name.replace(suffix,'').replaceAll('_',' ')||name
  return base[0].toUpperCase()+base.slice(1)+(u?' · '+u:'')
}
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const key='vb.desk.1'
function load(){
  try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
}
const options=load()
function save(){try{localStorage.setItem(key,JSON.stringify(options))}catch{}}
const homes=new Map()
export function workspace(active){
  document.body.classList.toggle('working',active)
  for(const [id,dest] of [['timeline','eventsPane'],['inspect','dataPane']]){
    const el=$(id)
    if(!homes.has(id)){
      const slot=document.createComment(id)
      el.before(slot);homes.set(id,slot)
    }
    if(active)$(dest).append(el)
    else homes.get(id).after(el)
  }
  if(!active)$('inspect').open=false
}
const modes=['single','stack','split','quad','overlay']
export function desk({plots,data,channels,render,redraw,signal,params,plan}){
  let layout='stack',max=-1,pid=false,lastSize='',frame,activeTab='statsPane'
  const root=$('scope'),body=$('deskBody'),arrange=$('arrange')
  const left=$('leftDock'),right=$('rightDock')
  const colors=['#efce60','#70d9e5','#ff9882','#b9a6ff']
  const nameOf=p=>data.stats[p.select.value].name
  const requested=params?.get('layout')||options.layout
  if(modes.includes(requested))layout=requested
  if(plots.length===1||(!params?.has('layout')&&plan.selected.length<2))layout='single'
  if((plots.length<4||!params?.has('layout')&&plan.order.length<4)&&layout==='quad')layout='stack'
  for(const o of arrange.options)o.disabled=plots.length===1||o.value==='quad'&&plots.length<4
  $('searchSignal').value=''
  $('pairs').open=false
  $('signalTree').replaceChildren()
  const stars=new Set(Array.isArray(options.stars)?options.stars:[])
  let recent=Array.isArray(options.recent)?options.recent:[]
  const dest=$('destination')
  function resize(){
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>{if(!signal.aborted&&root.clientWidth)redraw()})
  }
  const area=$('replayWorkspace')
  edge($('mapDivider'),'Ancho de la cancha',true,()=>$('replay').offsetWidth,()=>[276,area.clientWidth-360],value=>{
    if(value===null)area.style.removeProperty('--field-size')
    else area.style.setProperty('--field-size',value+'px')
    resize()
  })
  const observer=new ResizeObserver(resize)
  observer.observe($('stage'));observer.observe($('miniTrack'))
  signal.addEventListener('abort',()=>{observer.disconnect();cancelAnimationFrame(frame)})
  function width(side,value){
    const min=side==='left'?212:260
    const limit=Math.max(min,Math.min(480,innerWidth*.28,pin.checked?Infinity:innerWidth-972))
    const px=Math.round(clamp(value,min,limit))
    body.style.setProperty('--'+side,px+'px')
    const grip=$(side+'Dock').querySelector('.grip')
    for(const [attr,n] of Object.entries({min,max:Math.floor(limit),now:px}))grip.setAttribute('aria-value'+attr,n)
    return px
  }
  const sides=['left','right']
  const pin=$('pinPanels')
  pin.checked=!!options.pinned
  const overlay=()=>innerWidth<1280
  const opener=side=>$(side==='left'?'toggleLeft':'toggleRight')
  const fits=()=>innerWidth-left.offsetWidth-right.offsetWidth>=1060
  function toggle(side,open,persist=true){
    const dock=$(side+'Dock')
    const restore=!open&&dock.contains(document.activeElement)
    dock.hidden=!open
    opener(side).setAttribute('aria-expanded',String(open))
    if(open){
      const other=side==='left'?'right':'left'
      if(overlay()||(!pin.checked&&!fits()))toggle(other,false,persist)
      if(overlay())dock.querySelector('.hideDock').focus({preventScroll:true})
    }
    if(restore)opener(side).focus({preventScroll:true})
    if(persist&&!overlay()){options[lastSize+side]=open;save()}
  }
  pin.onchange=()=>{
    options.pinned=pin.checked;save()
    if(overlay())return
    responsive()
    if(pin.checked)for(const side of sides)toggle(side,true)
    else if(!fits())toggle('left',false)
  }
  function responsive(){
    const size=overlay()?'compact':innerWidth>=1700?'wide':'laptop'
    for(const side of sides)width(side,options[side]||(side==='left'?(size==='wide'?252:224):(size==='wide'?310:272)))
    pin.disabled=overlay()
    if(!lastSize||size==='compact'&&lastSize!==size||size!=='compact'&&lastSize==='compact'&&pin.checked){
      lastSize=size
      for(const side of sides)toggle(side,!overlay()&&(options[size+side]??(pin.checked||size==='wide')),false)
    }else if(!overlay()&&!pin.checked&&!left.hidden&&!right.hidden&&!fits()){
      toggle(left.contains(document.activeElement)?'right':'left',false,false)
    }
    lastSize=size
  }
  responsive()
  window.addEventListener('resize',responsive,{signal})
  for(const side of ['left','right']){
    const dock=$(side+'Dock'),handle=dock.querySelector('.grip'),sign=side==='left'?1:-1
    const btn=$(side==='left'?'toggleLeft':'toggleRight')
    btn.onclick=()=>toggle(side,dock.hidden)
    dock.querySelector('.hideDock').onclick=()=>toggle(side,false)
    let origin
    handle.onpointerdown=e=>{
      handle.setPointerCapture(e.pointerId)
      origin={x:e.clientX,w:dock.offsetWidth}
    }
    handle.onpointermove=e=>{
      if(origin)options[side]=width(side,origin.w+sign*(e.clientX-origin.x))
    }
    handle.onlostpointercapture=()=>{origin=null;save()}
    handle.onkeydown=e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.stopPropagation();e.preventDefault()
      options[side]=width(side,dock.offsetWidth+sign*(e.key==='ArrowLeft'?-12:12));save()
    }
  }
  // An overlay owns keyboard navigation until dismissed or a channel is assigned.
  root.addEventListener('keydown',e=>{
    if(!overlay()||$('settingsPanel').open)return
    const dock=[left,right].find(el=>!el.hidden)
    if(!dock)return
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation()
      toggle(dock===left?'left':'right',false)
    }else if(e.key==='Tab'){
      // Closed details can still report a rectangle for their descendants.
      const controls=[...dock.querySelectorAll('a[href],button,input,select,summary,[tabindex="0"]')]
        .filter(el=>!el.disabled&&el.tabIndex>=0&&el.checkVisibility())
      if(!controls.length)return
      const at=controls.indexOf(e.target)
      const next=(at+(e.shiftKey?-1:1)+controls.length)%controls.length
      e.preventDefault()
      controls[next].focus()
    }
  },{signal,capture:true})
  root.addEventListener('focusin',e=>{
    if(!overlay())return
    for(const side of sides){
      const dock=$(side+'Dock')
      if(!dock.hidden&&!dock.contains(e.target)&&opener(side)!==e.target)toggle(side,false,false)
    }
  },{signal})
  function tab(id){
    activeTab=id
    for(const button of $('inspectTabs').children){
      const active=button.dataset.page===id
      button.setAttribute('aria-pressed',String(active))
      $(button.dataset.page).hidden=!active
    }
    $('inspect').open=id==='dataPane'
  }
  for(const button of $('inspectTabs').children)button.onclick=()=>tab(button.dataset.page)
  tab('statsPane')
  const count=()=>Math.min(plots.length,layout==='single'?1:layout==='quad'?4:2)
  const used=()=>plots.slice(0,count())
  const visible=()=>used().filter((p,i)=>max<0?(layout!=='overlay'||i===0):i===max)
  function sync(){
    if(layout==='overlay'&&(plots.length<2||!unit(nameOf(plots[0]))||unit(nameOf(plots[0]))!==unit(nameOf(plots[1])))){
      layout='stack'
      $('layoutNote').textContent='Para superponer, elige dos señales con la misma unidad conocida.'
    }
    if(layout==='overlay')$('layoutNote').textContent=''
    arrange.value=layout
    root.dataset.layout=layout
    root.classList.toggle('maxPlot',max>=0)
    const show=visible()
    plots.forEach((p,i)=>{
      p.box.hidden=!show.includes(p)
      p.card.hidden=pid||i>=count()
      p.select.title=nameOf(p)
      p.enlarge.textContent=max===i?'Restaurar':'⛶'
      p.enlarge.setAttribute('aria-label',max===i?'Restaurar gráficas':'Maximizar gráfica '+(i+1))
    })
    if(dest.options.length!==count()){
      const chosen=dest.value
      dest.replaceChildren(...used().map((p,i)=>new Option('Asignar a gráfica '+(i+1),i)))
      dest.value=+chosen<count()?+chosen:0
    }
    $('overlayChoice').hidden=pid||layout!=='overlay'
    if(layout==='overlay'){
      const sel=$('overlaySelect')
      if(!sel.options.length)sel.replaceChildren(...Array.from(plots[1].select.children,g=>g.cloneNode(true)))
      sel.value=plots[1].select.value
    }
    for(const item of $('signalTree').querySelectorAll('[data-col]')){
      const i=used().findIndex(p=>p.select.value===item.dataset.col)
      item.style.setProperty('--dot',colors[i]||'#49525c')
      item.setAttribute('aria-pressed',String(i>=0))
    }
  }
  $('overlaySelect').replaceChildren()
  $('overlaySelect').onchange=e=>assign(1,e.target.value)
  $('layoutNote').textContent=''
  arrange.onchange=()=>{
    $('layoutNote').textContent=''
    layout=arrange.value;max=-1;sync()
    options.layout=layout;save();render()
  }
  function remember(name){
    recent=[name,...recent.filter(n=>n!==name)].slice(0,8)
    options.recent=recent;save()
  }
  function assign(index,col){
    const p=plots[index]
    if(!p||!channels.some(s=>String(s.i)===String(col)))return
    $('layoutNote').textContent=''
    p.select.value=col;remember(nameOf(p))
    dest.value=index
    if(innerWidth<1280)toggle('left',false)
    if(max>=0&&max!==index)max=-1
    tree();render()
  }
  const expanded=new Set(['Favoritas','Recientes'])
  const groups=new Map()
  for(const s of channels){
    const title=family(s.name,data.layout)
    if(!groups.has(title))groups.set(title,[])
    groups.get(title).push(s)
  }
  function tree(){
    const q=normalize($('searchSignal').value.trim())
    const container=$('signalTree')
    container.replaceChildren()
    const find=names=>names.map(name=>channels.find(c=>c.name===name)).filter(Boolean)
    for(const [title,items] of [['Favoritas',find([...stars])],['Recientes',find(recent)],...groups]){
      const list=items.filter(c=>normalize(title+' '+c.name+' '+label(c.name)).includes(q))
      if(!list.length)continue
      const details=document.createElement('details'),head=document.createElement('summary')
      details.open=!!q||expanded.has(title)
      head.textContent=title+' · '+list.length
      details.append(head);container.append(details)
      details.ontoggle=()=>{
        if(!details.isConnected||q)return
        if(details.open)expanded.add(title);else expanded.delete(title)
      }
      for(const c of list){
        const row=document.createElement('div'),item=document.createElement('button'),star=document.createElement('button')
        item.textContent=label(c.name);item.title=c.name;item.dataset.col=c.i
        item.draggable=true
        item.ondragstart=e=>e.dataTransfer.setData('application/x-telemetry',String(c.i))
        item.onclick=()=>assign(+dest.value,c.i)
        star.textContent=stars.has(c.name)?'★':'☆'
        star.setAttribute('aria-label','Favorita '+c.name)
        star.setAttribute('aria-pressed',String(stars.has(c.name)))
        star.onclick=()=>{
          if(stars.has(c.name))stars.delete(c.name);else stars.add(c.name)
          options.stars=[...stars];save();tree()
          const target=[...container.querySelectorAll('[data-col]')].find(el=>el.dataset.col===String(c.i)&&el.checkVisibility())
          ;(target?.nextElementSibling||$('searchSignal')).focus()
        }
        row.append(item,star);details.append(row)
      }
    }
    if(!container.childElementCount)container.textContent='Sin coincidencias'
    sync()
  }
  $('searchSignal').oninput=tree
  plots.forEach((p,i)=>{
    p.box.style.setProperty('--signal',colors[i])
    p.select.onchange=()=>assign(i,p.select.value)
    p.canvas.addEventListener('focus',()=>{if(layout!=='overlay')dest.value=i},{signal})
    p.box.ondragover=e=>{
      if(e.dataTransfer.types.includes('application/x-telemetry')){e.preventDefault();p.box.classList.add('dropHere')}
    }
    p.box.ondragleave=()=>p.box.classList.remove('dropHere')
    p.box.ondrop=e=>{
      p.box.classList.remove('dropHere')
      const col=e.dataTransfer.getData('application/x-telemetry')
      if(col!==''){e.preventDefault();assign(layout==='overlay'?+dest.value:i,col)}
    }
    p.enlarge.onclick=()=>{max=max===i?-1:i;sync();redraw()}
  })
  tree()
  for(const plot of document.querySelectorAll('#pidResult .controlPlot')){
    const bar=plot.querySelector('.bar')
    let button=bar.querySelector('.maximize')
    if(!button){button=document.createElement('button');button.className='maximize';bar.append(button)}
    plot.classList.remove('expanded')
    button.textContent='⛶';button.setAttribute('aria-label','Maximizar gráfica de control')
    button.onclick=()=>{
      const on=plot.classList.toggle('expanded')
      button.textContent=on?'Restaurar':'⛶'
      button.setAttribute('aria-label',on?'Restaurar gráficas':'Maximizar gráfica de control')
      redraw()
    }
  }
  function mode(value){
    pid=value==='control'
    root.dataset.view=value
    $('channelBrowser').hidden=arrange.hidden=pid
    $('pidOptions').hidden=$('pidStats').hidden=!pid
    $('toggleLeft').textContent=pid?'Parámetros':'Señales'
    if(pid&&activeTab==='measurePane')tab('statsPane')
    sync()
  }
  let keys='',cells=[]
  function readout(list,row){
    const id=JSON.stringify(list.map(s=>s.name))
    if(keys!==id){
      keys=id
      const box=$('readout');box.replaceChildren()
      cells=list.map((s,i)=>{
        const line=document.createElement('div'),title=document.createElement('span'),v=document.createElement('b')
        title.textContent=pid?s.name:label(s.name);title.title=s.name
        v.style.color=s.color||colors[i%4]
        line.append(title,v);box.append(line)
        return v
      })
    }
    list.forEach((s,i)=>{
      const value=s.get(row)
      cells[i].textContent=Number.isFinite(value)?String(+value.toFixed(3)):'—'
    })
  }
  function selectPair(names){
    max=-1
    layout=names.length===1?'single':'stack'
    names.forEach((name,i)=>plots[i].select.value=channels.find(c=>c.name===name).i)
    if(overlay())toggle('left',false)
    render()
  }
  return {mode,sync,readout,used,visible,selectPair,layout:()=>layout}
}
