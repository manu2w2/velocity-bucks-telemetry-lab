import {center,FIELD,OVERHANG} from './geometry.js'
import {site} from './site.js'

// Downsample spatially, retaining turns and breaking the path on gaps.
export function trace(points,cuts){
  const parts=[]
  let last=null
  for(let i=0;i<points.length;i++){
    if(cuts.has(i)||!points[i])last=null
    if(!points[i])continue
    const [x,y]=center(points[i])
    if(x<0||y<0||x>FIELD||y>FIELD){last=null;continue}
    if(last&&Math.hypot(x-last[0],y-last[1])<1.6&&i!==points.length-1)continue
    parts.push((last?'L':'M')+(x+OVERHANG).toFixed(1)+' '+(144-y-OVERHANG).toFixed(1))
    last=[x,y]
  }
  return parts.join('')
}

export function featured(ids,metrics){
  const routes=ids.filter(id=>metrics[id]?.path)
  return routes.find(id=>id.slice(51,-3)===site.featured)||routes.find(id=>metrics[id].moving)||routes[0]
}

export function banner(ids,metrics){
  const $=id=>document.getElementById(id)
  const id=featured(ids,metrics)
  $('featured').hidden=!id
  if(!id)return
  const name=id.slice(51,-3),m=metrics[id]
  const path=$('routeArt')
  path.setAttribute('d',m.path)
  $('preview').hidden=false
  const end=path.getPointAtLength(path.getTotalLength())
  $('endPoint').setAttribute('cx',end.x)
  $('endPoint').setAttribute('cy',end.y)
  const s=Math.round(m.duration),duration=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  const side=name.startsWith('teleop-red-')?'Roja':name.startsWith('teleop-blue-')?'Azul':'CSV'
  $('exampleCaption').textContent=side+' · '+Math.floor(s/60)+' min '+s%60+' s'
  $('exampleCaption').style.borderColor=side==='Azul'?'#62bdff':side==='Roja'?'#ff6765':site.accent
  $('example').hidden=false
  $('example').textContent='Abrir Replay →'
  $('example').href=$('previewLink').href='?session='+encodeURIComponent(id)+'&view=route#scope'
  $('quickViews').hidden=false
  $('quickCharts').href='?session='+encodeURIComponent(id)+'#charts'
  $('quickControl').href='?session='+encodeURIComponent(id)+'#control'
  $('guideExample').hidden=false
  $('guideExample').href=$('example').href
  $('previewLink').setAttribute('aria-label','Ver recorrido de '+duration+' en Replay')
}
