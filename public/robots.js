import {site} from './site.js'

export function starter(){
  return {name:site.name,width:site.robot.width,length:site.robot.length,
    pivotMm:site.robot.pivotMm,leftMm:site.robot.leftMm||0,
    systems:[
      {name:'Drivetrain',channels:['pivot_x_in','pivot_y_in','heading_deg','vx_ips','vy_ips','turn_dps','strafe','forward','turn','drive_ms']},
      {name:'Shooter',channels:['target_rpm','measured_rpm','power','standby']},
      {name:'Intake',channels:['intake_power','transfer_power','feed_state']},
      {name:'Control Hub',channels:['hub_v','loop_ms','pinpoint_ms','fault']}
    ]}
}

export function validate(raw){
  const label=(text,kind)=>{
    if(typeof text!=='string'||!text.trim()||text.trim().length>42||/[\x00-\x1f/\\]/.test(text))
      throw Error('Revisa el nombre de '+kind+' (1 a 42 caracteres, sin barras).')
    return text.trim()
  }
  const number=(v,min,max,field)=>{
    if(!Number.isFinite(v)||v<min||v>max)throw Error(field+' debe estar entre '+min+' y '+max+'.')
    return v
  }
  if(!Array.isArray(raw?.systems)||!raw.systems.length||raw.systems.length>24)
    throw Error('Elige entre 1 y 24 subsistemas.')
  const names=new Set(),fields=new Set()
  const systems=raw.systems.map((s,i)=>{
    const name=label(s?.name,'subsistema '+(i+1))
    if(names.has(name.toLowerCase()))throw Error('Subsistema repetido · '+name)
    names.add(name.toLowerCase())
    if(!Array.isArray(s.channels)||!s.channels.length)throw Error('Agrega un canal en '+name+'.')
    const channels=s.channels.map(c=>{
      if(typeof c!=='string'||!/^[a-zA-Z_][a-zA-Z0-9_.\/-]{0,79}$/.test(c)||c.includes('..')||c.endsWith('/')||c.includes('//'))
        throw Error('Canal inválido en '+name+'. Empieza con letra o _ y usa hasta 80 caracteres sin espacios.')
      if(['seconds','tiempo_s','tiempo_sesion_s'].includes(c))throw Error('El tiempo ya se incluye automáticamente.')
      if(fields.has(c))throw Error('Canal repetido · '+c)
      fields.add(c)
      return c
    })
    return {name,channels,enabled:s.enabled!==false}
  })
  if(fields.size>255)throw Error('El CSV admite hasta 255 canales además del tiempo.')
  if(!systems.some(s=>s.enabled))throw Error('Activa al menos un subsistema.')
  return {name:label(raw.name,'robot'),width:number(raw.width,.1,141.5,'El ancho'),length:number(raw.length,.1,141.5,'El largo'),
    pivotMm:number(raw.pivotMm,-2000,2000,'El desplazamiento frontal'),
    leftMm:number(raw.leftMm,-2000,2000,'El desplazamiento lateral'),systems}
}

export function enabled(robot){
  return robot.systems.filter(s=>s.enabled!==false)
}

export function sectionOf(name,robot){
  return robot&&enabled(robot).find(s=>s.channels.includes(name))?.name
}

export function registry(storage){
  const key='telemetry.robots.v1'
  let items=[validate(starter())],index=0,warning=''
  try{
    const raw=JSON.parse(storage.getItem(key)||'null')
    if(raw){
      if(!Array.isArray(raw.items)||!raw.items.length||raw.items.length>30||!Number.isInteger(raw.index)||!raw.items[raw.index])throw Error()
      items=raw.items.map(validate)
      index=raw.index
    }
  }catch{warning='Sin acceso a tus perfiles guardados. Exporta una copia JSON antes de salir.'}
  function update(all,next){
    if(all.length>30)throw Error('Máximo de 30 perfiles por navegador.')
    const checked=all.map(validate)
    if(!checked[next])throw Error('Selecciona un perfil válido.')
    const distinct=new Set(checked.map(p=>p.name.toLowerCase()))
    if(distinct.size!==checked.length)throw Error('Ese nombre de robot ya existe.')
    items=checked;index=next
    try{
      storage.setItem(key,JSON.stringify({index,items}))
      warning=''
    }catch{warning='Solo en memoria. Exporta el perfil como JSON antes de salir.'}
  }
  return {
    list:()=>items,active:()=>items[index],index:()=>index,notice:()=>warning,
    use:i=>update(items,i),
    save:r=>update(items.map((p,i)=>i===index?r:p),index),
    add:r=>update([...items,r],items.length),
    remove:()=>update(items.filter((_,i)=>i!==index),0)
  }
}
