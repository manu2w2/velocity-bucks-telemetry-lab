import {metricsFor} from './public/movement.js'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {analyze} from './public/data.js'
import {profile} from './public/diagnostics.js'
import {trace} from './public/banner.js'
import {gunzipSync} from 'node:zlib'

import {site} from './public/site.js'
const url=new URL('/api/files',site.origin).href
const files=[]
let cursor
do{
  const res=await fetch(cursor?url+'?cursor='+encodeURIComponent(cursor):url)
  if(!res.ok)throw Error('HTTP '+res.status)
  const page=await res.json()
  files.push(...page.files)
  cursor=page.cursor
}while(cursor)
const result={}
for(let i=0;i<files.length;i+=3){
  await Promise.all(files.slice(i,i+3).map(async id=>{
    const name=id.slice(51,-3)
    const path=process.argv[2]?(name==='Arranques_PSVD.csv'&&process.argv[3]?process.argv[3]:join(process.argv[2],name)):null
    const r=await fetch(url+'?id='+encodeURIComponent(id))
    if(!r.ok)throw Error(name)
    const raw=gunzipSync(await r.arrayBuffer(),{maxOutputLength:32000000})
    if(path&&!raw.equals(readFileSync(path)))throw Error(name)
    const d=analyze(raw.toString())
    const p=profile(d)
    const sample=metricsFor(d)
    if(sample.moving)sample.path=trace(p.points,p.cuts)
    result[id]=sample
  }))
}
const ordered=Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)))
const backup=Object.keys(ordered).filter(id=>ordered[id].path&&id.slice(51,-3)!==site.featured).sort((a,b)=>b.slice(-20).localeCompare(a.slice(-20)))[0]
for(const id of Object.keys(ordered))if(id!==backup&&id.slice(51,-3)!==site.featured)delete ordered[id].path
writeFileSync('public/catalog.json',JSON.stringify(ordered))
console.log('Verified',Object.keys(result).length)
