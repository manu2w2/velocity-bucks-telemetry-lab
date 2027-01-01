import {site} from './site.js'
export function fields(line){
  if(!line.includes('"'))return line.split(',')
  const parts=[]
  let value='',quoted=false
  for(let i=0;i<line.length;i++){
    const c=line[i]
    if(c==='"'){
      if(quoted&&line[i+1]==='"'){value+='"';i++}
      else quoted=!quoted
    }else if(c===','&&!quoted){parts.push(value);value=''}
    else value+=c
  }
  return quoted?[]:[...parts,value]
}

export function bearing(x,y,weight){
  return Math.hypot(x,y)>weight*1e-10?Math.atan2(y,x)*180/Math.PI:NaN
}

export function summarize(rows,i,start=0,end=rows.length-1,name){
  const angular=name==='heading_deg'
  let cos=0,sin=0
  let min=Infinity,max=-Infinity,sum=0,count=0,low,high
  for(let j=start;j<=end;j++){
    const x=rows[j][i]
    if(!Number.isFinite(x))continue
    if(x<min){min=x;low=j}
    if(x>max){max=x;high=j}
    if(angular){
      cos+=Math.cos(x*Math.PI/180)
      sin+=Math.sin(x*Math.PI/180)
    }else sum+=x
    count++
  }
  return {i,min,max,low,high,mean:angular?bearing(cos,sin,count):sum/count,count,missing:end-start+1-count}
}

export function nearest(rows,t,start,end,time){
  let a=start,b=end
  while(a<b){
    const m=Math.floor((a+b)/2)
    if(rows[m][t]<time)a=m+1
    else b=m
  }
  return a>start&&time-rows[a-1][t]<=rows[a][t]-time?a-1:a
}

export function analyze(csv,config=site){
  if(csv.includes('\0')||csv.includes('\ufffd'))throw Error('Se necesita texto CSV en UTF-8.')
  if(csv.length>32000000||csv.trimEnd().split('\n',150002).length>150001)throw Error('Máximo 150 000 filas y 32 MB.')
  const [header,...lines]=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
  if(header.length>65536)throw Error('Encabezado demasiado largo.')
  const original=fields(header).map(x=>x.trim())
  const names=original.map(x=>Object.hasOwn(config.columns,x)?config.columns[x]:x)
  if(!names.length||names.length>256||names.some(x=>!x||x.length>150)||new Set(names).size!==names.length)
    throw Error('El encabezado necesita nombres de columna únicos y no vacíos (máximo 256).')
  if(lines.length*names.length>5000000)throw Error('Demasiadas celdas. Divide la sesión en dos CSV.')
  const t=['seconds','tiempo_sesion_s','tiempo_s'].map(k=>names.indexOf(k)).find(i=>i>=0)
  if(t===undefined)throw Error('No encontramos el tiempo. Usa una columna en segundos llamada seconds, tiempo_sesion_s o tiempo_s.')
  const v=names.indexOf('hub_v'),l=names.indexOf('loop_ms'),trial=names.indexOf('ensayo')
  const factors=names.map((name,i)=>i===t?config.timeScale:
    ['pivot_x_in','pivot_y_in','center_x_in','center_y_in'].includes(name)?config.positionScale:name==='heading_deg'?config.headingScale:1)
  const conversions=factors.flatMap((x,i)=>x===1?[]:[i])
  if(conversions.some(i=>!Number.isFinite(factors[i])||!factors[i]))throw Error('Conversión de unidades inválida.')
  const rows=[],source=[],groups=[],hasText=names.map(()=>false)
  let skipped=0
  for(const [i,line] of lines.entries()){
    if(line.length>65536)throw Error('Fila demasiado larga en la línea '+(i+2))
    const parts=fields(line)
    const row=parts.map(x=>x.trim()?Number(x):NaN)
    if(row.length!==names.length||!Number.isFinite(row[t])){skipped++;continue}
    for(let j=0;j<row.length;j++)if(!Number.isFinite(row[j])&&parts[j].trim())hasText[j]=true
    for(const col of conversions)row[col]*=factors[col]
    const label=parts[trial]||''
    if(!rows.length||groups.at(-1).label!==label||row[t]<rows.at(-1)[t]){
      groups.push({start:rows.length,label})
    }
    groups.at(-1).end=rows.length
    rows.push(row)
    source.push(i)
  }
  if(groups.length>2500)throw Error('Demasiados tramos. Revisa el orden temporal.')
  if(!rows.length)throw Error('Sin muestras válidas.')
  const initialZero=v>=0&&rows[0][v]===0&&rows[1]?.[v]>0
  if(initialZero)rows[0][v]=NaN
  const stats=names.map((name,i)=>({name,hasText:hasText[i],...summarize(rows,i,0,rows.length-1,name)}))
  const loops=rows.map(r=>r[l]).filter(Number.isFinite).sort((a,b)=>a-b)
  return {rows,original,stats,t,v,initialZero,skipped,groups,source,lines,p95:loops[Math.ceil(loops.length*.95)-1]}
}
