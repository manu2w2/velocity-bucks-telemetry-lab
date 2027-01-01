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
  let entries=[],selected=[],pool=[],recentIds=new Set(),mode='all'
  // Keep public identifiers only. Blocked storage falls back to the current tab.
  const prefix='telemetry:'+site.number+':'
  function read(key){
    try{
      const ids=JSON.parse(localStorage.getItem(prefix+key))
      if(Array.isArray(ids))return ids.filter(id=>typeof id==='string')
    }catch{}
    return []
  }
  const notice=element('small','No se pudo guardar en este navegador. Los cambios solo durarán en esta pestaña.')
  notice.hidden=true
  notice.setAttribute('role','status')
  $('pools').after(notice)
  function write(key,ids){
    try{localStorage.setItem(prefix+key,JSON.stringify([...ids]))}
    catch{notice.hidden=false}
  }
  const favorites=new Set(read('favorites'))
  let opened=read('opened')
  function remember(id){
    opened=[id,...opened.filter(other=>other!==id)].slice(0,20)
    write('opened',opened)
    if(mode==='opened')switchPool(mode)
  }
  const byOpening=new Option('Última apertura','opened')
  byOpening.hidden=true
  $('sort').add(byOpening)
  function switchPool(value){
    byOpening.hidden=value!=='opened'
    if(value==='opened'&&mode!==value)$('sort').value='opened'
    if(value!=='opened'&&$('sort').value==='opened')$('sort').value='date'
    mode=value
    $('pools').value=mode
    $('favorites').setAttribute('aria-pressed',String(mode==='favorites'))
    $('search').placeholder=mode==='all'?'Buscar en todo el archivo por nombre o fecha':'Buscar en '+$('pools').selectedOptions[0].text.toLowerCase()
    $('poolNote').hidden=mode!=='moving'
    pool=entries.filter(e=>{
      if(mode==='favorites')return favorites.has(e.id)
      if(mode==='opened')return opened.includes(e.id)
      return mode==='all'||(recentIds.has(e.id)&&(mode==='recent'||e.stats?.moving))
    })
    updateComparison(pool.map(e=>e.id))
    filter()
  }
  $('pools').onchange=e=>switchPool(e.target.value)
  $('favorites').onclick=()=>switchPool(mode==='favorites'?'all':'favorites')
  function sync(ids){
    selected=ids
    $('selection').textContent=ids.length?'('+ids.length+')':''
    $('review').hidden=!ids.length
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
    const score=e=>key==='opened'?-opened.indexOf(e.id):key==='date'?e.date:e.stats?.[key]??-1
    matches.sort((a,b)=>score(b)-score(a)||b.date-a.date)
    $('archive').replaceChildren(...matches.map(e=>e.row))
    $('count').textContent=matches.length===entries.length?'Explora '+matches.length+' registros de '+site.name:'Mostrando '+matches.length+' de '+entries.length+' registros'
    if(!matches.length){
      const clear=element('button',pool.length?'Restablecer filtros':'Ver archivo completo')
      clear.onclick=()=>{for(const id of ['search','side','condition'])$(id).value='';if(pool.length)filter();else switchPool('all')}
      const empty=mode==='favorites'?'Usa la estrella de una sesión para guardarla aquí.':
        mode==='opened'?'Aquí aparecerán las últimas 20 sesiones públicas que abras en este navegador.':null
      $('archive').append(element('p',(!pool.length&&empty)||'No se encontraron coincidencias.'))
      if(mode!=='all'){
        const all=element('button','Buscar en todo el archivo')
        all.onclick=()=>{switchPool('all');$('search').focus()}
        $('archive').append(all)
        clear.textContent='Restablecer filtros'
      }
      $('archive').append(clear)
    }
  }
  for(const id of ['search','side','condition','sort'])$(id).oninput=filter
  return {sync,remember,load(files,metrics,recent){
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
      link.title=stamp||name
      const identity=element('div',null,'identity')
      const star=element('button',null,'favorite')
      star.setAttribute('aria-label','Favorita · '+name)
      function paintStar(){
        const active=favorites.has(id)
        star.textContent=active?'★':'☆'
        star.title=active?'Quitar de favoritas':'Guardar en favoritas'
        star.setAttribute('aria-pressed',String(active))
      }
      paintStar()
      star.onclick=()=>{
        if(favorites.has(id))favorites.delete(id)
        else favorites.add(id)
        write('favorites',favorites)
        paintStar()
        if(mode==='favorites'){
          const next=row.nextElementSibling||row.previousElementSibling
          switchPool(mode)
          ;(next?.querySelector('.favorite')||$('favorites')).focus()
        }
      }
      identity.append(box,star,link)
      row.append(identity)
      function stat(title,value){
        const item=element('div',null,'measure')
        item.append(element('small',title),element('span',value))
        row.append(item)
        return item
      }
      const secs=stats?.duration
      stat('Duración',secs==null?'—':secs.toFixed(secs<10?2:1)+' s')
      stat('Movimiento',stats?.active==null||!stats.pose?'—':stats.active+' s')
      stat('Cobertura',stats?.coverage==null?'—':stats.coverage.toFixed(1)+' %')
      const volts=stat('Hub mín.',stats?.minimum==null?'—':stats.minimum.toFixed(2)+' V')
      if(stats?.volts)volts.append(spark(stats.volts))
      stat('Avisos',stats?.faults??'—').classList.toggle('fault',stats?.faults>0)
      const actions=element('div',null,'tools')
      const open=element('a','Abrir →'),csv=element('button','CSV ↓'),gz=element('a','GZIP')
      open.href=href
      csv.onclick=()=>save(id,name,csv)
      gz.href='/api/files?id='+encodeURIComponent(id)
      for(const el of [open,csv,gz])el.setAttribute('aria-label',el.textContent+' '+name)
      actions.append(open,csv,gz)
      row.append(actions)
      return {id,row,date,side,search:(name+' '+stamp+' '+label).toLowerCase(),stats,box,derived}
    })
    sync(selected)
    switchPool(!recent.length&&['moving','recent'].includes(mode)?'all':mode)
  }}
}
