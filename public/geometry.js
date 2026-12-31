import {site} from './site.js'
// Same convention as RobotConstants.Field and Pedro Pathing Visualizer.
export const FIELD=141.5
export const OVERHANG=(144-FIELD)/2
export const WIDTH=site.robot.width, LENGTH=site.robot.length, PIVOT=site.robot.pivotMm/25.4
// Pinpoint already accounts for the pod positions. Only translate when
// the tracking point itself is off-centre, in the robot's local axes.
export function center([x,y,heading,forward=PIVOT,left=(site.robot.leftMm||0)/25.4]){
  const radians=heading*Math.PI/180
  const c=Math.cos(radians),s=Math.sin(radians)
  return [x-forward*c+left*s,y-forward*s-left*c,heading]
}

export function boundary(point,{width=WIDTH,length=LENGTH}={}){
  if(!point)return null
  const [x,y,h]=center(point)
  const c=Math.abs(Math.cos(h*Math.PI/180)),s=Math.abs(Math.sin(h*Math.PI/180))
  const dx=(c*length+s*width)/2,dy=(s*length+c*width)/2
  const outside=Math.max(-x,-y,x-FIELD,y-FIELD)
  const excess=Math.max(0,dx-x,dy-y,x+dx-FIELD,y+dy-FIELD)
  return {outside:outside>0,excess:excess<1e-8?0:excess}
}
export function cellOf(point){
  if(!point)return -1
  const [x,y]=center(point)
  if(x<0||x>FIELD||y<0||y>FIELD)return -1
  return Math.floor((y+OVERHANG)/3)*48+Math.floor((x+OVERHANG)/3)
}
function accumulate({points,rows,t,cuts,from,to}){
  const cells=new Float64Array(48*48)
  let start=-1,initial=0,left=false
  let current=cellOf(points[from])
  for(let i=from;i<to;i++){
    const next=cellOf(points[i+1])
    if(start<0&&current>=0)start=current
    if(start>=0&&current>=0&&current!==start)left=true
    if(current>=0&&next>=0&&!cuts.has(i+1)){
      const seconds=rows[i+1][t]-rows[i][t]
      if(seconds>0){
        cells[current]+=seconds
        if(!left)initial+=seconds
      }
    }
    current=next
  }
  return {cells,start,initial}
}

export function occupancy(track){
  return accumulate(track).cells
}

// Sparse [cell, microseconds] pairs keep empty parts of the field out of the index.
export function compactGrid(track){
  const {cells,start,initial}=accumulate(track)
  const grid=[]
  cells.forEach((seconds,i)=>{
    const us=Math.round(seconds*1e6)
    if(us>0)grid.push(i,us)
  })
  return {grid,startCell:start,startUs:Math.round(initial*1e6)}
}

export const zoneSizes=[3,6,12,24]
export function zoneOf(cell,inches){
  if(cell<0)return -1
  const stride=inches/3
  return Math.floor(Math.floor(cell/48)/stride)*(48/stride)+Math.floor(cell%48/stride)
}
export function zoneCenter(index,inches){
  const side=144/inches
  return [(index%side+.5)*inches-OVERHANG,(Math.floor(index/side)+.5)*inches-OVERHANG]
}

// Subtract the initial 3-inch stay before grouping. Changing resolution must
// never change the amount of time measured or double-count a file.
export function zoneGrid(session,omitStart=false,inches=3){
  if(!zoneSizes.includes(inches))throw Error('Tamaño de zona inválido.')
  if(!session?.grid)return null
  const cells=new Float64Array((144/inches)**2)
  let total=0
  for(let i=0;i<session.grid.length;i+=2){
    const cell=session.grid[i]
    const us=session.grid[i+1]-(omitStart&&cell===session.startCell?session.startUs:0)
    if(us<=0)continue
    cells[zoneOf(cell,inches)]+=us/1e6
    total+=us/1e6
  }
  return {cells,total}
}

export function summarizeGrids(grids,inches=3){
  const count=(144/inches)**2
  const seconds=new Float64Array(count),visits=new Uint32Array(count),share=new Float64Array(count)
  let used=0,missing=0,total=0
  for(const grid of grids){
    if(!grid){missing++;continue}
    if(!grid.total)continue
    total+=grid.total
    used++
    grid.cells.forEach((time,cell)=>{
      if(!time)return
      seconds[cell]+=time
      visits[cell]++
      share[cell]+=100*time/grid.total
    })
  }
  if(used)for(let i=0;i<count;i++)share[i]/=used
  return {seconds,visits,share,used,missing,total}
}

export function combineGrids(sessions,omitStart=false,inches=3){
  return summarizeGrids(sessions.map(s=>zoneGrid(s,omitStart,inches)),inches)
}

export function differenceGrid(a,b){
  if(!a?.total||!b?.total||a.cells.length!==b.cells.length)throw Error('Faltan dos recorridos válidos.')
  const left=a.cells.map(x=>100*x/a.total),right=b.cells.map(x=>100*x/b.total)
  const change=right.map((x,i)=>x-left[i])
  return {left,right,change}
}

export function zoneStays(d,analysis,zone,omitStart=false,inches=3){
  const {points,cuts}=analysis,stays=[]
  let begin=-1,initial=-1,left=false
  for(let i=0;i<points.length-1;i++){
    const at=cellOf(points[i])
    if(initial<0&&at>=0)initial=at
    if(initial>=0&&at>=0&&at!==initial)left=true
    if(at<0||zoneOf(at,inches)!==zone||cuts.has(i+1)||cellOf(points[i+1])<0||(omitStart&&!left)){
      begin=-1
      continue
    }
    if(begin<0){
      begin=i
      stays.push({begin})
    }
    const stay=stays.at(-1)
    stay.end=i
    stay.seconds=d.rows[i+1][d.t]-d.rows[begin][d.t]
  }
  return stays
}

export function longestStay(d,analysis,cell,omitStart){
  return zoneStays(d,analysis,cell,omitStart).reduce((best,s)=>!best||s.seconds>best.seconds?s:best,null)
}
