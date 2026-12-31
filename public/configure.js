import {starter,validate,enabled,registry} from './robots.js'
import {fields} from './data.js'
import {javaSource,opMode} from './java.js'

const $=id=>document.getElementById(id)
const store=registry({
  getItem:key=>localStorage.getItem(key),
  setItem:(key,data)=>localStorage.setItem(key,data)
})
export const activeRobot=store.active
export const robots=store.list

function systemRow(item){
  const el=$('systemTemplate').content.firstElementChild.cloneNode(true)
  const name=el.querySelector('input[type=text]'),on=el.querySelector('input[type=checkbox]')
  name.value=item.name
  on.checked=item.enabled!==false
  el.querySelector('textarea').value=item.channels.join(', ')
  el.querySelector('button').onclick=()=>{
    el.remove()
    $('robotForm').dispatchEvent(new Event('input'))
  }
  $('systems').append(el)
  return name
}

function read(){
  const raw={name:$('robotName').value}
  for(const id of ['width','length','pivotMm','leftMm'])raw[id]=$('robot-'+id).valueAsNumber
  raw.systems=Array.from($('systems').children,el=>({
    name:el.querySelector('input[type=text]').value,
    enabled:el.querySelector('input[type=checkbox]').checked,
    channels:el.querySelector('textarea').value.split(/[,\n]+/).map(n=>n.trim()).filter(Boolean)
  }))
  return validate(raw)
}

function diagram(){
  const sizes=['width','length','pivotMm','leftMm'].map(id=>$('robot-'+id).valueAsNumber)
  if(!sizes.every(Number.isFinite)||sizes[0]<=0||sizes[1]<=0)return
  const [w,h,f,l]=sizes
  const scale=Math.min(148/w,148/h,85*25.4/(Math.abs(l)||1),74*25.4/(Math.abs(f)||1))
  const x=120-w*scale/2,y=106-h*scale/2
  for(const [key,value] of Object.entries({x,y,width:w*scale,height:h*scale}))$('frameShape').setAttribute(key,value)
  $('frameFront').setAttribute('d','M'+x+' '+y+'h'+w*scale)
  $('frameOrigin').setAttribute('cx',120-l*scale/25.4)
  $('frameOrigin').setAttribute('cy',106-f*scale/25.4)
}
function fill(r){
  $('robotName').value=r.name
  for(const id of ['width','length','pivotMm','leftMm'])$('robot-'+id).value=r[id]
  $('systems').replaceChildren()
  r.systems.forEach(systemRow)
  diagram()
}

export function configure(download,changed){
  const selector=$('robotSelect')
  let draft=false,dirty=false
  const tell=msg=>$('profileMessage').textContent=[msg,store.notice()].filter(Boolean).join(' ')
  const leave=()=>!dirty||confirm('¿Descartar los cambios sin guardar del perfil?')
  function sync(msg){
    draft=dirty=false
    selector.replaceChildren(...robots().map((r,i)=>new Option(r.name,i)))
    selector.value=store.index()
    const robot=activeRobot(),systems=enabled(robot)
    $('robotLabel').textContent=robot.name
    $('robotDelete').disabled=robots().length<2
    $('javaProfile').textContent=robot.name+' · '+systems.length+' subsistemas · '+systems.flatMap(s=>s.channels).length+' canales'
    $('javaPreview').textContent=javaSource(robot)
    $('opPreview').textContent=opMode(robot)
    fill(robot)
    tell(msg)
  }
  sync('')
  const safe=fn=>async()=>{
    try{await fn()}catch(e){tell(e.message)}
  }
  $('robotForm').oninput=()=>{diagram();dirty=true;tell('Cambios sin guardar. La plantilla Java usa el último perfil guardado.')}
  selector.onchange=async()=>{
    if(!leave()){selector.value=store.index();return}
    store.use(Number(selector.value))
    sync('Perfil activo actualizado.')
    await changed()
  }
  $('robotNew').onclick=()=>{
    if(!leave())return
    draft=dirty=true
    const r=starter()
    r.name='Robot '+(robots().length+1)
    fill(r)
    selector.selectedIndex=-1
    $('robotDelete').disabled=true
    $('robotName').select()
    tell('Nuevo perfil. Elige un nombre y guarda para activarlo.')
  }
  $('robotUndo').onclick=()=>sync('Se recuperó el último perfil guardado.')
  $('robotDelete').onclick=safe(async()=>{
    if(robots().length<2||!confirm('¿Eliminar el perfil local «'+activeRobot().name+'»? Los CSV se conservarán.'))return
    store.remove()
    sync('Perfil eliminado.')
    await changed()
  })
  $('addSystem').onclick=()=>{
    systemRow({name:'',channels:[]}).focus()
    $('robotForm').dispatchEvent(new Event('input'))
  }
  $('robotForm').onsubmit=e=>{
    e.preventDefault()
    safe(async()=>{
      const robot=read()
      if(draft)store.add(robot)
      else store.save(robot)
      sync('Perfil aplicado. La plantilla Java está lista.')
      await changed()
    })()
  }
  $('robotExport').onclick=safe(()=>{
    const blob=new Blob([JSON.stringify(read(),null,2)],{type:'application/json'})
    download(blob,'robot-profile.json')
    tell('Se exportó una copia de la configuración.')
  })
  $('robotImport').onchange=safe(async()=>{
    const input=$('robotImport'),file=input.files[0]
    input.value=''
    if(!file||!leave())return
    if(file.size>65536)throw Error('El perfil supera 64 KB.')
    let object
    try{object=JSON.parse(await file.text())}catch{throw Error('El archivo no contiene JSON válido.')}
    const r=validate(object)
    draft=dirty=true
    selector.selectedIndex=-1
    $('robotDelete').disabled=true
    fill(r)
    tell('Perfil importado. Revisa el contenido y guárdalo con un nombre único.')
  })
  for(const [id,file] of [['javaPreview','RobotLog.java'],['opPreview','TelemetryExample.java']]){
    $(id+'Save').onclick=()=>download(new Blob([$(id).textContent],{type:'text/plain;charset=utf-8'}),file)
    $(id+'Copy').onclick=async()=>{
      try{
        await navigator.clipboard.writeText($(id).textContent)
        $('copyJavaNote').textContent=file+' copiado.'
      }catch{
        const range=document.createRange()
        range.selectNodeContents($(id))
        const selection=window.getSelection()
        selection.removeAllRanges();selection.addRange(range)
        $('copyJavaNote').textContent='Código seleccionado. Usa Ctrl+C o ⌘C.'
      }
    }
  }
}

export function subsystemView(d,plots,render){
  const select=$('systemFilter')
  const groups=enabled(d.layout||activeRobot()).map(s=>{
    const matches=s.channels.map(name=>d.stats.find(c=>c.name===name&&(c.count||c.hasText)&&c.i!==d.t)).filter(Boolean)
    return {...s,matches}
  }).filter(s=>s.matches.length)
  $('signalSystems').hidden=!groups.length
  select.replaceChildren(new Option('Elegir subsistema',''),...groups.map(({name,matches},i)=>new Option(name+' · '+matches.length,i)))
  $('systemValues').replaceChildren()
  let targets=[]
  select.onchange=()=>{
    const entries=select.value===''?[]:groups[select.value].matches
    $('systemValues').replaceChildren()
    let plot=0,state=false
    targets=entries.map(s=>{
      const button=document.createElement('button')
      const value=document.createElement('strong')
      button.append(s.name+' ',value)
      const text=!s.count
      button.title=text?'Mostrar en la banda de estados':'Mostrar en la primera gráfica'
      button.onclick=()=>{
        const target=text?$('discrete'):plots[0].select
        target.value=s.i
        render()
      }
      $('systemValues').append(button)
      if(text&&!state){$('discrete').value=s.i;state=true}
      if(!text&&plots[plot])plots[plot++].select.value=s.i
      return {value,i:s.i,text}
    })
    render()
  }
  return pos=>{
    let raw
    for(const item of targets){
      if(item.text){
        raw??=fields(d.lines[d.source[pos]])
        const label=raw[item.i]?.trim()||'—'
        item.value.textContent=label.length>60?label.slice(0,59)+'…':label
        continue
      }
      const x=d.rows[pos][item.i]
      item.value.textContent=Number.isFinite(x)?String(+x.toPrecision(5)):'—'
    }
  }
}
