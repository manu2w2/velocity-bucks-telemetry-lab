// Separate handles keep resize gestures out of the canvas pan/zoom handlers.
export function edge(handle,label,vertical,measure,limits,apply){
  const coord=vertical?'clientX':'clientY'
  const keys=vertical?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']
  handle.className='resizeEdge '+(vertical?'vertical':'horizontal')
  handle.tabIndex=0
  handle.setAttribute('role','separator')
  handle.setAttribute('aria-label',label)
  handle.setAttribute('aria-orientation',vertical?'vertical':'horizontal')
  handle.title=label+' · Arrastra o usa las flechas · Doble clic para restablecer'
  const update=()=>{
    const px=Math.round(measure())
    const [min,max]=limits()
    handle.setAttribute('aria-valuemin',Math.min(min,px))
    handle.setAttribute('aria-valuemax',Math.max(max,px))
    handle.setAttribute('aria-valuenow',px)
    handle.setAttribute('aria-valuetext',px+' px')
  }
  handle.onfocus=update
  function change(value){
    const [min,max]=limits()
    apply(value===null?null:Math.max(min,Math.min(max,value)))
    update()
  }
  let drag
  handle.onpointerdown=e=>{
    if(e.button!==0||drag)return
    handle.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,start:e[coord],size:measure()}
  }
  handle.onpointermove=e=>{
    if(drag?.id===e.pointerId)change(drag.size+e[coord]-drag.start)
  }
  handle.onlostpointercapture=()=>{drag=null}
  handle.ondblclick=()=>change(null)
  handle.onkeydown=e=>{
    if(!keys.includes(e.key)&&e.key!=='Home')return
    e.preventDefault()
    e.stopPropagation()
    change(e.key==='Home'?null:measure()+(e.key===keys[0]?-10:10))
  }
}
