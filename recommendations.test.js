import test from 'node:test'
import assert from 'node:assert/strict'
import {analyze} from './public/data.js'
import {compare} from './public/diagnostics.js'
import {recommend,initialView,recommendedComparison,restoreChannels} from './public/recommendations.js'

const plan=csv=>recommend(analyze(csv))
const route='seconds,hub_v,loop_ms,pivot_x_in,pivot_y_in,heading_deg,vx_ips,vy_ips,target_rpm,measured_rpm\n0,12,20,,,,0,0,500,450\n1,11,22,10,10,0,3,2,500,460\n2,12,19,22,14,0,0,4,500,489'
test('motion takes precedence over concurrent tracking and diagnostics',()=>{
  const p=plan(route)
  assert.equal(p.mode,'scope')
  assert.deepEqual(p.selected,['vx_ips','vy_ips'])
  assert.deepEqual(p.health,['hub_v','loop_ms'])
  assert.deepEqual(p.control,['target_rpm','measured_rpm'])
  assert.equal(p.order.length,new Set(p.order).size)
})
test('use positions when a velocity is missing or both are constant',()=>{
  const p=plan('seconds,center_x_in,center_y_in,heading_deg,vx_ips,vy_ips\n0,1,2,3,0,0\n1,5,2,4,0,0')
  assert.deepEqual(p.selected,['center_x_in','center_y_in'])
  assert.equal(p.mode,'scope')
})
test('fixed goal, relative trial time and changing measurement',()=>{
  const p=plan('ensayo,tiempo_s,velocidad_medida_ticks_s,objetivo_ticks_s,tiempo_sesion_s,hub_v\n1,0,20,50,120,12\n1,1,40,50,121,11\n2,0,32,50,141,12')
  assert.deepEqual(p.selected,['objetivo_ticks_s','velocidad_medida_ticks_s'])
  assert.equal(p.mode,'control')
  assert.deepEqual(p.order,['objetivo_ticks_s','velocidad_medida_ticks_s','hub_v'])
})
test('headers alone, incompatible signals and disjoint samples do not activate Control',()=>{
  for(const csv of [
    'seconds,target_rpm,measured_rpm\n0,0,0\n1,0,0',
    'seconds,target_rpm,measured_ticks_per_second\n0,20,0\n1,30,9',
    'seconds,setpoint,measurement\n0,1,\n1,,2\n2,2,\n3,,3'
  ])assert.equal(plan(csv).mode,'charts')
})
test('skip an idle controller if a second compatible pair has activity',()=>{
  const p=plan('seconds,target_rpm,measured_rpm,setpoint,actual\n0,0,0,80,15\n1,0,0,80,25')
  assert.equal(p.mode,'control')
  assert.deepEqual(p.control,['setpoint','actual'])
  assert.equal(plan('seconds,target_time_s,actual_time_s\n0,5,1\n1,5,2').mode,'report')
})
test('one changing signal, diagnostic-only and no plottable signal',()=>{
  const one=plan('seconds,trial_id,tiempo_s,temperature,session,cycle,burst_seconds,hub_v\n0,1,0,22,11,55,1,12\n1,2,1,23,12,56,2,11')
  assert.deepEqual(one.selected,['temperature'])
  assert.deepEqual(one.order,['temperature','hub_v'])
  assert.equal(plan('seconds,hub_v\n0,11\n1,11').title,'Diagnóstico')
  assert.equal(plan('seconds,tiempo_s,ensayo,ciclo,comment\n0,0,1,30,a\n1,1,1,31,b').mode,'report')
  assert.throws(()=>analyze('bad,signal\n1,2'),/seconds, tiempo_sesion_s o tiempo_s/)
})
test('explicit view and link selections precede automatic choices',()=>{
  const p=plan(route)
  assert.equal(initialView(p,new URLSearchParams('panel=control&row=2')),'control')
  assert.equal(initialView(p,new URLSearchParams('view=trace&row=2')),'scope')
  assert.equal(initialView(p,null),'scope')
  assert.deepEqual(restoreChannels(['x','y','z'],['x','y'],['missing','x',null]),{missing:['missing'],channels:['y','x','z']})
})
test('comparison uses only common channels despite different column orders',()=>{
  const second=analyze('seconds,vy_ips,heading_deg,vx_ips,loop_ms,pivot_x_in,pivot_y_in\n0,0,0,0,25,10,15\n1,2,2,3,24,11,18\n2,3,3,4,25,12,21')
  assert.deepEqual(recommendedComparison(compare([analyze(route),second])),['vx_ips','vy_ips'])
  const other=analyze('seconds,hub_v,cycle\n0,12,41\n1,11,42\n2,12,43')
  assert.deepEqual(recommendedComparison(compare([analyze(route),other])),['hub_v'])
})
test('comparison honors a common tracking pair in the selected intervals',()=>{
  const a=analyze('seconds,setpoint,measurement,hub_v\n0,1,0,12\n1,1,2,12\n2,1,1,11')
  const b=analyze('seconds,measurement,hub_v,setpoint\n0,3,11,3\n1,4,11,3\n2,1,10,3')
  assert.deepEqual(recommendedComparison(compare([a,b])),['setpoint','measurement'])
})
