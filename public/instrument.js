import {tracking,detectSignals,terms,termSum,activeSamples} from './control.js'
import {brush} from './interval.js'
import {grouped} from './studio.js'

const $=id=>document.getElementById(id)
const fmt=x=>Number.isFinite(x)?String(+x.toPrecision(5)):'—'
const colors=['#efd05e','#6ae2d8','#ff977f','#b7afff']
const labels={applied:'Salida aplicada',request:'Salida solicitada',ff:'FF',p:'P',i:'I',d:'D'}
function chart(canvas,legend,actions){
  const marker=canvas.parentElement.querySelector('i')
  canvas.parentElement.querySelector('.brush')?.remove()
  brush(canvas,actions.at,actions.move,actions.zoom,actions.pause)
  let signals=[]
  function draw(series,{rows,t},cuts,start,end,band){
    legend.replaceChildren()
    signals=series.map(({name,color,get})=>{
      const item=document.createElement('span'),value=document.createElement('b')
      item.style.color=color
      item.append(name+' ',value)
      legend.append(item)
      return {get,color,value}
    })
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(w<=84||!h)return
    const ratio=Math.min(devicePixelRatio||1,2)
    canvas.width=w*ratio;canvas.height=h*ratio
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    ctx.font='11px Consolas,monospace'
    const from=rows[start][t],duration=rows[end][t]-from
    const x=i=>72+(duration?(rows[i][t]-from)/duration:(i-start)/(end-start||1))*(w-84)
    let lo=Infinity,hi=-Infinity
    for(const s of signals){
      for(let i=start;i<=end;i++){
        const v=s.get(rows[i])
        if(!Number.isFinite(v))continue
        const pad=s===signals[0]&&band?band:0
        lo=Math.min(lo,v-pad);hi=Math.max(hi,v+pad)
      }
    }
    ctx.fillStyle='#c0c6ca'
    if(!Number.isFinite(lo)){ctx.fillText('Sin lecturas en este intervalo',10,30);return}
    if(lo===hi){const pad=Math.abs(lo)*.05||1;lo-=pad;hi+=pad}
    const y=v=>13+(h-40)*(hi-v)/(hi-lo)
    for(let j=0;j<=4;j++){
      const v=lo+(hi-lo)*j/4
      ctx.fillStyle='#c0c6ca';ctx.fillText(fmt(v),4,y(v)+4,62)
      ctx.fillStyle='#ffffff22';ctx.fillRect(72,y(v),w-84,1)
    }
    const ticks=w>600?6:w>400?4:2
    for(let j=0;j<=ticks;j++){
      const left=72+(w-84)*j/ticks
      ctx.fillStyle='#ffffff0e';ctx.fillRect(left,11,1,h-36)
      ctx.textAlign=j===0?'left':j===ticks?'right':'center'
      ctx.fillStyle='#b9bfc3';ctx.fillText(fmt(from+duration*j/ticks)+' s',left,h-5,(w-84)/ticks)
    }
    if(band>0){
      // One closed strip per uninterrupted set of target readings.
      ctx.fillStyle='#d9b84b23'
      const read=signals[0].get
      for(let i=start;i<=end;i++){
        if(!Number.isFinite(read(rows[i])))continue
        const first=i
        ctx.beginPath();ctx.moveTo(x(i),y(read(rows[i])+band))
        while(i<end&&!cuts.has(i+1)&&Number.isFinite(read(rows[i+1]))){
          i++;ctx.lineTo(x(i),y(read(rows[i])+band))
        }
        for(let j=i;j>=first;j--)ctx.lineTo(x(j),y(read(rows[j])-band))
        ctx.closePath();ctx.fill()
      }
    }
    if(lo<0&&hi>0){ctx.fillStyle='#ffffff66';ctx.fillRect(72,y(0),w-84,1)}
    signals.forEach(({get,color},k)=>{
      ctx.strokeStyle=ctx.fillStyle=color
      ctx.lineWidth=1.6
      ctx.setLineDash(k===0&&signals.length>1?[6,4]:[])
      ctx.beginPath()
      let linked=false
      for(let j=start;j<=end;j++){
        const v=get(rows[j])
        if(!Number.isFinite(v)){linked=false;continue}
        if(!linked||cuts.has(j)){
          ctx.moveTo(x(j),y(v));ctx.fillRect(x(j)-1,y(v)-1,2,2)
        }else ctx.lineTo(x(j),y(v))
        linked=true
      }
      ctx.stroke()
    })
  }
  function mark(row,fraction){
    marker.style.left=72+(canvas.clientWidth-84)*fraction+'px'
    for(const s of signals)s.value.textContent=fmt(s.get(row))
  }
  return {draw,mark}
}

export function instrument(data,cuts,params,actions){
  const {stats,t,rows,layout}=data
  const numeric=stats.filter(s=>s.i!==t&&s.count)
  const options=numeric.map(s=>[s.name,s.i])
  const defaults=detectSignals(stats,t)
  const activeSet=activeSamples(data),onlyActive=$('pidActive')
  $('pidActiveFilter').hidden=!activeSet
  onlyActive.checked=!!activeSet&&(params?.has('active')?params.get('active')==='1':
    stats[defaults.goal]?.name==='effective_target_ticks_s'&&rows.some(row=>activeSet.has(row)))
  const inputs={goal:$('pidGoal'),actual:$('pidActual')}
  const weights={},trace=$('pidTrace'),band=$('pidBand'),step=$('pidStep')
  const upper=chart($('trackingChart'),$('trackingValues'),actions)
  const lower=chart($('effortChart'),$('effortValues'),actions)
  let result,lastStep=null
  const refresh=()=>{actions.pause();actions.refresh()}
  $('effortInputs').replaceChildren()
  $('pidWeights').replaceChildren($('pidReset'))
  $('pidChannels').open=false
  for(const [key,name] of Object.entries(labels)){
    const label=document.createElement('label')
    inputs[key]=document.createElement('select')
    label.append(name,inputs[key]);$('effortInputs').append(label)
  }
  for(const key of terms){
    const label=document.createElement('label'),input=document.createElement('input')
    input.type='number';input.min=0;input.max=5;input.step='any'
    const saved=Number(params?.get('factor_'+key)??1)
    input.value=Number.isFinite(saved)&&saved>=0&&saved<=5?saved:1
    input.onchange=refresh
    label.append(labels[key]+' × ',input)
    $('pidWeights').insertBefore(label,$('pidReset'))
    weights[key]=input
  }
  for(const [key,select] of Object.entries(inputs)){
    grouped(select,options,layout)
    select.prepend(new Option(key==='actual'||key==='goal'?'Elegir canal':'Sin asignar','-1'))
    const saved=params?.get('pid_'+key)
    select.value=saved===''?-1:numeric.find(s=>s.name===saved)?.i??defaults[key]
    select.onchange=()=>{lastStep=null;refresh()}
  }
  band.value=''
  const savedBand=params?.get('band')
  if(savedBand&&Number.isFinite(+savedBand)&&+savedBand>=0)band.value=savedBand
  band.onchange=refresh
  onlyActive.onchange=()=>{lastStep=null;refresh()}
  $('includeIdle').onclick=()=>{
    onlyActive.checked=false
    onlyActive.onchange()
  }
  trace.value=['output','terms','trial'].includes(params?.get('trace'))?params.get('trace'):'error'
  trace.onchange=refresh
  $('pidReset').onclick=()=>{for(const input of Object.values(weights))input.value=1;refresh()}
  const mapping=()=>Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,+input.value]))
  const factors=()=>Object.fromEntries(terms.map(k=>[k,weights[k].valueAsNumber]))
  function state(){
    const out={trace:trace.value,active:onlyActive.checked?'1':'0'}
    if(band.value)out.band=band.value
    for(const [k,i] of Object.entries(mapping()))out['pid_'+k]=stats[i]?.name??''
    for(const [k,v] of Object.entries(factors()))if(v!==1)out['factor_'+k]=v
    return out
  }
  function showStep(){
    const selected=result.steps[step.value]
    step.hidden=$('stepZoom').hidden=$('stepGo').hidden=!selected
    if(!selected){
      $('stepRead').textContent=$('includeIdle').hidden?
        'Sin escalones sostenidos en el rango. Amplía el intervalo o revisa la tolerancia.':
        'Los cambios sostenidos coinciden con la espera o con lecturas excluidas.'
      return
    }
    lastStep=selected.start
    const {overshoot,settle,duration}=selected
    $('stepRead').textContent='Sobrepaso '+fmt(overshoot)+' %   ·   Estable '+(settle===null?'sin confirmar':fmt(settle)+' s')+'   ·   Observación '+fmt(duration)+' s'
  }
  step.onchange=()=>{showStep();actions.move(lastStep)}
  $('stepGo').onclick=()=>actions.move(lastStep)
  $('stepZoom').onclick=()=>{
    const {start,before,end}=result.steps[step.value]
    let a=start-1
    while(a>before&&rows[start][t]-rows[a][t]<.5)a--
    actions.zoom(a,end);actions.move(start)
    $('trackingChart').scrollIntoView({block:'center'})
  }
  $('pidWorst').onclick=()=>{
    actions.move(result.worst)
    $('trackingChart').scrollIntoView({block:'center'})
  }
  function draw(start,end){
    const map=mapping(),active=terms.filter(k=>map[k]>=0)
    const notice=$('pidNotice')
    const hide=message=>{
      $('pidResult').hidden=true
      notice.hidden=false
      notice.textContent=message
    }
    $('pidBandNote').textContent='Canales en la misma unidad. La tolerancia automática es el 5 % del mayor objetivo absoluto visible.'
    if(numeric.length<2)return hide('Se necesitan dos señales numéricas además del tiempo. Puedes revisar este CSV en Solo gráficas.')
    if(map.goal<0||map.actual<0)return hide('Elige el objetivo y su medición para analizar el seguimiento.')
    if(map.goal===map.actual)return hide('El objetivo y la medición deben ser columnas distintas.')
    if(!band.validity.valid)return hide('Usa una tolerancia de cero o mayor, o deja el campo vacío para el cálculo automático.')
    const mask=onlyActive.checked?activeSet:null
    result=tracking(data,cuts,start,end,map,band.valueAsNumber,mask)
    if(!result?.count&&mask)return hide('Sin pares activos en el intervalo. Desmarca «Solo control activo» o amplía el rango.')
    if(!result?.count)return hide('No hay pares de lecturas válidas en este rango. Amplía el intervalo o cambia las señales.')
    $('pidResult').hidden=false
    const {count,tolerance,mae,rmse,bias,inside,peak,steps}=result
    band.placeholder='Auto · '+fmt(tolerance)
    const summary=$('controlStats')
    summary.replaceChildren()
    for(const [title,value] of [['Error absoluto medio',fmt(mae)],['RMSE',fmt(rmse)],['Sesgo',fmt(bias)],['Dentro de ±'+fmt(tolerance),fmt(inside*100/count)+' %'],['Error máximo',fmt(peak)]]){
      const cell=document.createElement('div'),text=document.createElement('strong')
      text.textContent=value;cell.append(title,text);summary.append(cell)
    }
    const read=k=>row=>row[map[k]]
    const signal=(name,color,get)=>({name,color,get:mask?row=>mask.has(row)?get(row):NaN:get})
    upper.draw([signal('Objetivo',colors[0],read('goal')),signal('Medición',colors[1],read('actual'))],data,cuts,start,end,tolerance)
    const selected=['request','applied',...active].filter(k=>map[k]>=0)
    const duplicate=new Set(selected.map(k=>map[k])).size!==selected.length
    const available=['request','applied','ff'].filter(k=>map[k]>=0)
    const views={error:true,output:available.length>0,terms:active.length>0,trial:active.length>0}
    for(const o of trace.options)o.disabled=!views[o.value]
    if(!views[trace.value])trace.value='error'
    for(const k of terms)weights[k].parentElement.hidden=!active.includes(k)
    const trial=trace.value==='trial',scale=factors()
    $('trial').hidden=!trial
    const invalid=active.some(k=>!(scale[k]>=0&&scale[k]<=5))
    const warnings=[]
    if(duplicate)warnings.push('Hay aportes o salidas repetidos. Asigna columnas distintas para compararlos.')
    if(trial&&invalid)warnings.push('Cada factor debe estar entre 0 y 5.')
    if(!active.length)warnings.push('Sin aportes asignados. Configura P, I, D o FF para probar factores.')
    notice.textContent=warnings.join(' ');notice.hidden=!warnings.length
    let series
    if(trial){
      series=duplicate||invalid?[]:[
        signal('Suma original',colors[0],row=>termSum(row,map)),
        signal('Con ajustes',colors[1],row=>termSum(row,map,scale))]
    }else if(trace.value==='error'){
      series=[signal('Objetivo − medición',colors[2],row=>row[map.goal]-row[map.actual])]
    }else{
      series=(trace.value==='terms'?active:available).map((k,j)=>signal(labels[k],colors[j],read(k)))
    }
    lower.draw(series,data,cuts,start,end)
    const notes=[count+' de '+(end-start+1)+(mask?' pares activos':' pares válidos')]
    if(!duplicate&&result.ffCount)notes.push('Media |salida − FF| '+fmt(result.gap))
    if(!duplicate&&result.paired)notes.push('Salida menor a la solicitada en '+fmt(100*result.limited/result.paired)+' % de '+result.paired+' pares')
    $('pidRead').textContent=notes.join('   ·   ')
    const allSteps=mask&&!steps.length?tracking(data,cuts,start,end,map,band.valueAsNumber).steps.length:0
    $('includeIdle').hidden=!allSteps
    $('includeIdle').textContent='Ver '+allSteps+(allSteps===1?' cambio':' cambios')+' con espera'
    step.replaceChildren(...steps.map((s,j)=>new Option(fmt(rows[s.start][t])+' s   /   '+fmt(s.from)+' → '+fmt(s.goal),j)))
    const keep=steps.findIndex(s=>s.start===lastStep)
    if(keep>=0)step.value=keep
    showStep()
  }
  function mark(pos,fraction){
    if($('pidResult').hidden)return
    upper.mark(rows[pos],fraction);lower.mark(rows[pos],fraction)
  }
  return {draw,mark,state,columns:()=>Object.values(mapping()).filter(i=>i>=0)}
}
