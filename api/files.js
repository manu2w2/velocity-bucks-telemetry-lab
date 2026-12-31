import {put, get, list} from '@vercel/blob'
import {gunzipSync} from 'node:zlib'
import {randomUUID,timingSafeEqual} from 'node:crypto'
import {site} from '../public/site.js'
import {analyze} from '../public/data.js'

export default async function handler(req,res) {
  res.setHeader('Cache-Control','private, no-store')
  if (req.method === 'POST') {
    if(!site.publicUploads)return res.status(403).end()
    const key = process.env.TELEMETRY_KEY?.trim()
    const expected=Buffer.from('Bearer '+key)
    const sent=Buffer.from(req.headers.authorization||'')
    if (!key||sent.length!==expected.length||!timingSafeEqual(sent,expected))return res.status(401).end()
    if (req.headers['x-public'] !== 'yes') return res.status(400).end()
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 4200000) return res.status(413).end()
      chunks.push(chunk)
    }
    const data = Buffer.concat(chunks)
    try {
      const csv = gunzipSync(data,{maxOutputLength:32000000})
      const result=analyze(csv.toString('utf8'))
      if(result.skipped||!result.stats.some(s=>s.count&&s.i!==result.t))throw Error()
    } catch { return res.status(400).end() }
    const name = (req.headers['x-name'] || 'robot.csv').replace(/[^a-zA-Z0-9_.-]/g,'_').slice(-90)
    if (name==='prueba-sintetica.csv'||!/^[\w.-]+\.csv$/i.test(name)) return res.status(400).end()
    const pathname = Date.now()+'-'+randomUUID()+'-'+name+'.gz'
    await put(pathname,data,{access:'private',contentType:'application/octet-stream',addRandomSuffix:false})
    return res.status(201).json({pathname})
  }
  if (req.method !== 'GET') return res.status(405).end()
  const {id,cursor}=req.query
  if(cursor!==undefined&&(typeof cursor!=='string'||cursor.length>2048))return res.status(400).end()
  const publicFile = path => typeof path === 'string' &&
    /^\d{13}-[a-f0-9-]{36}-[\w.-]+\.csv\.gz$/i.test(path) &&
    !path.endsWith('-prueba-sintetica.csv.gz')
  if (id===undefined) {
    if(!process.env.BLOB_READ_WRITE_TOKEN&&!site.publicUploads)return res.json({files:[]})
    const page = await list({limit:500,cursor})
    return res.json({files:page.blobs.map(b=>b.pathname).filter(publicFile),cursor:page.cursor})
  }
  if (!publicFile(id)) return res.status(400).end()
  const file = await get(id,{access:'private'})
  if (!file) return res.status(404).end()
  res.setHeader('Cache-Control','public, max-age=3600, immutable')
  res.setHeader('Content-Type','application/gzip')
  res.setHeader('Content-Disposition','attachment; filename="'+id.slice(51)+'"')
  res.end(Buffer.from(await new Response(file.stream).arrayBuffer()))
}
