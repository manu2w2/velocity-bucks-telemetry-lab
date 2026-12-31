import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {gzipSync} from 'node:zlib'
import {site} from './public/site.js'
import handler from './api/files.js'

process.env.TELEMETRY_KEY='test-only'
async function status(method,query={},headers={},body=Buffer.alloc(0)){
  const req=Object.assign(Readable.from([body]),{method,query,headers})
  return handler(req,{setHeader(){},status(code){return {end:()=>code}}})
}
const auth={authorization:'Bearer test-only','x-public':'yes','x-name':'test.csv'}
site.publicUploads=false
assert.equal(await status('POST',{},auth),403)
site.publicUploads=true
assert.equal(await status('DELETE'),405)
assert.equal(await status('GET',{id:'invalid'}),400)
assert.equal(await status('GET',{cursor:[]}),400)
assert.equal(await status('POST'),401)
assert.equal(await status('POST',{},{...auth,'x-public':'no'}),400)
assert.equal(await status('POST',{},auth,Buffer.alloc(4200001)),413)
assert.equal(await status('POST',{},auth,Buffer.from('abc')),400)
for(const csv of ['seconds,x\n0,no','seconds,x\n1,2\nbad','seconds,x,x\n0,1,1']){
  assert.equal(await status('POST',{},auth,gzipSync(csv)),400)
}
assert.equal(await status('POST',{},{...auth,'x-name':'file.txt'},gzipSync('seconds,x\n0,1')),400)
console.log('OK · 11 comprobaciones del API sin escritura en Blob')
