import {edge} from './resize.js'
import {site} from './site.js'
import {OVERHANG,zoneGrid,summarizeGrids,differenceGrid,zoneCenter} from './geometry.js'
import {heatImage} from './lab.js'
import {sessionInfo} from './library.js'

const $=id=>document.getElementById(id)
const fmt=x=>x.toLocaleString('es-MX',{maximumFractionDigits:2})
const percent=x=>x!==0&&Math.abs(x)<.01?(x<0?'−':'')+'<0.01':fmt(x)
const signed=x=>(x>0?'+':'')+percent(x)
const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
const nameOf=id=>id.slice(51,-3)
const label=id=>{
  const {label,stamp}=sessionInfo(nameOf(id))
  return stamp?label+' · '+stamp:nameOf(id)
}
const modes={
  seconds:['Tiempo acumulado','Segundos registrados en cada zona. Incluye las paradas. Escala logarítmica.'],
  visits:['Presencia por CSV','Número de archivos que visitaron la zona al menos una vez. Cada archivo suma como máximo una visita por zona.'],
  share:['Tiempo medio por práctica','Promedio del porcentaje de tiempo válido en cada zona. Cada CSV pesa igual aunque dure menos. Incluye los ceros. Escala logarítmica.'],
  delta:['Diferencia B − A','Azul indica más tiempo relativo en A y dorado, más en B. Se resta el porcentaje de A al de B, en puntos porcentuales (pp). Escala simétrica de raíz cuadrada.']
}

function drawLayer(ctx,layer,size){
  ctx.save()
  ctx.fillStyle='rgba(5,9,19,.38)'
  ctx.fillRect(0,0,size,size)
  ctx.translate(0,size)
  ctx.scale(1,-1)
  ctx.imageSmoothingEnabled=layer.image.width===48&&!layer.delta
  ctx.drawImage(layer.image,0,0,size,size)
  ctx.restore()
}

function drawLegend(layer,mode){
  const {peak,log,colors}=layer
  const ticks=$('heatTicks')
  $('heatScale').querySelector('.ramp').style.background='linear-gradient(to right,'+colors.join(',')+')'
  ticks.replaceChildren()
  const parts=mode==='visits'?Math.min(peak,4):4
  for(let i=0;i<=parts;i++){
    const f=parts?i/parts:0,linear=2*f-1
    const tick=document.createElement('span')
    if(mode==='delta')tick.textContent=signed(linear*Math.abs(linear)*peak)+' pp'
    else if(mode==='visits')tick.textContent=Math.round(peak*f)+' CSV'
    else tick.textContent=percent(Math.expm1(log*f)/100)+(mode==='share'?' %':' s')
    ticks.append(tick)
  }
}

function csvFor(data,diff,inches,ids,omit){
  const header=['zone','center_x_in','center_y_in','seconds','files','usable_files','selected_files','omit_start','zone_in','mean_percent']
  if(diff)header.push('a_id','b_id','a_percent','b_percent','b_minus_a_pp')
  const csv=[header.join(',')]
  data.seconds.forEach((s,i)=>{
    const row=[i,...zoneCenter(i,inches),s.toFixed(6),data.visits[i],data.used,ids.length,Number(omit),inches,data.share[i].toFixed(6)]
    if(diff)row.push(...ids,diff.left[i].toFixed(6),diff.right[i].toFixed(6),diff.change[i].toFixed(6))
    csv.push(row.join(','))
  })
  return new Blob([csv.join('\r\n')],{type:'text/csv'})
}

async function exportMap(layer,mode,inches,notes){
  const field=new Image()
  field.src='/biobuzz-dark.webp'
  await field.decode()
  const size=1152,png=document.createElement('canvas')
  png.width=size+96;png.height=size+340
  const c=png.getContext('2d')
  c.fillStyle='#101316';c.fillRect(0,0,png.width,png.height)
  c.translate(48,0)
  c.fillStyle=site.accent;c.font='bold 27px sans-serif'
  c.fillText(site.name.toUpperCase()+'   /   TELEMETRY LAB   /   BIOBUZZ 2026–27',0,48,size)
  c.fillStyle='#fff';c.font='bold 44px sans-serif'
  c.fillText(modes[mode][0],0,108,size)
  c.font='25px sans-serif'
  c.fillText(notes,0,150,size)
  c.fillStyle='#bdd0da';c.font='21px sans-serif'
  c.fillText(mode==='delta'?'Azul · más en A      /      Dorado · más en B      /      pp = puntos porcentuales':modes[mode][1],0,185,size)
  c.translate(0,208)
  c.drawImage(field,0,0,size,size)
  drawLayer(c,layer,size)
  const gradient=c.createLinearGradient(0,0,size,0)
  layer.colors.forEach((color,i)=>gradient.addColorStop(i/(layer.colors.length-1),color))
  c.fillStyle=gradient;c.fillRect(0,size+20,size,16)
  c.fillStyle='#fff';c.font='24px sans-serif'
  const ticks=[...$('heatTicks').children]
  ticks.forEach((el,i)=>{
    c.textAlign=i===0?'left':i===ticks.length-1?'right':'center'
    c.fillText(el.textContent,i*size/Math.max(1,ticks.length-1),size+70)
  })
  c.textAlign='left';c.font='20px sans-serif';c.fillStyle='#bdd0da'
  c.fillText('Zonas de '+inches+' × '+inches+' in  ·  Campo de Pedro Pathing Visualizer (Apache 2.0)',0,size+106)
  return new Promise(resolve=>png.toBlob(resolve))
}

export function overview(){
  const frame=$('mapFrame'),handle=document.createElement('div')
  frame.append(handle)
  edge(handle,'Tamaño del mapa',false,()=>frame.offsetWidth,()=>[240,frame.parentElement.clientWidth],value=>{
    if(value===null)frame.style.removeProperty('--map-size')
    else frame.style.setProperty('--map-size',value+'px')
  })
  const canvas=$('heatField'),pool=$('heatPool'),side=$('heatSide'),resolution=$('heatSize')
  const a=$('mapA'),b=$('mapB'),omit=$('omitStart')
  const ctx=canvas.getContext('2d'),size=canvas.width
  const buttons=[...$('mapModes').children]
  let files=[],metrics={},recent=[],data,layer,selected=null,items=[],diff,mode='seconds',inches=3,dim=48
  let exportURL,gridURL,version=0,firstLoad=true
  const query=new URLSearchParams(location.search)
  const clamp=n=>Math.max(0,Math.min(n,dim-1))
  const position=i=>{
    const [x,y]=zoneCenter(i,inches)
    return 'X '+fmt(x)+' · Y '+fmt(y)+' in'
  }
  const slug=()=>site.initials+'-mapa-'+pool.value+'-'+(side.value||'todas')+'-'+inches+'in-'+(omit.checked?'sin-inicio-':'')+mode
  function state(){
    const p=new URLSearchParams({map:mode,pool:pool.value,size:inches,zone:selected})
    if(omit.checked)p.set('omit','1')
    if(side.value)p.set('side',side.value)
    if(diff){p.set('a',a.value);p.set('b',b.value)}
    return '?'+p+'#heatmap'
  }
  const mapLink=$('mapLink')
  mapLink.onclick=async e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    const link=mapLink.href
    try{
      await navigator.clipboard.writeText(link)
      if(mapLink.href===link)mapLink.textContent='Enlace copiado ✓'
    }catch{window.prompt('Copia este enlace al mapa',link)}
  }
  function select(i){
    selected=i
    mapLink.href=state()
    mapLink.textContent='Copiar enlace al mapa'
    const links=$('cellLinks')
    const entries=items.map(({id,grid},k)=>({id,k,time:grid?.cells[i]||0})).filter(e=>e.time>0)
    links.replaceChildren()
    $('drill').hidden=!entries.length
    $('drillTitle').textContent='Ver sesiones en esta zona ('+entries.length+')'
    for(const {id,k,time} of entries.sort((x,y)=>y.time-x.time)){
      const link=document.createElement('a')
      const params=new URL(mapLink.href).searchParams
      params.set('session',id)
      params.set('cell',i)
      link.href='?'+params+'#scope'
      link.onclick=()=>{
        if(!query.has('session'))history.replaceState(null,'',mapLink.href)
      }
      link.textContent=(diff?(k?'B · ':'A · '):'')+nameOf(id)+' · '+fmt(time)+' s ↗'
      links.append(link)
    }
    const x=i%dim,y=Math.floor(i/dim),step=size/dim
    ctx.clearRect(0,0,size,size)
    drawLayer(ctx,layer,size)
    ctx.beginPath()
    ctx.rect(x*step+2,(dim-1-y)*step+2,step-4,step-4)
    ctx.strokeStyle='#090f16';ctx.lineWidth=8;ctx.stroke()
    ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke()
    $('zoneTitle').textContent='Zona · '+inches+' × '+inches+' in'
    const point=$('heatPoint')
    point.textContent=position(i)
    if(diff){
      const values=document.createElement('span')
      values.className='pairValues'
      for(const label of ['A '+percent(diff.left[i])+' %','B '+percent(diff.right[i])+' %','Δ '+signed(diff.change[i])+' pp']){
        const part=document.createElement('span')
        part.textContent=label
        values.append(part,' ')
      }
      point.append(values)
    }else point.append('\n'+fmt(data.seconds[i])+' s · '+data.visits[i]+' de '+data.used+' CSV · '+percent(data.share[i])+' % medio')
    for(const button of $('heatTop').children)button.setAttribute('aria-pressed',String(Number(button.dataset.index)===i))
  }
  canvas.onclick=e=>select((dim-1-clamp(Math.floor(dim*e.offsetY/canvas.clientHeight)))*dim+clamp(Math.floor(dim*e.offsetX/canvas.clientWidth)))
  canvas.onkeydown=e=>{
    const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key]
    if(!step)return
    e.preventDefault()
    select(clamp(selected%dim+step[0])+dim*clamp(Math.floor(selected/dim)+step[1]))
  }
  function rank(values){
    $('topTitle').textContent={visits:'Mayor presencia',seconds:'Mayor permanencia',share:'Más tiempo por práctica',delta:'Mayores diferencias'}[mode]
    const top=Array.from(values.keys()).filter(i=>values[i]!==0)
      .sort((x,y)=>Math.abs(values[y])-Math.abs(values[x])||data.seconds[y]-data.seconds[x]).slice(0,3)
    $('heatTop').replaceChildren()
    for(const i of top){
      const button=document.createElement('button')
      const value=document.createElement('span')
      button.dataset.index=i
      button.textContent=position(i)
      value.textContent=diff?signed(values[i])+' pp':percent(values[i])+({visits:' CSV',seconds:' s',share:' %'}[mode])
      if(diff&&values[i]<0)value.className='negative'
      button.append(value)
      button.onclick=()=>{select(i);canvas.focus({preventScroll:true})}
      $('heatTop').append(button)
    }
    if(!top.length)$('heatTop').textContent='Las dos distribuciones coinciden.'
    return top[0]??0
  }
  function render(keep=false){
    version++
    if(exportURL)URL.revokeObjectURL(exportURL)
    if(gridURL)URL.revokeObjectURL(gridURL)
    exportURL=gridURL=null
    $('exportReady').hidden=true
    $('heatSave').hidden=false
    const group=pool.value==='all'?files:recent.filter(id=>pool.value==='recent'||metrics[id]?.moving)
    const ids=group.filter(id=>!side.value||sessionInfo(nameOf(id)).side===side.value)
    inches=Number(resolution.value)
    dim=144/inches
    items=ids.map(id=>({id,grid:zoneGrid(metrics[id],omit.checked,inches)}))
    const valid=items.filter(e=>e.grid?.total>0)
    const pairMode=mode==='delta'
    $('pair').hidden=!pairMode
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.map===mode))
    diff=null
    if(pairMode){
      const chosen=[a.value,b.value]
      if(firstLoad){chosen[0]=query.get('a');chosen[1]=query.get('b')}
      const available=valid.map(({id})=>id)
      for(const [k,control] of [a,b].entries()){
        control.replaceChildren(...available.map(id=>new Option(label(id),id)))
        if(available.includes(chosen[k]))control.value=chosen[k]
      }
      if(a.value===b.value&&valid.length>1)b.value=available.find(id=>id!==a.value)
      for(const option of b.options)option.disabled=option.value===a.value
      b.disabled=valid.length<2
      $('swapPair').disabled=valid.length<2
      const invalidLink=firstLoad&&(chosen.some(id=>id&&!available.includes(id))||(chosen[0]&&chosen[0]===chosen[1]))
      if(valid.length<2||invalidLink){
        $('heatLayout').hidden=true
        $('heatBadge').textContent='Diferencia A/B'
        $('heatStatus').textContent=valid.length<2?'Se necesitan dos CSV con tiempo válido. Amplía los filtros o incluye la espera inicial.':'El enlace necesita dos sesiones distintas que estén disponibles en estos filtros. Elige otro par.'
        return
      }
      items=[a,b].map(control=>valid.find(e=>e.id===control.value))
      diff=differenceGrid(items[0].grid,items[1].grid)
    }
    data=summarizeGrids(items.map(e=>e.grid),inches)
    const {seconds,visits,used,missing,total}=data
    $('heatBadge').textContent=pairMode?'Diferencia A/B · '+inches+' in':used+' de '+ids.length+' CSV · '+pool.selectedOptions[0].text+(side.value?' · '+side.selectedOptions[0].text:'')
    $('heatStatus').textContent=(pairMode?'Porcentaje del tiempo válido de cada práctica. El signo indica B − A.':
      ids.length?ids.length+' CSV · '+used+' con permanencia medible · '+(ids.length-used-missing)+' sin tiempo utilizable.':'Sin archivos para esta selección.')+
      (missing?' '+missing+' sin procesar. Pulsa Actualizar en Sesiones para reintentar.':'')
    $('heatLayout').hidden=!used
    if(!used)return
    $('heatSave').disabled=false
    gridURL=URL.createObjectURL(csvFor(data,diff,inches,items.map(e=>e.id),omit.checked))
    $('gridCSV').href=gridURL
    $('gridCSV').download=slug()+'.csv'
    $('countLabel').textContent=diff?'A · Tiempo válido':'CSV con tiempo válido'
    $('durationLabel').textContent=diff?'B · Tiempo válido':'Tiempo en cancha'
    $('heatCount').textContent=diff?fmt(items[0].grid.total)+' s':used+' / '+ids.length
    $('heatDuration').textContent=diff?fmt(items[1].grid.total)+' s':clock(Math.round(total))
    $('heatExplain').textContent=modes[mode][1]
    const values=diff?diff.change:mode==='visits'?visits:mode==='share'?data.share:seconds
    layer=heatImage(values,mode==='visits',pairMode)
    layer.delta=pairMode
    drawLegend(layer,mode)
    const best=rank(values)
    select(keep&&Number.isInteger(selected)&&selected>=0&&selected<values.length?selected:best)
  }
  function reset(){render(false)}
  for(const button of buttons)button.onclick=()=>{mode=button.dataset.map;reset()}
  pool.onchange=side.onchange=omit.onchange=reset
  resolution.onchange=()=>{
    if(selected!==null){
      const [x,y]=zoneCenter(selected,inches),next=Number(resolution.value)
      selected=Math.floor((y+OVERHANG)/next)*(144/next)+Math.floor((x+OVERHANG)/next)
    }
    render(true)
  }
  a.onchange=b.onchange=reset
  $('swapPair').onclick=()=>{
    const old=a.value
    a.value=b.value
    b.value=old
    render(true)
  }
  $('heatSave').onclick=async()=>{
    const button=$('heatSave'),task=version
    button.disabled=true
    try{
      const caption=diff?'A · '+nameOf(a.value)+'    B · '+nameOf(b.value):$('heatBadge').textContent+' · '+$('heatDuration').textContent+' en cancha'
      const blob=await exportMap(layer,mode,inches,caption+(omit.checked?' · Sin espera inicial':''))
      if(task!==version)return
      if(!blob)throw Error()
      exportURL=URL.createObjectURL(blob)
      $('savePng').href=$('openPng').href=exportURL
      $('savePng').download=slug()+'.png'
      $('exportReady').hidden=false
      button.hidden=true
      button.textContent='Exportar mapa PNG'
      $('savePng').focus({preventScroll:true})
    }catch{button.textContent='Reintentar descarga PNG'}
    finally{button.disabled=false}
  }
  return (ids,stats,latest)=>{
    files=ids;metrics=stats;recent=latest
    if(firstLoad&&query.has('map')){
      if(Object.hasOwn(modes,query.get('map')))mode=query.get('map')
      for(const [key,element] of [['pool',pool],['side',side],['size',resolution]]){
        if([...element.options].some(o=>o.value===query.get(key)))element.value=query.get(key)
      }
      omit.checked=query.get('omit')==='1'
      selected=query.has('zone')?Number(query.get('zone')):null
    }
    render(true)
    firstLoad=false
  }
}
