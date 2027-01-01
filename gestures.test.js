import test from 'node:test'
import assert from 'node:assert/strict'
import {nearest} from './public/data.js'
import {bind,pan,zoom} from './public/gestures.js'

function state(times,start=0,end=times.length-1,first=0,last=times.length-1){
  const rows=times.map(t=>[t])
  return {first,last,start,end,time:i=>times[i],index:x=>nearest(rows,0,first,last,x)}
}

test('zoom uses time, anchors the pointer, and clamps to the trial',()=>{
  const s=state([-1,0,1,1.1,1.2,2,4,5,6,9,10,12],1,10,1,10)
  assert.deepEqual(zoom(s,5,.2),[2,8])
  assert.deepEqual(zoom(s,5,0),[1,7])
  assert.deepEqual(zoom(s,5,1),[7,10])
  assert.deepEqual(zoom(s,100,.5),[1,10])
  assert.deepEqual(zoom(s,.01,.38),[5,6])
})

test('pan preserves duration at trial boundaries and on irregular time axes',()=>{
  const s=state([0,.1,.2,1,2,3,4,6],3,5)
  assert.deepEqual(pan(s,-20),[0,4])
  assert.deepEqual(pan(s,1),[4,6])
  assert.deepEqual(pan(s,20),[6,7])
})

test('singles, duplicate timestamps and zero-duration groups',()=>{
  assert.deepEqual(zoom(state([4]),.1),[0,0])
  assert.deepEqual(zoom(state([1,1,1,1,1]),2),[1,3])
  assert.deepEqual(zoom(state([3,3,4,5,5]),100),[0,4])
  assert.deepEqual(pan(state([0,0,1,2,2],2,4),0),[2,4])
})

function fixture(){
  const canvas=new EventTarget()
  canvas.clientWidth=484
  canvas.getBoundingClientRect=()=>({left:0})
  canvas.setPointerCapture=()=>{}
  let removed=false
  canvas.after=()=>{}
  globalThis.document={createElement:()=>({style:{},remove:()=>{removed=true}})}
  const s=state(Array.from({length:101},(_,i)=>i),20,60)
  const ac=new AbortController()
  const log=[]
  bind(canvas,{read:()=>({...s}),signal:ac.signal,select:()=>false,pause:()=>{},hover:i=>log.push(['hover',i]),
    move:i=>log.push(['move',i]),preview:(a,b)=>{s.start=a;s.end=b},commit:()=>log.push(['commit'])})
  delete globalThis.document
  function send(type,x,extra={}){
    const event=Object.assign(new Event(type,{cancelable:true}),{clientX:x+72,clientY:0,pointerId:1,button:0,...extra})
    canvas.dispatchEvent(event)
    return event
  }
  return {send,range:()=>[s.start,s.end],log,stop:()=>{ac.abort();assert.ok(removed)}}
}

test('hover does not seek, click seeks, drag pans, Shift selects, double-click resets',()=>{
  const {send,range,log,stop}=fixture()
  send('pointermove',100)
  assert.deepEqual(log,[['hover',30]])
  send('pointerdown',200)
  send('pointerup',200)
  assert.deepEqual(log.at(-1),['move',40])
  send('pointerdown',200)
  send('pointermove',100)
  send('pointerup',100)
  assert.deepEqual(range(),[30,70])
  send('pointerdown',300,{shiftKey:true})
  send('pointermove',100)
  send('pointerup',100)
  assert.deepEqual(range(),[40,60])
  send('dblclick',100)
  assert.deepEqual(range(),[0,100])
  stop()
  send('pointermove',80)
  assert.deepEqual(log.at(-1),['commit'])
})

test('touch pinch ends once with no accidental seek',()=>{
  const {send,range,log,stop}=fixture()
  const second={pointerType:'touch',pointerId:2}
  send('pointerdown',100,{pointerType:'touch'})
  send('pointerdown',200,second)
  send('pointermove',300,second)
  send('pointerup',300,second)
  send('pointerup',100,{pointerType:'touch'})
  assert.deepEqual(range(),[25,45])
  assert.deepEqual(log.filter(([action])=>action!=='hover'),[['commit']])
  stop()
})

test('wheel burst commits once, small horizontal deltas accumulate',async()=>{
  const {send,range,log,stop}=fixture()
  for(let i=0;i<10;i++)send('wheel',200,{deltaX:2,deltaY:0})
  assert.deepEqual(range(),[22,62])
  send('wheel',100,{deltaX:0,deltaY:-200})
  assert.deepEqual(range(),[27,47])
  await new Promise(resolve=>setTimeout(resolve,200))
  assert.deepEqual(log.filter(([action])=>action==='commit'),[['commit']])
  stop()
})
