import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {RenderContext} from '../src/render/gl.js'
import {createTextures} from '../src/render/textures.js'
import {artFiles,pbrFiles,skyFiles,loadArt} from '../src/render/art.js'
import {PBR_LAYERS} from '../src/render/materials/common.js'
import {fakeGL,alive} from './helpers/webgl.js'
import {images} from './helpers/scene.js'

test('Every texture has storage, all mip levels and the filter that uses them',()=>{
  const gl=fakeGL(),ctx=new RenderContext(gl),before=alive(gl).Texture,{pbrMean,...all}=createTextures(ctx,images())
  assert.deepEqual(gl.errors,[])
  assert.equal(alive(gl).Texture-before,Object.keys(all).length)
  for(const [name,t] of Object.entries(all)){
    assert.ok(t.width&&t.mipmapped,name)
    assert.equal(t.parameters.TEXTURE_MIN_FILTER,'LINEAR_MIPMAP_LINEAR',name)
    assert.equal(t.parameters.TEXTURE_WRAP_S,['leaves','smoke','drivers'].includes(name)?'CLAMP_TO_EDGE':'REPEAT',name)
    assert.equal(t.parameters.TEXTURE_MAX_ANISOTROPY_EXT,8,name)
  }
  assert.equal(all.labels.format,'R8','lettering needs one channel only')
  for(const t of [all.pbrColor,all.pbrDetail])assert.deepEqual([t.kindOf,t.depth],['2D_ARRAY',PBR_LAYERS.length])
  assert.deepEqual([all.pbrColor.format,all.pbrDetail.format],['SRGB8_ALPHA8','RGBA8'])
  // Without photographs the layers are plain grey, and so is their mean.
  assert.ok(pbrMean.length===4*PBR_LAYERS.length&&pbrMean.every(v=>Math.abs(v-((127/255+.055)/1.055)**2.4)<.002))
})
test('Pictures still load on a card without anisotropic filtering, and leaves are drawn when the atlas is missing',()=>{
  const gl=fakeGL({missing:['EXT_texture_filter_anisotropic']}),ctx=new RenderContext(gl)
  const t=createTextures(ctx,{...images(),leaves:null,interiors:null,stores:null})
  assert.ok(t.leaves.width>=128&&t.interiors.width&&!('TEXTURE_MAX_ANISOTROPY_EXT' in t.leaves.parameters))
  assert.deepEqual(gl.errors,[])
})

// Width and height from the header of a WebP file.
function size(file){
  const b=readFileSync(file),kind=b.toString('latin1',12,16)
  if(kind==='VP8 ')return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff]
  if(kind==='VP8L'){const n=b.readUInt32LE(21);return [(n&0x3fff)+1,(n>>>14&0x3fff)+1]}
  return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1]
}
test('Every picture that the loader asks for is in the project',()=>{
  const path=file=>'public/art/'+file+'.webp'
  for(const file of Object.values(artFiles))assert.ok(existsSync(path(file)),file)
  assert.equal(new Set(pbrFiles).size,2*PBR_LAYERS.length)
  // One missing photograph switches all of them off, so a partial set is a
  // mistake. All share one array texture and therefore one size.
  const present=pbrFiles.filter(file=>existsSync(path(file)))
  assert.ok(!present.length||present.length===pbrFiles.length,'missing: '+pbrFiles.filter(f=>!present.includes(f)))
  const sides=new Set(present.flatMap(file=>size(path(file))))
  assert.ok(sides.size<=1&&[...sides].every(n=>Number.isInteger(Math.log2(n))),[...sides].join())
})
test('The game starts without photographs or skies, but not without its basic pictures',async t=>{
  const kept=Object.fromEntries(['Image','fetch','createImageBitmap'].map(k=>[k,globalThis[k]]))
  t.after(()=>Object.assign(globalThis,kept))
  // Works for picture elements as well as for downloads that become bitmaps.
  let missing=/nothing/
  const decoded=src=>{if(missing.test(src))throw Error('not found: '+src);return {src,width:4,height:4}}
  globalThis.Image=class{async decode(){decoded(this.src)}}
  globalThis.fetch=async url=>({ok:!missing.test(url),blob:async()=>url})
  globalThis.createImageBitmap=async blob=>decoded(blob)
  const load=async pattern=>{missing=pattern;return loadArt()}
  const art=await load(/nothing/),basic=Object.keys(artFiles).filter(name=>!(name in skyFiles))
  assert.ok(basic.every(name=>art[name])&&Object.keys(skyFiles).every(name=>art.skies[name]))
  assert.deepEqual(art.pbr.map(i=>i.src.replace(/^.*art\/|\.webp$/g,'')),pbrFiles,'colour and detail of every layer in turn')
  const plain=await load(/pbr\/soil/)
  assert.ok(plain.pbr===null&&plain.skies.day&&plain.leaves)
  const cloudy=await load(/sky\/gold/)
  assert.ok(!cloudy.skies.gold&&cloudy.skies.day&&cloudy.pbr)
  await assert.rejects(load(/glass/),/glass/,'the game says so instead of starting without its windows')
})
