import test from 'node:test'
import assert from 'node:assert/strict'
import {measure} from './public/navigation.js'
import {envelope} from './public/plot.js'
const get=row=>row[0]
test('A/B ignores missing samples and respects reverse direction',()=>{
  const rows=[[2],[NaN],[4],[6]]
  assert.deepEqual(measure(rows,get,3,0,-2),[-4,2,2,6,4,Math.sqrt(8/3),3])
  assert.ok(Number.isNaN(measure(rows,get,0,0,0)[1]))
  assert.ok(Number.isNaN(measure(rows,get,1,3,1)[0]))
})
test('render preserves spikes and breaks inside one pixel',()=>{
  const rows=Array.from({length:50000},()=>[0])
  rows[12]=[90];rows[14]=[-13];rows[18]=[NaN]
  const {points,lo,hi}=envelope({rows},new Set([35]),0,rows.length-1,get,i=>i/100)
  assert.equal(lo,-13);assert.equal(hi,90)
  assert.deepEqual(points.filter(p=>p.v).map(p=>p.v),[90,-13])
  assert.equal(points.filter(p=>p.gap).length,3)
  assert.ok(points.length<2100)
})
import {readFileSync} from 'node:fs'
import {navigation} from './public/navigation.js'
import {banner} from './public/banner.js'
test('Sessions keeps the welcome banner and local CSV action without a featured route',t=>{
  const html=readFileSync(new URL('./public/index.html',import.meta.url),'utf8')
  const welcome=html.slice(html.indexOf('id="library"'),html.indexOf('id="sessionFilters"'))
  assert.match(welcome,/<div class="hero">[\s\S]*<h1>Telemetry <em>Lab<\/em><\/h1>/)
  assert.match(welcome,/id="file"/)
  const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{hidden:false}]))
  globalThis.document={getElementById:id=>ids.get(id)}
  t.after(()=>{delete globalThis.document})
  banner([],{})
  for(const id of ['preview','example','quickViews','guideExample'])assert.equal(ids.get(id).hidden,true)
  for(const id of ['library','drop','file'])assert.equal(ids.get(id).hidden,false)
})
test('overview, markers and incident navigation integrate with the session markup',t=>{
  const html=readFileSync(new URL('./public/index.html',import.meta.url),'utf8')
  const ctx={beginPath(){},moveTo(){},lineTo(){},fillRect(){},stroke(){}}
  const element=()=>Object.assign(new EventTarget(),{
    style:{},classList:{toggle(){}},clientWidth:420,clientHeight:60,
    append(){},replaceChildren(){},remove(){},setAttribute(){},getContext:()=>ctx,
    insertRow:()=>({insertCell:()=>({setAttribute(){}})})
  })
  const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]))
  const get=id=>ids.get(id)
  get('kind').value='all'
  globalThis.document=Object.assign(element(),{createElement:element,getElementById:get})
  globalThis.window=element()
  t.after(()=>{delete globalThis.document;delete globalThis.window})
  const rows=[[2],[3],[7],[5]],events=[{at:2,kind:'fault'}]
  const state={first:0,last:3,start:0,end:3,pos:0,time:i=>i/2,index:s=>Math.round(s*2)}
  const nav=navigation({rows,analysis:{events,cuts:new Set()},read:()=>state,pause(){},
    signals:()=>[{name:'channel',get:row=>row[0]}],jump:e=>{state.pos=e.at}})
  nav.draw()
  assert.equal(get('eventBack').disabled,true)
  get('pointA').onclick()
  get('eventForward').onclick()
  nav.cursor()
  assert.equal(state.pos,2)
  assert.equal(get('eventForward').disabled,true)
  get('pointB').onclick()
  assert.match(get('measureRead').textContent,/1 s/)
  assert.equal(get('measureTable').hidden,false)
  get('clearAB').onclick()
  assert.equal(get('measureTable').hidden,true)
})

import {unit,label} from './public/desk.js'
test('signal labels distinguish compatible units and unknown channels',()=>{
  assert.equal(unit('target_ticks_per_second'),'ticks/s')
  assert.equal(unit('error_ticks_s'),unit('target_ticks_per_second'))
  assert.notEqual(unit('hub_v'),unit('loop_ms'))
  assert.equal(unit('unknown_channel'),'')
  assert.equal(label('hub_v'),'Voltaje del Hub · V')
})
