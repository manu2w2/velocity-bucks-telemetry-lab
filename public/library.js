import {site} from './site.js'
const $=id=>document.getElementById(id)
const mx=new Intl.DateTimeFormat('es-MX',{timeZone:site.zone,day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
function element(tag,text,css){
  const e=document.createElement(tag)
  if(text!=null)e.textContent=text
  if(css)e.className=css
  return e
}
function spark(values){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 100 24')
  svg.setAttribute('aria-hidden','true')
  const path=document.createElementNS(svg.namespaceURI,'path')
  const points=values.filter(Number.isFinite)
  const low=Math.min(...points),range=Math.max(...points)-low||1
  let line=''
  values.forEach((v,k)=>{
    if(Number.isFinite(v))line+=(Number.isFinite(values[k-1])?'L':'M')+(2+k*96/(values.length-1))+' '+(21-18*(v-low)/range)
  })
  path.setAttribute('d',line)
  svg.append(path)
  return svg
}
export function sessionInfo(name){
  const m=name.match(/^teleop-(blue|red)-(\d{13})\.csv$/i)
  const date=m?Number(m[2]):0
  const side=m?.[1].toLowerCase()||'other'
  return {date,side,stamp:date?mx.format(date):'',label:side==='blue'?'Azul':side==='red'?'Roja':'CSV'}
}
export function library(toggle,save,updateComparison){
  let entries=[],selected=[],pool=[],recentIds=new Set(),mode='moving'
  function switchPool(value){
    mode=value
    for(const button of $('pools').children)button.setAttribute('aria-pressed',String(button.dataset.pool===mode))
    $('poolNote').hidden=mode!=='moving'
    pool=entries.filter(e=>mode==='all'||(recentIds.has(e.id)&&(mode==='recent'||e.stats?.moving)))
    updateComparison(pool.map(e=>e.id))
    filter()
  }
  for(const button of $('pools').children)button.onclick=()=>{
    for(const id of ['search','side','condition'])$(id).value=''
    switchPool(button.dataset.pool)
  }
  function sync(ids){
    selected=ids
    $('selection').textContent=ids.length?'('+ids.length+')':''
    $('review').disabled=ids.length<2
    $('review').textContent=ids.length?'Comparar selección ('+ids.length+'/5)':'Selecciona de 2 a 5 para comparar'
    for(const e of entries){
      e.box.checked=ids.includes(e.id)
      e.box.disabled=(!e.box.checked&&ids.length>=5)||e.derived
    }
  }
  function filter(){
    const needle=$('search').value.trim().toLowerCase(),side=$('side').value,condition=$('condition').value,key=$('sort').value
    const matches=pool.filter(e=>{
      if(side&&e.side!==side)return false
      if(needle&&!e.search.includes(needle))return false
      if(condition==='pose')return e.stats?.pose>0
      if(condition==='missing')return e.stats?.pose===0
      if(condition==='fault')return e.stats?.faults>0
      return true
    })
    const score=e=>key==='date'?e.date:e.stats?.[key]??-1
    matches.sort((a,b)=>score(b)-score(a)||b.date-a.date)
    $('archive').replaceChildren(...matches.map(e=>e.row))
    $('count').textContent=mode==='moving'&&!side&&!condition&&!needle?matches.length+' de los últimos '+recentIds.size+' TeleOp con movimiento sostenido':matches.length+' de '+pool.length+' registros'
    if(!matches.length){
      const clear=element('button',pool.length?'Restablecer filtros':'Ver archivo completo')
      clear.onclick=()=>{for(const id of ['search','side','condition'])$(id).value='';if(pool.length)filter();else switchPool('all')}
      $('archive').append(element('p','No se encontraron coincidencias.'),clear)
    }
  }
  for(const id of ['search','side','condition','sort'])$(id).oninput=filter
  return {sync,load(files,metrics,recent){
    recentIds=new Set(recent)
    entries=files.map(id=>{
      const name=id.slice(51,-3),stats=metrics[id]
      const {date,stamp,label,side}=sessionInfo(name)
      const href='?session='+encodeURIComponent(id)
      const row=element('article',null,'record '+side)
      const box=element('input'),derived=name==='Arranques_PSVD.csv'
      box.type='checkbox'
      box.setAttribute('aria-label','Comparar '+name)
      box.onchange=()=>toggle(id)
      if(derived)box.title='Exporta un ensayo individual para comparar.'
      const link=element('a',null,'recordName')
      link.href=href
      link.append(element('b',label),element('span',stamp||'Registro adicional'),element('small',name))
      if(stats?.active!=null)link.append(element('small',stats.pose?stats.active+' s en movimiento':'Sin posición','activity'))
      const identity=element('div',null,'identity')
      identity.append(box,link)
      row.append(identity)
      function stat(title,value){
        const item=element('div',null,'measure')
        item.append(element('small',title),element('span',value))
        row.append(item)
        return item
      }
      const secs=stats?.duration
      stat('Duración',secs==null?'—':secs<10?secs.toFixed(2)+' s':Math.floor(secs/60)+':'+String(Math.floor(secs%60)).padStart(2,'0'))
      const volts=stat('Mín. hub',stats?.minimum==null?'—':stats.minimum.toFixed(2)+' V')
      if(stats?.volts)volts.append(spark(stats.volts))
      stat('Cobertura',stats?.coverage==null?'—':stats.coverage+' %')
      stat('Fault',stats?.faults??'—').classList.toggle('fault',stats?.faults>0)
      const actions=element('div',null,'tools')
      const open=element('a','Abrir ↗'),csv=element('button','CSV ↓'),gz=element('a','GZIP')
      open.href=href
      csv.onclick=()=>save(id,name,csv)
      gz.href='/api/files?id='+encodeURIComponent(id)
      for(const el of [open,csv,gz])el.setAttribute('aria-label',el.textContent+' '+name)
      actions.append(open,csv,gz)
      row.append(actions)
      return {id,row,date,side,search:(name+' '+stamp+' '+label).toLowerCase(),stats,box,derived}
    })
    sync(selected)
    switchPool(!recent.length?'all':mode)
  }}
}
