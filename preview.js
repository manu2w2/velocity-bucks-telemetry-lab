// Local-only preview. Synthetic traces exist in memory and are never sent to Blob.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {site} from './public/site.js'

const demo=new Map()
for(let k=0;k<2;k++){
  const date=1700000000000+k*600000
  const id=date+'-00000000-0000-4000-8000-00000000000'+k+'-teleop-'+(k?'blue':'red')+'-'+date+'.csv.gz'
  const lines=['seconds,pivot_x_in,pivot_y_in,heading_deg,hub_v,loop_ms,fault,synthetic,setpoint,measurement,ff_v,p_v,i_v,d_v,requested_v,applied_v']
  for(let j=0;j<=800;j++){
    const t=j/40,angle=t*.4
    const x=70+(40+k*8)*Math.cos(angle),y=72+38*Math.sin(angle)
    // Illustrative signals only, independent of the synthetic route above.
    const phase=Math.floor(j/160),dt=(j%160)/40
    const target=phase%2?60:20,change=phase?(phase%2?40:-40):0
    const measured=target-change*Math.exp(-(2+k)*dt)*Math.cos(4*dt)+.25*Math.sin(t*5)
    const ff=target*.08,p=(target-measured)*.05,i=.1*Math.sin(dt*2),d=-.05*Math.cos(dt*3)
    const output=ff+p+i+d
    lines.push([t,x,y,90+angle*180/Math.PI,12.6-.035*t-.1*Math.sin(t),j===480?60:25,j===480?'DEMO':'',1,
      target,measured,ff,p,i,d,output,Math.max(0,Math.min(6,output))].join(','))
  }
  demo.set(id,gzipSync(lines.join('\n')))
}
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',css:'text/css',txt:'text/plain',zip:'application/zip',svg:'image/svg+xml',png:'image/png'}
createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1:4173')
  res.setHeader('Cache-Control','no-store')
  if(req.method!=='GET'){res.writeHead(405);return res.end()}
  if(url.pathname==='/api/files'){
    const id=url.searchParams.get('id')
    if(id===null){
      res.setHeader('Content-Type','application/json')
      return res.end(JSON.stringify({files:[...demo.keys()]}))
    }
    if(demo.has(id)){
      res.setHeader('Content-Type','application/gzip')
      return res.end(demo.get(id))
    }
  }
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1)
  const type=mime[name.split('.').at(-1)]
  if(type&&/^[a-z0-9_-]+\.[a-z]+$/i.test(name)){
    try{
      const contents=await readFile(new URL('./public/'+name,import.meta.url))
      res.setHeader('Content-Type',type)
      return res.end(contents)
    }catch{}
  }
  res.writeHead(404);res.end()
}).listen(4173,'127.0.0.1',()=>console.log(site.name+' · DEMOSTRACIÓN LOCAL · http://127.0.0.1:4173 · 2 CSV sintéticos'))
