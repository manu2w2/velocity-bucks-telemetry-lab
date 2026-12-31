import {analyze} from './public/data.js'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
const test=analyze('seconds,hub_v,loop_ms\n0,12,5\n1,,10\n2,11,7\nbad')
assert.equal(test.p95,10)
assert.equal(test.stats[test.v].mean,11.5)
assert.equal(test.skipped,1)
assert.throws(()=>analyze('foo\n1'))
for(const path of process.argv.slice(2)){
 const csv=readFileSync(path)
 const result=analyze(csv.toString())
 console.log(result.rows.length,result.skipped,gzipSync(csv).length)
 assert(result.rows.length>0)
}
import {nearest,fields,summarize} from './public/data.js'
assert.deepEqual(fields('1,"a,b","c""d"'),['1','a,b','c"d'])
const trials=analyze('ensayo,tiempo_s,tiempo_sesion_s,hub_v\n1,0,10,12\n1,1,11,\n2,0,14,10')
assert.equal(trials.t,2)
assert.equal(trials.groups.length,2)
assert.equal(summarize(trials.rows,3,0,1).missing,1)
assert.equal(summarize(trials.rows,3).low,2)
assert.equal(nearest([[0],[1],[1],[4]],0,0,3,1),1)
assert.equal(nearest(trials.rows,2,0,2,13.4),2)
assert.equal(analyze('seconds,x\n1,1\n0,2').groups.length,2)
import {compare,diagnose} from './public/diagnostics.js'
const a=analyze('seconds,hub_v,fault\n10,12,\n11,11,"error, test"\n12,0,')
const b=analyze('seconds,hub_v\n0,13\n1,14')
const comp=compare([a,b])
assert.equal(comp.duration,1)
assert.deepEqual(comp.channels[0].summaries.map(s=>s.mean),[11.5,13.5])
assert(diagnose(a).some(m=>m.includes('error, test')&&m.includes('fila 3')))
assert.throws(()=>compare([a,trials]))
assert.throws(()=>compare([a,analyze('seconds,other\n0,1\n1,2')]))
const irregular=analyze('seconds,hub_v,loop_ms\n'+Array.from({length:30},(_,i)=>[i===29?40:i,i===29?3:12+i%3/10,i===29?80:4+i%2].join(',')).join('\n'))
assert.equal(diagnose(irregular).filter(m=>m.includes('fila 31')).length,1)
const continuous=analyze('seconds,hub_v,loop_ms\n'+Array.from({length:30},(_,i)=>[i,i===29?3:12+i%3/10,i===29?80:4+i%2].join(',')).join('\n'))
assert.equal(profile(continuous).events.filter(e=>e.kind==='stat').length,2)
const zero=analyze('seconds,hub_v\n0,0\n1,12\n2,11')
assert.equal(zero.stats[zero.v].min,11)
assert.equal(zero.lines[0],'0,0')
assert.equal(a.stats[a.v].min,0)
import {profile,weighted} from './public/diagnostics.js'
assert.equal(compare([a,b],'full').duration,2)
assert.equal(compare([a,b],'percent').duration,100)
assert.equal(compare([a,b],'manual',true,[[1,2],[0,1]]).channels[0].summaries[0].mean,5.5)
assert.throws(()=>compare([a,b],'event'))
assert.equal(compare([a,a],'event').origin,-1)
const gap=analyze('seconds,hub_v,fault\n0,10,\n1,12,x\n2,10,x\n12,30,x\n13,30,')
assert.equal(weighted(gap,gap.v,0,4).seconds,3)
assert.equal(profile(gap).events.filter(e=>e.kind==='fault').length,1)
assert.equal(profile(gap).coverage,300/13)
assert.equal(profile(gap).valid,0)
assert.equal(profile(trials).span,1)
assert.equal(weighted(trials,trials.v,0,2).seconds,0)
import {FIELD,OVERHANG} from './public/geometry.js'
assert.equal(FIELD+2*OVERHANG,144)
const bounds=analyze('seconds,pivot_x_in,pivot_y_in,heading_deg\n0,0,0,0\n1,141.5,141.5,90\n2,142,0,0')
assert.deepEqual(profile(bounds).events.map(e=>e.at),[2])
import {center,PIVOT,occupancy} from './public/geometry.js'
assert.deepEqual(center([35,134.5-PIVOT,-90]),[35,134.5,-90])
assert.deepEqual(center([20+PIVOT,30,0]),[20,30,0])
const track={from:0,to:4,points:[[4,4,0],[4,4,0],[4,4,0],null,[4,4,0]],cuts:new Set([2]),rows:[[0],[2],[10],[11],[12]],t:0}
const heat=occupancy(track)
assert.equal(heat[49],2)
assert.equal(heat.reduce((sum,n)=>sum+n,0),2)
const wrap=analyze('seconds,heading_deg\n0,179\n1,-179')
assert.equal(Math.abs(wrap.stats[1].mean),180)
assert.equal(Math.abs(weighted(wrap,1,0,1).mean),180)
assert(Number.isNaN(analyze('seconds,heading_deg\n0,0\n1,180').stats[1].mean))
assert.throws(()=>analyze('seconds,x,x\n0,1,2'))
assert.throws(()=>analyze('seconds,\n0,1'))
assert.throws(()=>analyze('seconds,x\n0,\0'))
assert.throws(()=>analyze('seconds,x\n'+'0,1\n'.repeat(150001)))
assert.equal(analyze('seconds,x\n\n0,1\n').source[0],1)
console.log('OK · datos, intervalos, diagnóstico, geometría, medias y comparación')
import {movement,latestTeleOp} from './public/movement.js'
const trackRun=(x,samples=41)=>analyze('seconds,pivot_x_in,pivot_y_in,heading_deg\n'+Array.from({length:samples},(_,i)=>[i/4,x(i),40,0].join(',')).join('\n'))
assert.equal(movement(trackRun(i=>10+i*2)).active,10)
assert.equal(movement(trackRun(i=>10+i*2)).moving,true)
assert.equal(movement(trackRun(i=>10+i*2,20)).moving,false)
assert.equal(movement(trackRun(i=>20+i%2*.1)).moving,false)
assert.equal(movement(trackRun(i=>20+100*(i%2))).moving,false)
assert.equal(movement(trackRun(i=>i<10?'':20+i*2)).moving,false)
assert.equal(movement(trackRun(i=>i<10?160:20+i*2)).moving,false)
assert.equal(movement(trackRun(i=>20+Math.min(i,24)*2,161)).moving,false)
assert.equal(movement(b).moving,false)
const publicName=name=>'x'.repeat(51)+name+'.gz'
const sampleRuns=Array.from({length:21},(_,i)=>publicName('teleop-red-'+(1798500000000+i)+'.csv'))
assert.deepEqual(latestTeleOp([publicName('Arranques_PSVD.csv'),...sampleRuns]),sampleRuns.slice(1).reverse())
console.log('OK · actividad, cobertura y orden de los últimos 20 TeleOp')
import {compactGrid,combineGrids} from './public/geometry.js'
const smallRun={from:0,to:4,points:[[4+PIVOT,4,0],[4+PIVOT,4,0],[7+PIVOT,4,0],[4+PIVOT,4,0],[4+PIVOT,4,0]],cuts:new Set(),rows:[[0],[1],[4],[7],[8]],t:0}
const smallGrid=compactGrid(smallRun)
assert.equal(smallGrid.startCell,49)
assert.equal(smallGrid.startUs,4000000)
const joint=combineGrids([smallGrid,compactGrid(track),{grid:[]},undefined])
assert.equal(joint.used,2)
assert.equal(joint.missing,1)
assert.equal(joint.total,10)
assert.equal(joint.visits[49],2)
assert.equal(joint.seconds[49],7)
assert.equal(joint.seconds[50],3)
const afterStart=combineGrids([smallGrid,compactGrid(track)],true)
assert.equal(afterStart.total,4)
assert.equal(afterStart.seconds[49],1)
assert.equal(afterStart.used,1)
assert.equal(afterStart.visits[49],1)
assert.equal(compactGrid({...smallRun,points:[[4,4,0],[200,4,0]],to:1}).grid.length,0)
assert.equal(combineGrids([]).total,0)
console.log('OK · mapa conjunto, conteo por archivo, límites, huecos y regreso al inicio')
import {longestStay} from './public/geometry.js'
const stayData={rows:smallRun.rows,t:0}
assert.deepEqual(longestStay(stayData,smallRun,49,false),{begin:0,end:1,seconds:4})
assert.deepEqual(longestStay(stayData,smallRun,49,true),{begin:3,end:3,seconds:1})
assert.equal(longestStay(stayData,smallRun,10,false),null)
const mapped=analyze('ms,x,y,rad,battery\n0,2.54,5.08,0,13\n1000,5.08,7.62,3.141592653589793,12',{
  columns:{ms:'seconds',x:'pivot_x_in',y:'pivot_y_in',rad:'heading_deg',battery:'hub_v'},
  timeScale:.001,positionScale:1/2.54,headingScale:180/Math.PI
})
assert.equal(mapped.rows[1][mapped.t],1)
assert.equal(mapped.original[1],'x')
assert.equal(mapped.stats[1].name,'pivot_x_in')
assert.equal(mapped.rows[1][3],180)
assert(Math.abs(mapped.rows[1][1]-2)<1e-6)
assert.equal(mapped.stats[mapped.v].min,12)
assert.equal(profile(mapped).valid,2)
console.log('OK · visitas por celda, columnas, unidades y valores originales')
import {zoneGrid,zoneSizes,zoneCenter,zoneStays,differenceGrid} from './public/geometry.js'
import {distribution,intervalRows} from './public/interval.js'
for(const size of zoneSizes){
  const grouped=combineGrids([smallGrid,compactGrid(track)],true,size)
  assert.equal(grouped.total,4)
  assert.equal(grouped.share.reduce((sum,x)=>sum+x),100)
  assert.equal(grouped.seconds.length,(144/size)**2)
}
const combined=combineGrids([smallGrid,compactGrid(track)],false,12)
assert.equal(combined.visits[0],2)
assert.equal(combined.seconds[0],10)
assert.deepEqual(zoneCenter(29,12),[64.75,28.75])
assert.throws(()=>zoneGrid(smallGrid,false,9))
const shortGrid={grid:[49,1000000]}
const longGrid={grid:[49,10000000,50,90000000]}
const average=combineGrids([shortGrid,longGrid,{grid:[]},null])
assert.equal(average.used,2)
assert.equal(average.share[49],55)
assert.equal(average.share[50],45)
const delta=differenceGrid(zoneGrid(shortGrid),zoneGrid(longGrid))
assert.equal(delta.change[49],-90)
assert.equal(delta.change[50],90)
assert.equal(delta.change.reduce((sum,x)=>sum+x),0)
assert.equal(differenceGrid(zoneGrid(longGrid),zoneGrid(shortGrid)).change[49],90)
assert.throws(()=>differenceGrid(zoneGrid(shortGrid),zoneGrid({grid:[]})))
assert.deepEqual(zoneStays(stayData,smallRun,49),[{begin:0,end:1,seconds:4},{begin:3,end:3,seconds:1}])
assert.deepEqual(zoneStays(stayData,smallRun,0,true,12),[{begin:2,end:3,seconds:4}])
assert.deepEqual(zoneStays(stayData,{...smallRun,cuts:new Set([2])},0,false,12),[{begin:0,end:0,seconds:1},{begin:2,end:3,seconds:4}])
const signal=[[0,1],[1,null],[2,3],[3,4],[4,7],[5,NaN]]
const dist=distribution(signal,1,0,5)
assert.deepEqual([dist.p05,dist.p50,dist.p95,dist.n],[1,3,7,4])
assert.deepEqual(dist.bins.map(b=>b.indices),[[0,2],[3,4]])
assert.equal(distribution(signal,1,1,1),null)
assert.deepEqual(distribution([[7],[7]],0,0,1).bins,[{min:7,max:7,indices:[0,1]}])
assert.deepEqual(intervalRows(signal,0,1,4,0,3.2),[1,3])
assert.equal(intervalRows(signal,0,1,4,1.1,1.2),null)
assert.equal(intervalRows(signal,0,1,4,3,2),null)
assert.equal(intervalRows(signal,0,1,4,NaN,3),null)
console.log('OK · duración por zona, porcentajes, diferencias, visitas, distribuciones e intervalos')
import {trace,featured} from './public/banner.js'
import {motionAnchor} from './public/diagnostics.js'
import {routeSample,distanceIndex,segments,deltaRead} from './public/studio.js'
import {wpilog,poseFTC} from './public/wpilog.js'
const movementLog=analyze('seconds,pivot_x_in,pivot_y_in,heading_deg,hub_v,loop_ms,cell\n'+[0,1,2,3,4,5].map((x,i)=>[i,x+PIVOT+20,18,0,12-i/10,30,i<4?'práctica':'B'].join(',')).join('\n'))
const mp=profile(movementLog)
assert.equal(motionAnchor(mp).at,4)
assert.equal(motionAnchor({...mp,cuts:new Set([3])}),null)
assert.equal(motionAnchor({...mp,points:mp.points.map((p,i)=>i===2?null:p)}),null)
assert.equal(compare([movementLog,movementLog],'motion').origin,-4)
assert.throws(()=>compare([movementLog,test],'motion'),/4 in/)
assert.equal(routeSample(mp.points,0,5,1,24.25/144,1-19.25/144),3)
assert.equal(routeSample(mp.points,0,5,1,.9,.8),-1)
const distance=distanceIndex(mp.points,new Set([2]))
assert.equal(distance.length[5],4)
assert.equal(distance.lost[5],1)
assert.match(deltaRead(movementLog,[4],distance,4,0),/Distancia parcial 3 in/)
assert.equal(segments(['A','A','B','B'],new Set([3]),0,3).length,3)
assert.equal(trace(mp.points,new Set([3])).match(/M/g).length,2)
assert.equal(featured(['one','two'],{one:{path:'M0 0'},two:{path:'M1 1',moving:true}}),'two')
assert.deepEqual(poseFTC([70.75+PIVOT,70.75,0]),[0,0,Math.PI/2])
const binary=Buffer.from(await wpilog(movementLog,mp,1,4,[4,5],6).arrayBuffer())
assert.equal(binary.toString('ascii',0,6),'WPILOG')
assert.equal(binary.readUInt16LE(6),256)
const exported=new Map()
let lastTime=0
for(let offset=12;offset<binary.length;){
  assert.equal(binary[offset],124)
  const key=binary[offset+1],size=binary.readUInt32LE(offset+2)
  const timestamp=Number(binary.readBigUInt64LE(offset+6))
  assert(timestamp>=lastTime)
  lastTime=timestamp
  const value=binary.subarray(offset+14,offset+14+size)
  assert.equal(value.length,size)
  if(!key){
    const name=value.toString('utf8',9,9+value.readUInt32LE(5))
    exported.set(value.readUInt32LE(1),{name,values:[]})
  }else exported.get(key).values.push(value)
  offset+=size+14
}
const channel=name=>[...exported.values()].find(e=>e.name===name).values
assert.equal(lastTime,3000000)
assert.equal(channel('/Drive/Pose').length,4)
assert.deepEqual(channel('/Log/CSVRow').map(b=>b.readDoubleLE()),[3,4,5,6])
assert.deepEqual(channel('/States/cell').map(x=>x.toString()),['práctica','B'])
console.log('OK · estado, distancia con cortes, alineación por movimiento, campo y WPILOG 1.0')

import {starter,validate,enabled,registry,sectionOf} from './public/robots.js'
import {javaSource,opMode} from './public/java.js'
import {boundary} from './public/geometry.js'
const standard=validate(starter())
const custom=structuredClone(standard)
custom.name='Junior'
custom.systems.push({name:'Elevador',channels:['height_in','lift_status'],enabled:true})
custom.systems[1].enabled=false
custom.width=17
custom.length=19
custom.pivotMm=25.4
custom.leftMm=-12.7
assert.equal(enabled(custom).length,4)
assert.match(javaSource(custom),/"height_in"/)
assert(!javaSource(custom).includes('target_rpm'))
assert.match(opMode(custom),/class TelemetryExample/)
assert.match(opMode(custom),/log\.put\("lift_status", value_lift_status\)/)
assert(!opMode(custom).includes('target_rpm'))
const noHub={...custom,systems:custom.systems.slice(-1)}
assert(!opMode(noHub).includes('VoltageSensor'))
const textInput=analyze('seconds,height_in,lift_status,missing\n0,0,Abajo,\n0.5,4,Elevando,')
assert.equal(textInput.stats[2].hasText,true)
assert.equal(textInput.stats[3].hasText,false)
assert.equal(sectionOf('lift_status',custom),'Elevador')
assert.throws(()=>validate({...custom,width:0}))
assert.throws(()=>validate({...custom,leftMm:Infinity}))
for(const bad of ['seconds','ABC";','case\n1','../hack','a,b','hub_v']){
 assert.throws(()=>validate({...custom,systems:[...custom.systems,{name:'more',channels:[bad]}]}))
}
const memory=new Map()
const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
const reg=registry(storage)
reg.add(custom)
assert.equal(registry(storage).active().name,custom.name)
assert.throws(()=>reg.add(custom))
assert.equal(reg.list().length,2)
reg.use(0)
assert.deepEqual(reg.active(),standard)
reg.remove()
assert.equal(reg.list().length,1)
const blocked=registry({})
blocked.save(custom)
assert.match(blocked.notice(),/memoria/)
assert.deepEqual(center([35,134.5,-90,0,0]),[35,134.5,-90])
assert.deepEqual(center([21,19.5,0,1,-.5]),[20,20,0])
assert.deepEqual(center([20.5,21,90,1,-.5]),[20,20,90])
assert.deepEqual(boundary([35,134.5,-90,0,0],{width:13,length:14}),{outside:false,excess:0})
assert.equal(boundary([0,70,90,0,0],{width:13,length:14}).outside,false)
assert(boundary([8,70,45,0,0],{width:13,length:14}).excess>1)
assert.equal(boundary([-1,70,0,0,0]).outside,true)
const offLog=analyze('seconds,pivot_x_in,pivot_y_in,heading_deg\n0,21,19.5,0\n1,20.5,21,90')
offLog.robot=custom
const corrected=profile(offLog)
assert.deepEqual(corrected.points.map(p=>center(p).slice(0,2)),[[20,20],[20,20]])
assert.equal(corrected.robot.width,17)
const centered=analyze('seconds,center_x_in,center_y_in,heading_deg\n0,20,20,0\n1,20,20,90')
centered.robot=custom
assert.deepEqual(profile(centered).points.map(p=>center(p).slice(0,2)),[[20,20],[20,20]])
console.log('OK · perfiles, subsistemas, selección Java, punto de seguimiento y límites del chasis')
