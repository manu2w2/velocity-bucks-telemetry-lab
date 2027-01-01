const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))

// Keep the continuous window until the gesture ends. Rounding each wheel
// event to samples would make small trackpad deltas disappear at high zoom.
function windowOf(s){
  const {time,index,first,last,start,end}=s
  const flat=time(first)===time(last)
  const x=flat?i=>i:time
  const left=x(start),width=x(end)-left
  return {first,last,min:x(first),max:x(last),left,width,x,index:flat?Math.round:index}
}

function fit(w,left,width){
  width=clamp(width,0,w.max-w.min)
  return {...w,left:clamp(left,w.min,w.max-width),width}
}

function samples(w){
  const {first,last,min,max,left,width,index}=w
  if(first===last)return [first,last]
  const a=left<=min?first:index(left)
  const b=left+width>=max?last:index(left+width)
  if(a<b)return [a,b]
  // Always retain a line segment, including in a gap between samples.
  const i=clamp(w.x(a)>left+width/2?a-1:a,first,last-1)
  return [i,i+1]
}

export function zoom(state,seconds,ratio=.5){
  const w=windowOf(state)
  return samples(fit(w,w.left+(w.width-seconds)*ratio,seconds))
}

export function pan(state,seconds){
  const w=windowOf(state)
  return samples(fit(w,w.left+seconds,w.width))
}

function sampleAt(s,r){
  if(r<=0)return s.start
  if(r>=1)return s.end
  const t=s.time(s.start),span=s.time(s.end)-t
  return span?clamp(s.index(t+r*span),s.start,s.end):Math.round(s.start+r*(s.end-s.start))
}

export function bind(canvas,api){
  const {signal}=api
  const band=document.createElement('span')
  band.className='brush'
  band.hidden=true
  canvas.after(band)
  canvas.tabIndex=0
  const width=()=>Math.max(1,canvas.clientWidth-84)
  const ratio=e=>clamp((e.clientX-canvas.getBoundingClientRect().left-72)/width(),0,1)
  const on=(type,fn)=>canvas.addEventListener(type,fn,{signal,passive:false})
  const points=new Map()
  let drag,wheel,timer
  function finishWheel(){
    if(!wheel)return
    clearTimeout(timer)
    wheel=null
    api.commit()
  }
  signal.addEventListener('abort',()=>{clearTimeout(timer);band.remove()},{once:true})
  on('wheel',e=>{
    if(drag)return
    const s=api.read()
    if(s.first===s.last)return
    const unit=e.deltaMode===1?18:e.deltaMode===2?width():1
    const dx=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.shiftKey?e.deltaY:0
    if(wheel&&(s.first!==wheel.first||s.last!==wheel.last))finishWheel()
    const w=wheel||windowOf(s)
    if(!dx&&e.deltaY>0&&w.width>=w.max-w.min&&!wheel&&!e.ctrlKey)return
    e.preventDefault()
    if(!wheel){canvas.focus?.({preventScroll:true});api.pause();api.hover(null)}
    if(dx)wheel=fit(w,w.left+dx*unit*w.width/width(),w.width)
    else{
      const factor=Math.exp(clamp(e.deltaY*unit*(e.ctrlKey ? .012 : .0035),-1,1))
      const span=(w.width||((w.max-w.min)/(w.last-w.first)))*factor
      wheel=fit(w,w.left+(w.width-span)*ratio(e),span)
      // Do not accumulate excess inward zoom beyond two samples.
      if(s.end-s.start===1&&factor<1)wheel=windowOf(s)
    }
    api.preview(...samples(wheel))
    clearTimeout(timer)
    timer=setTimeout(finishWheel,160)
  })
  on('dblclick',e=>{
    finishWheel()
    const {first,last}=api.read()
    api.pause()
    api.preview(first,last)
    api.commit()
  })
  function pinch(){
    const [a,b]=points.values()
    return {middle:(ratio(a)+ratio(b))/2,distance:Math.max(8,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
  }
  on('pointerdown',e=>{
    if(e.button!==0||points.size>=2||points.size&&e.pointerType!=='touch')return
    finishWheel()
    api.pause()
    api.hover(null)
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId,e)
    const s=api.read()
    band.hidden=true
    if(points.size===2)drag={w:windowOf(s),pinch:pinch()}
    else drag={s,w:windowOf(s),anchor:ratio(e),select:e.shiftKey||api.select(),moved:false}
  })
  on('pointermove',e=>{
    if(!points.has(e.pointerId)){
      if(!drag&&!wheel&&e.pointerType!=='touch')api.hover(sampleAt(api.read(),ratio(e)),e)
      return
    }
    points.set(e.pointerId,e)
    const {w,anchor}=drag
    if(drag.pinch){
      const p=pinch(),span=w.width*drag.pinch.distance/p.distance
      api.preview(...samples(fit(w,w.left+w.width*drag.pinch.middle-span*p.middle,span)))
      return
    }
    const r=ratio(e),diff=anchor-r
    if(Math.abs(diff)*width()>=5)drag.moved=true
    if(!drag.moved)return
    if(drag.select){
      band.hidden=false
      band.style.left=72+Math.min(anchor,r)*width()+'px'
      band.style.width=Math.abs(diff)*width()+'px'
    }else api.preview(...samples(fit(w,w.left+w.width*diff,w.width)))
  })
  function end(e){
    if(!points.has(e.pointerId))return
    points.clear()
    band.hidden=true
    const {s,anchor,select,pinch,moved}=drag
    drag=null
    if(!pinch&&e.type==='pointerup'){
      const i=sampleAt(s,ratio(e))
      if(!moved){api.move(i);return}
      if(select){
        const j=sampleAt(s,anchor)
        if(i!==j)api.preview(Math.min(i,j),Math.max(i,j))
      }
    }
    api.commit()
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(type,end)
  on('pointerleave',()=>api.hover(null))
}
