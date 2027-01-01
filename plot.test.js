import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scale} from './public/plot.js'

test('positive log axis spaces decades evenly and keeps units',()=>{
  const axis=scale(1,10000,true)
  assert.equal(axis.fraction(10),.25)
  assert.equal(axis.tick(.5),100)
  assert.ok(axis.fraction(0)<0)
})
test('signed log keeps zero and negative readings',()=>{
  const axis=scale(-100,100,true)
  assert.equal(axis.fraction(0),.5)
  assert.ok(axis.fraction(-1)<.5)
  for(const value of [-100,-1,0,.1,2,100]){
    assert.ok(Math.abs(axis.tick(axis.fraction(value))-value)<1e-10)
  }
})
test('linear axis is still the default',()=>{
  const axis=scale(-20,80,false)
  assert.equal(axis.tick(.5),30)
  assert.equal(axis.fraction(0),.2)
})
