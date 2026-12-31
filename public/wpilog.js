import {FIELD,center} from './geometry.js'
import {fields} from './data.js'
import {family} from './studio.js'

// WPILOG 1.0. Fixed 1-byte identifiers, 4-byte lengths and 8-byte
// timestamps fit the standard record header. Flush in bounded chunks.
function writer(){
  const utf8=new TextEncoder()
  const parts=[]
  let bytes,view,offset=0,entries=0
  function reserve(n){
    if(bytes&&offset+n<=bytes.length)return
    if(bytes)parts.push(bytes.subarray(0,offset))
    bytes=new Uint8Array(Math.max(n,65536))
    view=new DataView(bytes.buffer)
    offset=0
  }
  function append(b){bytes.set(b,offset);offset+=b.length}
  function word(x){view.setUint32(offset,x,true);offset+=4}
  function head(id,size,us){
    reserve(14+size)
    bytes[offset++]=0x7c
    bytes[offset++]=id
    word(size)
    word(us>>>0)
    word(Math.floor(us/4294967296))
  }
  reserve(12)
  append(utf8.encode('WPILOG'))
  bytes[offset++]=0;bytes[offset++]=1
  word(0)
  function start(name,type){
    const values=[name,type,''].map(x=>utf8.encode(x))
    head(0,17+values[0].length+values[1].length,0)
    bytes[offset++]=0
    word(++entries)
    for(const v of values){word(v.length);append(v)}
    return entries
  }
  function string(id,us,value){
    const b=utf8.encode(value)
    head(id,b.length,us);append(b)
  }
  function doubles(id,us,...values){
    head(id,8*values.length,us)
    for(const x of values){view.setFloat64(offset,x,true);offset+=8}
  }
  return {start,string,doubles,finish:()=>new Blob([...parts,bytes.subarray(0,offset)],{type:'application/octet-stream'})}
}

// Invert the FTC -> Pedro transform around the measured field centre.
// Input is the pivot, in inches and degrees. Output is chassis pose in m, rad.
export function poseFTC(point){
  const [x,y,h]=center(point)
  return [(FIELD/2-y)*.0254,(x-FIELD/2)*.0254,(h+90)*Math.PI/180]
}

export function wpilog(d,p,begin,end,columns,state){
  const log=writer()
  const {rows,t,stats,lines,source}=d
  const selected=[...new Set([...columns,d.v,stats.findIndex(s=>s.name==='loop_ms')])].filter(i=>stats[i]?.count&&i!==t)
  const keys=selected.map(i=>log.start('/Signals/'+family(stats[i].name,d.layout)+'/'+stats[i].name,'double'))
  const line=log.start('/Log/CSVRow','double')
  const clock=log.start('/Log/Seconds','double')
  const gap=log.start('/Log/Segment','double')
  const categorical=Number.isInteger(state)&&state>=0&&stats[state]?log.start('/States/'+stats[state].name,'string'):null
  let pose=null
  if(p.valid){
    for(const [name,schema] of Object.entries({
      Translation2d:'double x;double y',Rotation2d:'double value',
      Pose2d:'Translation2d translation;Rotation2d rotation'
    }))log.string(log.start('/.schema/struct:'+name,'structschema'),0,schema)
    pose=log.start('/Drive/Pose','struct:Pose2d')
  }
  let segment=0,prior
  for(let j=begin;j<=end;j++){
    const us=Math.round((rows[j][t]-rows[begin][t])*1e6)
    if(!Number.isSafeInteger(us)||us<0)throw Error('Tiempo fuera de rango para WPILOG.')
    if(j===begin||p.cuts.has(j))log.doubles(gap,us,++segment)
    log.doubles(line,us,source[j]+2)
    log.doubles(clock,us,rows[j][t])
    selected.forEach((i,k)=>log.doubles(keys[k],us,rows[j][i]))
    if(pose&&p.points[j])log.doubles(pose,us,...poseFTC(p.points[j]))
    if(categorical){
      const val=fields(lines[source[j]])[state]
      if(val!==prior||p.cuts.has(j))log.string(categorical,us,val)
      prior=val
    }
  }
  return log.finish()
}
