import test from 'node:test'
import assert from 'node:assert/strict'
import {Graphics} from '../src/graphics.js'
import {roomsBaked} from '../src/game/furniture-shapes.js'

// Baking takes a tenth of a second or two, far too long for a frame. WebGL
// needs the models anyway. Simple graphics only need their sizes.
test('simple graphics bake the furniture while the page loads, not at the first door',async()=>{
  const {fetch,createImageBitmap,console}=globalThis
  globalThis.fetch=async()=>({ok:true,blob:async()=>({})})
  globalThis.createImageBitmap=async()=>({width:2,height:2,close(){}})
  const surface=()=>new Proxy({},{get:(o,k)=>o[k]??(()=>surface()),set:(o,k,v)=>{o[k]=v;return true}})
  const canvas={width:2,height:2,style:{},getContext:kind=>kind==='webgl2'?null:surface(),addEventListener(){},cloneNode(){return canvas}}
  globalThis.document={createElement:()=>({...canvas}),getElementById:()=>null}
  try{
    const graphics=new Graphics(canvas),work=[]
    assert.ok(graphics.software&&!roomsBaked())
    await graphics.prepare(async kind=>{work.push(kind)})
    assert.ok(graphics.ready)
    assert.ok(roomsBaked(),'the first storey would have to bake them')
    assert.equal(work.filter(kind=>kind==='model').length,1)
  }finally{
    Object.assign(globalThis,{fetch,createImageBitmap,console})
    delete globalThis.document
  }
})
