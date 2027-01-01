import {label} from './desk.js'
import {recommendedComparison,restoreChannels} from './recommendations.js'
import {activeRobot,robots} from './configure.js'
import {grouped} from './studio.js'
import {field} from './lab.js'
import {processFile} from './process.js'
import {nearest} from './data.js'
import {compare,diagnose} from './diagnostics.js'
const $=id=>document.getElementById(id)
const colors=['#e7c952','#70d9e5','#ff987d','#bea3ff','#a3ed97']
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(5)):'—'
const delta=x=>(x>0?'+':'')+fmt(x)
function difference(name,value,reference){
  const diff=value-reference
  return name==='heading_deg'?((diff%360+540)%360)-180:diff
}
const letter=i=>'ABCDE'[i]
function add(parent,tag,text){
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}
export function alerts(parent,data){
  parent.replaceChildren()
  const list=add(parent,'ul','')
  for(const message of diagnose(data))add(list,'li',message)
  add(parent,'small','Los avisos estadísticos son indicios. Consulta la sesión individual para localizar cada episodio.')
}

export function setup(retrieve,session,onSelection){
  const chosen=[],catalog=$('catalog'),signal=$('signal'),panel=$('comparison')
  let active,version=0,frame=0
  const point=$('point'),second=$('signal2'),routeMode=$('routeMode')
  const plots=[[signal,$('overlay'),$('marker'),$('readOne')],[second,$('overlay2'),$('marker2'),$('readTwo')]]
  function pause(){
    cancelAnimationFrame(frame)
    frame=0
    $('multiPlay').textContent='Reproducir'
  }
  const manual=[null,null]
  function reset(){
    manual.fill(null)
    pause()
    loaded=null
    version++
    active=null
    panel.hidden=true
    $('compareStatus').textContent=''
    $('chosen').replaceChildren()
    chosen.forEach(({name},i)=>{
      const row=add($('chosen'),'article','')
      add(row,'span',letter(i)+' · '+name).style.color=colors[i]
      if(chosen[i].file){
        const picker=add(row,'select','')
        picker.setAttribute('aria-label','Robot de '+letter(i))
        robots().forEach((r,j)=>picker.add(new Option(r.name,j)))
        const j=robots().findIndex(r=>r.name===chosen[i].robotName)
        picker.selectedIndex=j<0?robots().indexOf(activeRobot()):j
        chosen[i].robotName=robots()[picker.selectedIndex].name
        picker.onchange=()=>{chosen[i].robotName=robots()[picker.selectedIndex].name;reset()}
      }
      for(const [idx,placeholder] of ['Inicio (s)','Fin (s)'].entries()){
        const input=add(row,'input','')
        input.type='number';input.min=0;input.step='any'
        input.placeholder=placeholder
        input.setAttribute('aria-label',letter(i)+' '+placeholder)
        input.value=chosen[i].range?.[idx]??''
        input.oninput=()=>{
          chosen[i].range??=['','']
          chosen[i].range[idx]=input.value
          pause()
          panel.hidden=true
        }
      }
      if(i){
        const ref=add(row,'button','Usar como A')
        ref.setAttribute('aria-label','Usar '+letter(i)+' como referencia A')
        ref.onclick=()=>{[chosen[0],chosen[i]]=[chosen[i],chosen[0]];reset()}
      }
      add(row,'button','Quitar').onclick=()=>{chosen.splice(i,1);reset()}
    })
    $('add').disabled=chosen.length>=5||!catalog.value
    $('runCompare').disabled=chosen.length<2
    onSelection(chosen.map(item=>item.id))
  }
  function include(entry){
    if(chosen.length===5||chosen.some(d=>d.id===entry.id)){
      $('compareStatus').textContent='Elige hasta cinco sesiones distintas.'
      return
    }
    chosen.push(entry)
    reset()
    const next=[...catalog.options].find(o=>!chosen.some(d=>d.id===o.value))
    if(next)catalog.value=next.value
  }
  $('add').onclick=()=>include({id:catalog.value,name:catalog.selectedOptions[0].text})
  $('localCompare').onchange=e=>{
    for(const file of e.target.files)include({file,name:file.name,id:file.name+':'+file.lastModified+':'+file.size})
    e.target.value=''
  }
  let loaded
  function changed(){
    $('chosen').classList.toggle('manual',$('mode').value==='manual')
    if(loaded&&loaded.every((d,i)=>d.item===chosen[i])&&chosen.length===loaded.length){
      try{recalculate(loaded);$('compareStatus').textContent=''}
      catch(err){panel.hidden=true;$('compareStatus').textContent=err.message}
    }
  }
  $('mode').onchange=$('weight').onchange=changed
  $('runCompare').onclick=async()=>{
    if(loaded){changed();if(!panel.hidden)panel.scrollIntoView();return}
    const task=++version
    $('runCompare').disabled=true
    panel.hidden=true
    try{
      const sets=[]
      for(const item of [...chosen]){
        $('compareStatus').textContent='Leyendo '+item.name
        if(task!==version)return
        const file=item.file||await retrieve(item.id)
        if(file.size>32000000)throw Error('Máximo 32 MB por CSV.')
        const robot=item.file?robots().find(r=>r.name===item.robotName):undefined
        const parsed=await processFile(file,robot)
        if(task!==version)return
        sets.push(Object.assign(parsed,{name:item.name,item}))
      }
      loaded=sets
      recalculate(sets)
      if(!$('comparePanel').hidden)panel.scrollIntoView()
    }catch(e){if(task===version)$('compareStatus').textContent=e.message}
    finally{if(task===version)$('runCompare').disabled=false}
  }
  function recalculate(sets){
      pause()
      const mode=$('mode').value
      const ranges=chosen.map(o=>[Number(o.range?.[0]||0),Number(o.range?.[1]||Infinity)])
      active=compare(sets,mode,$('weight').value==='time',ranges)
      const options=active.channels.map(({name},i)=>[name,i])
      const defaults=recommendedComparison(active)
      if(!defaults.length)throw Error('No hay señales comunes para graficar además del tiempo y los identificadores.')
      const {channels}=restoreChannels(options.map(([name])=>name),defaults,manual)
      for(const [i,select] of [signal,second].entries()){
        grouped(select,options,activeRobot())
        for(const option of select.options){
          option.title=option.text
          option.text=label(option.title)
        }
        select.value=Math.max(0,active.channels.findIndex(c=>c.name===channels[i]))
        select.title=select.selectedOptions[0].title
      }
      second.parentElement.hidden=defaults.length<2&&!manual[1]
      routeMode.options.length=2
      routeMode.value='full'
      panel.classList.remove('wide')
      $('expandCompare').textContent='Ampliar campo'
      $('expandCompare').setAttribute('aria-pressed','false')
      $('routeKeys').hidden=false
      $('shared').textContent=active.series.map((d,k)=>letter(k)+' · '+fmt(d.length)+' s de '+fmt(d.rows.at(-1)[d.t]-d.rows[0][d.t])+' s').join('  /  ')+
        (mode==='percent'?' · La misma fracción no implica la misma maniobra.':mode==='motion'?' · Cero al superar 4 in de desplazamiento neto en un tramo continuo.':mode==='event'?' · Cero corresponde al primer fault de cada sesión. Los mensajes pueden diferir.':'')
      $('findings').replaceChildren()
      sets.forEach((d,i)=>{
        add($('findings'),'h4',letter(i)+' · '+d.name).style.color=colors[i]
        alerts(add($('findings'),'div',''),d)
      })
      const table=$('deltas')
      table.replaceChildren()
      const head=table.insertRow()
      for(const title of ['Canal',...sets.map((_,i)=>letter(i)+(i?' (Δ)':''))])add(head,'th',title)
      for(const {name,summaries} of active.channels){
        const row=table.insertRow()
        row.insertCell().textContent=name
        summaries.forEach((s,i)=>row.insertCell().textContent=fmt(s.mean)+(i?' ('+delta(difference(name,s.mean,summaries[0].mean))+')':''))
      }
      $('routeKeys').replaceChildren()
      active.series.forEach((d,k)=>{
        const key=add($('routeKeys'),'button',letter(k)+' · '+d.name.replace('teleop-','').replace('.csv',''))
        key.style.setProperty('--series-color',colors[k])
        key.disabled=!d.points.slice(d.begin,d.end+1).some(Boolean)
        if(key.disabled)key.textContent+=' · Sin posición'
        if(!key.disabled)routeMode.add(new Option('Permanencia · '+letter(k),'heat'+k))
        key.setAttribute('aria-pressed',String(!key.disabled))
        key.onclick=()=>{
          key.setAttribute('aria-pressed',String(key.getAttribute('aria-pressed')!=='true'))
          mark()
        }
      })
      const hasRoutes=routeMode.options.length>2
      $('compareMap').hidden=!hasRoutes
      setGraphsOnly(!hasRoutes)
      panel.hidden=false
      $('compareStatus').textContent=''
      $('alignZero').hidden=!['motion','event'].includes(mode)
      point.value=zeroPosition()
      draw()
  }
  const zeroPosition=()=>Math.round(-active.origin/active.duration*Number(point.max))
  $('alignZero').onclick=()=>{pause();point.value=zeroPosition();mark()}
  function draw(){
    if(!active||panel.hidden)return
    for(const [select,canvas] of plots)if(canvas.clientWidth)drawPlot(select,canvas)
    mark()
  }
  function drawPlot(select,canvas){
    const {duration,series,channels}=active
    const {name,summaries}=channels[select.value]
    canvas.setAttribute('aria-label',name+' por '+(active.mode==='percent'?'porcentaje de progreso':'tiempo en segundos'))
    const ctx=canvas.getContext('2d')
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=devicePixelRatio
    canvas.width=w*dpr;canvas.height=h*dpr;ctx.scale(dpr,dpr)
    const min=Math.min(...summaries.map(s=>s.min)),max=Math.max(...summaries.map(s=>s.max))
    ctx.fillStyle='#ccc';ctx.font='12px monospace'
    for(let j=0;j<5;j++){
      const y=12+j*(h-44)/4
      if(max!==min||j===2)ctx.fillText(fmt(max-(max-min)*j/4),0,y+3,62)
      ctx.fillRect(68,y,w-80,.4)
      if(w>440||j%2===0)ctx.fillText(fmt(active.origin+duration*j/4)+(active.mode==='percent'?'%':'s'),68+j*(w-80)/4-(j===4?46:0),h-6,48)
    }
    if(active.origin<0){
      const x=68-active.origin/duration*(w-80)
      ctx.save()
      ctx.setLineDash([4,4])
      ctx.strokeStyle='#e3eaf3aa'
      ctx.beginPath();ctx.moveTo(x,12);ctx.lineTo(x,h-32);ctx.stroke()
      ctx.restore()
    }
    if(select===signal)$('differences').replaceChildren()
    if(select===signal)for(const [key,label,metric,unit] of [['hub_v','Voltaje mínimo','min','V'],['loop_ms','Ciclo p95','p95','ms']]){
      const channel=channels.find(c=>c.name===key)
      if(!channel)continue
      const values=channel.summaries.map((s,k)=>{
        if(metric==='min')return s.min
        const d=series[k]
        const samples=d.rows.slice(d.begin,d.end+1).map(row=>row[s.i]).filter(Number.isFinite).sort((a,b)=>a-b)
        return samples[Math.ceil(.95*samples.length)-1]
      })
      const changes=values.map(x=>x-values[0])
      const largest=Math.max(...changes.map(Math.abs))
      const k=changes.findIndex(x=>Math.abs(x)===largest)
      add($('differences'),'p',label+' · '+(largest===0?'Igual en todas las sesiones':letter(k)+' presenta el mayor cambio, '+delta(changes[k])+' '+unit+' respecto a A')+' · '+values.map((v,i)=>letter(i)+' '+fmt(v)+' '+unit).join(' / '))
    }
    series.forEach(({rows,t,start,begin,end,source,offset,scale,cuts},k)=>{
      const s=summaries[k]
      ctx.strokeStyle=ctx.fillStyle=colors[k]
      ctx.lineWidth=1.6;ctx.setLineDash([[],[8,3],[3,3],[12,3,2,3],[5,5]][k])
      ctx.beginPath()
      let connected=false
      for(let j=begin;j<=end;j++){
        const value=rows[j][s.i]
        if(!Number.isFinite(value)){connected=false;continue}
        const x=68+((rows[j][t]-start)*scale+offset-active.origin)/duration*(w-80)
        const y=12+(max===min?0.5:(max-value)/(max-min))*(h-44)
        if(connected&&!cuts.has(j)&&source[j]===source[j-1]+1)ctx.lineTo(x,y)
        else{ctx.moveTo(x,y);ctx.fillRect(x-1,y-1,2,2)}
        connected=true
      }
      ctx.stroke()
      const diff=difference(name,s.mean,summaries[0].mean)
      if(select===signal)add($('differences'),'p',letter(k)+' · '+name+' · Media '+fmt(s.mean)+(k?' (Δ '+delta(diff)+')':'')+' · Mín '+fmt(s.min)+' · Máx '+fmt(s.max)+' · '+s.count+' válidas · '+s.missing+' ausentes'+(s.seconds!=null?' · '+fmt(s.seconds)+' s ponderados':'')).style.color=colors[k]
    })
  }
  function mark(){
    if(!active||panel.hidden)return
    const fraction=point.valueAsNumber/Number(point.max)
    const time=point.valueAsNumber===zeroPosition()?0:active.origin+fraction*active.duration
    const tracks=[]
    const heat=routeMode.value.startsWith('heat')
    $('multiScale').hidden=!heat
    $('multiTime').textContent=time.toFixed(2)+(active.mode==='percent'?' %':' s')
    for(const [,canvas,marker,read] of plots){
      marker.style.left=(68+fraction*(canvas.clientWidth-80))+'px'
      read.replaceChildren()
    }
    $('legend').replaceChildren()
    add($('legend'),'small','Lecturas más cercanas a '+fmt(time)+(active.mode==='percent'?' %':' s'))
    active.series.forEach(({rows,t,start,begin,end,name,scale,offset,length,points,cuts},k)=>{
      const local=(time-offset)/scale
      for(const [select,,,read] of plots){
        add(read,'span',letter(k)+' · —').style.color=colors[k]
      }
      const full=routeMode.value!=='cursor'
      const enabled=heat?routeMode.value==='heat'+k:$('routeKeys').children[k].getAttribute('aria-pressed')==='true'
      function route(marker,hideMarker=false){
        if(enabled)tracks.push({robot:active.series[k].robot,points,cuts,from:begin,to:full?end:marker,marker,color:colors[k],index:k,id:letter(k),rows,t,hideMarker})
      }
      if(local< -1e-8||local>length+1e-8){
        if(full||local>length)route(end,true)
        add($('legend'),'div',letter(k)+' · Fuera del intervalo · '+name).style.color=colors[k]
        return
      }
      const j=nearest(rows,t,begin,end,start+local)
      const next=rows[j][t]<start+local?j+1:j
      if(next>begin&&next<=end&&cuts.has(next)&&rows[next-1][t]<start+local&&start+local<rows[next][t]){
        route(next-1,true)
        add($('legend'),'div',letter(k)+' · Hueco sin lecturas · '+name).style.color=colors[k]
        return
      }
      route(j)
      for(const [select,,,read] of plots){
        read.children[k].textContent=letter(k)+' · '+fmt(rows[j][active.channels[select.value].summaries[k].i])
      }
      const i=active.channels[signal.value].summaries[k].i
      add($('legend'),'div',letter(k)+' · '+fmt(rows[j][i])+' a '+fmt(rows[j][t]-start)+' s · '+name).style.color=colors[k]
    })
    if($('routes').hidden)return
    field($('multiField'),tracks,heat)
    $('multiNote').textContent=heat?'Mapa de la sesión '+letter(Number(routeMode.value.slice(4)))+' · Centro del chasis':tracks.length+' recorridos · '+tracks.filter(track=>!track.hideMarker&&track.points[track.marker]).length+' con posición en este instante'
  }
  routeMode.onchange=()=>{
    $('routeKeys').hidden=routeMode.value.startsWith('heat')
    mark()
  }
  function setGraphsOnly(only){
    panel.classList.remove('wide')
    $('expandCompare').textContent='Ampliar campo'
    $('expandCompare').setAttribute('aria-pressed','false')
    $('compareMap').setAttribute('aria-pressed',String(only))
    $('compareMap').textContent=only?'Mostrar mapa':'Solo gráficas'
    $('routes').hidden=$('routeKeys').hidden=only
    panel.classList.toggle('signalsOnly',only)
  }
  $('compareMap').onclick=()=>{
    setGraphsOnly(!$('routes').hidden)
    draw()
  }
  $('expandCompare').onclick=()=>{
    const wide=panel.classList.toggle('wide')
    $('expandCompare').textContent=wide?'Ver gráficas':'Ampliar campo'
    $('expandCompare').setAttribute('aria-pressed',String(wide))
    draw()
    $('routes').scrollIntoView({block:'start'})
  }
  for(const [select,canvas] of plots){
    canvas.onclick=e=>{
      pause()
      point.value=point.max*(e.offsetX-68)/(canvas.clientWidth-80)
      mark()
    }
    select.onchange=()=>{
      select.title=select.selectedOptions[0].title
      manual[select===signal?0:1]=select.title
      draw()
    }
    new ResizeObserver(draw).observe(canvas)
  }
  new ResizeObserver(mark).observe($('multiField'))
  point.oninput=()=>{pause();mark()}

  $('multiPlay').onclick=()=>{
    if(frame){pause();return}
    if(point.value===point.max)point.value=0
    const seconds=active.mode==='percent'?Math.max(...active.series.map(s=>s.length)):active.duration
    let last=performance.now(),fraction=point.valueAsNumber/point.max
    $('multiPlay').textContent='Pausar'
    function tick(now){
      if(now-last>=32){
        fraction+=(now-last)*Number($('multiSpeed').value)/(seconds*1000)
        last=now
        point.value=fraction*point.max
        mark()
      }
      if(fraction>=1)pause()
      else frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  }
  function step(direction){
    pause()
    const {origin,duration,series}=active
    const time=origin+duration*point.valueAsNumber/point.max
    let next=direction>0?origin+duration:origin
    for(const {rows,t,start,begin,end,scale,offset} of series){
      const at=i=>(rows[i][t]-start)*scale+offset
      let j=nearest(rows,t,begin,end,start+(time-offset)/scale)
      while(j>=begin&&j<=end&&(at(j)-time)*direction<=duration/point.max/2)j+=direction
      if(j>=begin&&j<=end&&(at(j)-next)*direction<0)next=at(j)
    }
    point.value=(next-origin)/duration*point.max
    mark()
  }
  $('multiPrev').onclick=()=>step(-1)
  $('multiNext').onclick=()=>step(1)
  function toggle(id){
    const at=chosen.findIndex(d=>d.id===id)
    if(at<0)include({name:id.slice(51,-3),id})
    else{chosen.splice(at,1);reset()}
  }
  let initial=true
  function update(files){
    catalog.replaceChildren()
    for(const id of files)if(!id.endsWith('-Arranques_PSVD.csv.gz'))catalog.add(new Option(id.slice(51,-3),id))
    const next=[...catalog.options].find(o=>!chosen.some(d=>d.id===o.value))
    if(next)catalog.value=next.value
    $('add').disabled=chosen.length>=5||!next
    const preselect=initial
    initial=false
    if(preselect&&!chosen.length&&session&&files.includes(session)&&!session.endsWith('Arranques_PSVD.csv.gz')){
      catalog.value=session
      $('add').click()
    }else if(!chosen.length)reset()
  }
  return {update,toggle,pause,draw,refreshProfiles:reset}
}
