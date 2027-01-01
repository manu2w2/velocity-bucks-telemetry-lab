import {workspace} from './desk.js'
import {configure,activeRobot} from './configure.js'
import {guide} from './guide.js'
import {site} from './site.js'
import {banner,trace,featured} from './banner.js'
import {overview} from './overview.js'
import {dashboard} from './lab.js'
import {setup} from './comparison.js'
import {profile} from './diagnostics.js'
import {processFile} from './process.js'
import {library,sessionInfo} from './library.js'
import {latestTeleOp,metricsFor} from './movement.js'
import {show} from './scope.js'

const $=id=>document.getElementById(id)
document.title=site.name+' Telemetry Lab'
document.documentElement.style.setProperty('--gold',site.accent)
$('brandName').textContent=site.name.toUpperCase()
$('brandNumber').textContent='FTC  #'+site.number
$('brandIntro').textContent=site.name
$('brandHome').href=site.home
$('brandHome').textContent=site.name+' #'+site.number+' ↗'
$('referenceRuns').textContent=site.historyRuns
$('referenceNote').hidden=!site.historyRuns
$('clockZone').textContent=site.zone==='America/Mexico_City'?'Ciudad de México':site.zone
if(['localhost','127.0.0.1'].includes(location.hostname)&&location.port==='4173'){
  $('labBrand').classList.add('demo')
  $('brandNumber').textContent='DEMO · 2 CSV SINTÉTICOS'
  $('brandIntro').textContent=site.name+' con registros simulados'
}
const brand=$('labBrand')
brand.setAttribute('aria-label',site.name+' · Inicio')
if(site.logo){
  brand.querySelector('img').src=site.logo
  document.querySelector('link[rel=icon]').href=site.logo
}else brand.querySelector('img').hidden=true
const params=new URLSearchParams(location.search)
const session=params.get('session')
const analysisAnchors=['report','scope','charts','control','timeline','inspect']
const generalMap=overview()
const archive=library(id=>compare.toggle(id),saveCSV,files=>compare.update(files))
const compare=setup(retrieve,session,archive.sync)
let current,data,playback,loadId=0,publicId
let noticeTimer
function notify(text,temporary=false){
  clearTimeout(noticeTimer)
  $('msg').textContent=text
  if(text&&!temporary&&!$('report').hidden){
    const close=document.createElement('button')
    close.textContent='×'
    close.setAttribute('aria-label','Cerrar aviso')
    close.onclick=()=>notify('')
    $('msg').append(close)
  }
  if(temporary)noticeTimer=setTimeout(()=>notify(''),5500)
}
async function openFile(input,id=null,restore=null){
  const ticket=++loadId
  notify('Leyendo sesión…')
  $('report').setAttribute('aria-busy','true')
  try{
    const file=await input
    if(ticket!==loadId)return
    const layout=activeRobot()
    const result=await processFile(file,id?undefined:layout)
    result.layout=layout
    if(ticket!==loadId)return
    playback?.pause()
    compare.pause()
    current=file;data=result;publicId=id
    if(!id&&!restore)history.replaceState(null,'',location.pathname)
    $('reportTab').hidden=false
    $('copy').hidden=$('viewLink').hidden=!id
    $('sessionTag').textContent=id?'ARCHIVO PÚBLICO · '+(sessionInfo(file.name).stamp||'CSV'):'ANÁLISIS LOCAL'
    $('name').textContent=file.name
    const info=sessionInfo(file.name)
    $('deskName').textContent=info.date?'TeleOp · '+info.label:file.name
    $('deskName').title=file.name
    $('deskMeta').textContent=(info.date?info.stamp.split(' ').slice(0,2).join(' ')+' · ':'')+profile(data).span.toFixed(2)+' s'
    $('report').hidden=false
    $('cloud').hidden=!site.publicUploads||Boolean(id)||!!data.skipped||!data.stats.some(s=>s.i!==data.t&&s.count)
    $('key').value=''
    $('publishStatus').textContent=''
    const opening=!restore&&(!id||!location.hash||analysisAnchors.includes(location.hash.slice(1)))
    if(opening)switchPane('report',false)
    dashboard(data)
    playback=show(data,download,restore||(id?params:null))
    for(const link of $('reportLinks').querySelectorAll('a')){
      const mode=link.hash.slice(1)
      if(['scope','charts','control'].includes(mode)){
        link.hidden=playback.initial==='report'||mode==='scope'&&!profile(data).valid
      }
    }
    if(id&&!restore)archive.remember(id)
    notify([data.skipped?data.skipped+' filas omitidas. Revisa el formato antes de publicar.':'',playback.warning].filter(Boolean).join(' '))
    if(opening){
      const anchor=location.hash.slice(1)||playback.initial
      if(!location.hash)history.replaceState(null,'','#'+anchor)
      switchPane(anchor)
    }else if($('analysisView').hidden)playback.pause()
    else if(restore)route()
  }catch(e){
    if(ticket===loadId)notify(e.message+(current?' Sigue abierta la sesión '+current.name+'.':''))
  }finally{if(ticket===loadId)$('report').removeAttribute('aria-busy')}
}
$('file').onchange=e=>{if(e.target.files.length)openFile(e.target.files[0]);e.target.value=''}
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')}
$('drop').ondragleave=()=>$('drop').classList.remove('drag')
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');openFile(e.dataTransfer.files[0])}
$('print').onclick=()=>{playback.pause();window.print()}
$('viewLink').onclick=$('copy').onclick=async()=>{
  const url=new URL(location.origin)
  url.searchParams.set('session',publicId)
  for(const [k,v] of Object.entries(playback.state()))url.searchParams.set(k,v)
  url.hash=playback.mode()
  try{await navigator.clipboard.writeText(url.href);notify('Enlace al instante copiado.',true)}
  catch{window.prompt('Copia este enlace al instante seleccionado',url.href)}
}
function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('download').onclick=()=>download(current,current.name)
$('json').onclick=()=>{
  const p=profile(data)
  const report={file:current.name,rows:data.rows.length,skipped:data.skipped,p95:data.p95,p99:p.p99,coverage:p.coverage,
    events:p.events.map(e=>({...e,seconds:data.rows[e.at][data.t],line:data.source[e.at]+2})),channels:data.stats.filter(s=>s.count)}
  download(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),current.name+'.json')
}
async function api(query='',body,name){
  const headers=body?{Authorization:'Bearer '+$('key').value.trim(),'X-Public':'yes','X-Name':name.replace(/[^\w.-]/g,'_')}:{}
  const listing=!body&&(!query||query.startsWith('?cursor='))
  const signal=listing?AbortSignal.timeout?.(15000):undefined
  const r=await fetch('/api/files'+query,{headers,body,signal,method:body?'POST':'GET'})
  if(!r.ok)throw Error(r.status===401?'Revisa tu clave privada.':'Error de archivo ('+r.status+')')
  return r
}
$('save').onclick=async()=>{
  const file=current
  $('save').disabled=true
  try{
    if(!$('key').value.trim())throw Error('Introduce la clave del equipo.')
    const body=await new Response(file.stream().pipeThrough(new CompressionStream('gzip'))).blob()
    if(body.size>4200000)throw Error('El archivo comprimido supera 4.2 MB. Solo se puede analizar localmente.')
    if(current!==file)return
    const {pathname}=await (await api('',body,file.name)).json()
    if(current===file){
      $('cloud').hidden=true
      $('key').value=''
      publicId=pathname
      $('copy').hidden=false
      $('sessionTag').textContent='ARCHIVO PÚBLICO'
      history.replaceState(null,'','?session='+encodeURIComponent(pathname))
      notify('Sesión publicada.')
    }
    await refresh()
  }catch(e){$('publishStatus').textContent=e.message}
  finally{$('save').disabled=false}
}
async function saveCSV(id,name,button){
  button.disabled=true
  button.textContent='…'
  try{download(await retrieve(id),name);button.textContent='CSV ↓'}
  catch{button.textContent='Reintentar'}
  finally{button.disabled=false}
}
const additions=new Map()
const retry=$('mapRetry')
retry.querySelector('button').onclick=refresh
async function refresh(){
  retry.hidden=true
  $('reload').disabled=true
  try{
    const index=fetch('/catalog.json',{signal:AbortSignal.timeout?.(15000)}).then(r=>r.json()).then(c=>{
      banner(Object.keys(c),c)
      return c
    }).catch(()=>({}))
    const files=[]
    try{
      let cursor
      do{
        const page=await (await api(cursor?'?cursor='+encodeURIComponent(cursor):'')).json()
        files.push(...page.files);cursor=page.cursor
      }while(cursor)
    }catch{
      const cached=await index,ids=Object.keys(cached)
      if(!ids.length)throw Error('No catalog')
      generalMap(ids,cached,latestTeleOp(ids))
      $('count').textContent='No se pudo actualizar el índice.'
      retry.querySelector('span').textContent='Mapa del catálogo incluido. Las sesiones pueden no estar disponibles.'
      retry.hidden=false
      return
    }
    const metrics=await index
    files.sort((a,b)=>sessionInfo(b.slice(51,-3)).date-sessionInfo(a.slice(51,-3)).date||b.localeCompare(a))
    const recent=latestTeleOp(files)
    const missing=files.filter(id=>metrics[id]?.startUs==null)
    const status=$('analyzing')
    let failed=0
    $('heatStatus').textContent='Preparando el mapa…'
    let hasBanner=!!featured(files,metrics)
    for(const id of missing){
      if(!additions.has(id)){
        status.hidden=false
        status.textContent=$('heatStatus').textContent='Analizando registros nuevos para el mapa…'
        try{
          const run=await processFile(await retrieve(id))
          const stats=metricsFor(run)
          if(!hasBanner&&stats.pose){
            const p=profile(run)
            stats.path=trace(p.points,p.cuts)
            hasBanner=!!stats.path
          }
          additions.set(id,stats)
        }
        catch{failed++;continue}
      }
      metrics[id]=additions.get(id)
    }
    status.hidden=!failed
    if(failed)status.textContent=failed+' sin evaluar. Puedes consultarlos en «Últimos 20 TeleOp» o volver a actualizar.'
    banner(files,metrics)
    archive.load(files,metrics,recent)
    generalMap(files,metrics,recent)
  }catch{
    $('heatStatus').textContent=$('count').textContent='No se pudo actualizar el índice.'
    retry.querySelector('span').textContent='Comprueba tu conexión.'
    retry.hidden=false
  }
  finally{$('reload').disabled=false}
}
async function retrieve(id){
  const r=await api('?id='+encodeURIComponent(id))
  const blob=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).blob()
  return new File([blob],id.slice(51,-3))
}
const views=['library','heatmap','comparePanel','analysisView','docs','robots']
function switchPane(anchor,scroll=true){
  const pane=analysisAnchors.includes(anchor)&&!$('report').hidden?'analysisView':
    anchor.startsWith('guide-')?'docs':['heatmap','comparePanel','docs','robots'].includes(anchor)?anchor:'library'
  if(playback?.initial==='report'&&['scope','charts','control'].includes(anchor))anchor='report'
  else if(anchor==='scope'&&data&&!profile(data).valid)anchor='charts'
  const working=pane==='analysisView'&&['scope','charts','control'].includes(anchor)
  workspace(working)
  document.body.dataset.pane=pane
  for(const id of views)$(id).hidden=id!==pane
  for(const link of $('workTabs').children){
    if(link.dataset.pane===pane)link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  }
  if(pane==='analysisView'){
    if(anchor==='inspect')$('inspect').open=true
    if(['scope','charts','control'].includes(anchor))playback?.setMode(anchor)
    if(!working)playback?.pause()
    playback?.redraw()
  }else playback?.pause()
  if(pane==='comparePanel')compare.draw()
  else compare.pause()
  const chapter=pane==='docs'?openGuide(anchor):null
  if(pane==='robots')$('robotOpen').setAttribute('aria-current','page')
  else $('robotOpen').removeAttribute('aria-current')
  if(working||anchor==='home'){window.scrollTo(0,0);return}
  if(scroll){
    const target=['control','charts'].includes(anchor)?$('scope'):$(anchor)
    const dest=pane==='docs'?chapter:target&&$(pane).contains(target)&&!target.hidden?target:$(pane)
    dest.scrollIntoView({block:'start'})
  }
}
function route(){
  const anchor=location.hash.slice(1)
  if(anchor==='main')return
  if(!anchor){
    switchPane(current?playback?.mode()||'report':'library',false)
    return
  }
  if(analysisAnchors.includes(anchor)&&$('report').hidden&&session)return
  switchPane(anchor)
}
window.addEventListener('hashchange',route)
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]')
  if(!a||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||a.hash==='#main')return
  if(a.hash===location.hash){e.preventDefault();route()}
})
$('review').onclick=()=>{
  history.pushState(null,'','#comparePanel')
  switchPane('comparePanel')
  $('runCompare').click()
}
const openGuide=guide()
configure(download,async()=>{
  compare.refreshProfiles()
  if(current&&playback)await openFile(current,publicId,new URLSearchParams(playback.state()))
})
route()
// Direct fragment navigation may run after modules and hide the chapter title behind the sticky tabs.
const initialHash=location.hash
if(initialHash.startsWith('#guide-')||initialHash==='#robots'){
  window.addEventListener('load',()=>{
    if(location.hash===initialHash)requestAnimationFrame(()=>{if(location.hash===initialHash)route()})
  },{once:true})
}
$('reload').onclick=refresh
document.addEventListener('visibilitychange',()=>{if(document.hidden){playback?.pause();compare.pause()}})
refresh()
if(session)openFile(retrieve(session),session)
