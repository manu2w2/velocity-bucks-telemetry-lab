import {writeFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {site} from './public/site.js'
const url=new URL('/api/files',site.origin).href
async function request(query){
  const result=await fetch(url+query)
  if(!result.ok) throw Error('HTTP '+result.status)
  return result
}
let cursor,files=[]
do{
  const page=await (await request(cursor?'?cursor='+encodeURIComponent(cursor):'')).json()
  files.push(...page.files)
  cursor=page.cursor
}while(cursor)
files.sort().reverse()
if(process.argv[2]==='list') console.log(files.join('\n'))
else {
  const id=process.argv[2]||files[0]
  if(!files.includes(id)||!/^\d+-[\w.-]+\.csv\.gz$/i.test(id))throw Error('Sesión no encontrada')
  const file=await request('?id='+encodeURIComponent(id))
  const path=id.slice(0,-3)
  await writeFile(path,gunzipSync(await file.arrayBuffer(),{maxOutputLength:32000000}),{flag:'wx'})
  console.log(path)
}
