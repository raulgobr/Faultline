import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {Environment,environmentGLSL,skyIrradianceAt} from '../src/render/environment.js'
import {SKY_LEVELS,SKY_WIDTH,roughnessAt} from '../src/render/environment-filter.js'
import {skies} from '../src/render/environment-data.js'
import {paintedSkies} from '../src/render/environment-night.js'
import {artFiles,loadArt,skyFiles} from '../src/render/art.js'
import {looks} from '../src/game/looks.js'

const folder=new URL('../public/art/sky/',import.meta.url)
const manifest=JSON.parse(readFileSync(new URL('manifest.json',folder)))
const luma=c=>c[0]*.2126+c[1]*.7152+c[2]*.0722
const each=check=>{for(const [id,sky] of Object.entries(skies))check(sky,id)}

test('every look has its own sky, and the bundle carries the published numbers',()=>{
  // Night and storm have no photograph, see test/night-sky.test.js.
  assert.deepEqual([...Object.keys(skies),...Object.keys(paintedSkies)],looks.map(l=>l.id))
  assert.deepEqual(skies,manifest)
})

test('every sky names its CC0 source and is a packed 2048 by 1024 WebP of sensible size',()=>{
  each((sky,id)=>{
    assert.equal(sky.license,'CC0 1.0')
    assert.match(sky.url,/^https:\/\/polyhaven\.com\/a\/\w+$/)
    assert.ok(sky.author&&sky.source,id)
    const file=readFileSync(new URL(sky.file,folder)),kb=file.length/1024
    assert.equal(file.toString('latin1',0,4)+file.toString('latin1',8,16),'RIFFWEBPVP8 ')
    assert.deepEqual([file.readUInt16LE(26)&0x3fff,file.readUInt16LE(28)&0x3fff],[SKY_WIDTH,SKY_WIDTH/2])
    assert.deepEqual([sky.width,sky.height],[SKY_WIDTH,SKY_WIDTH/2])
    assert.ok(kb>200&&kb<450,id+' '+kb)
  })
})

test('suns stand where each look needs them',()=>{
  const wanted={day:[40,50],gold:[8,15],rain:[25,45]}
  each((sky,id)=>{
    const [x,y,z]=sky.sun,height=Math.asin(y)*180/Math.PI,azimuth=Math.atan2(x,-z)*180/Math.PI
    assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-5)
    assert.ok(Math.abs(height-sky.sunElevation)<.01&&Math.abs(azimuth-sky.sunAzimuth)<.01,id)
    assert.ok(height>=wanted[id][0]&&height<=wanted[id][1],id+' '+height)
    // Streets run along X and Z. Light has to cross them at an angle.
    const off=Math.abs(azimuth)%90
    assert.ok(Math.min(off,90-off)>=25,id+' '+azimuth)
  })
  // The evening sun stays where the game has always had it.
  assert.ok(Math.abs(skies.gold.sunAzimuth-55)<1)
})

test('a white wall facing the sun shines with 4, 2 and .9',()=>{
  const total={day:4,gold:2,rain:.9}
  each((sky,id)=>{
    const lit=skyIrradianceAt(sky.sh.flat(),...sky.sun).map((v,c)=>v+sky.sunColor[c])
    assert.ok(Math.abs(luma(lit)/total[id]-1)<.02,id+' '+luma(lit))
  })
  assert.ok(luma(skies.day.sunColor)>luma(skies.gold.sunColor))
  assert.ok(skies.gold.sunColor[0]>2*skies.gold.sunColor[2],'evening sun is warm')
})

test('nine harmonics stay within 3% of the full irradiance integral',()=>{
  each((sky,id)=>{
    assert.equal(sky.probes.length,24)
    for(const {normal,irradiance} of sky.probes){
      const fitted=skyIrradianceAt(sky.sh.flat(),...normal)
      irradiance.forEach((v,c)=>assert.ok(Math.abs(fitted[c]/v-1)<.03,id+' '+normal))
    }
  })
})

test('shader and script evaluate the same harmonics',()=>{
  const [,formula]=environmentGLSL.match(/return max\((skySH[\s\S]+?),vec3\(0\.\)\)/)
  const shader=new Function('skySH','n','return '+formula)
  each(sky=>{
    for(const {normal:[x,y,z]} of sky.probes)for(let c=0;c<3;c++){
      const wanted=skyIrradianceAt(sky.sh.flat(),x,y,z)[c]
      assert.ok(Math.abs(shader(sky.sh.map(t=>t[c]),{x,y,z})-wanted)<1e-9)
    }
  })
})

test('the shader code offers what the lighting pass calls',()=>{
  for(const line of ['uniform sampler2D skyMap;','uniform vec3 skySH[9];','uniform float skyLods;',
    'vec3 skyRadiance(vec3 d)','vec3 envSpecular(vec3 d,float roughness)','vec3 skyIrradiance(vec3 n)',
    'vec3 sunDisc(vec3 d,vec3 sunDir,vec3 sunColor)'])assert.ok(environmentGLSL.includes(line),line)
  assert.equal(roughnessAt(0),0)
  assert.equal(roughnessAt(SKY_LEVELS-1),1)
})

// Records what a module asks of WebGL. Constants answer with their own name.
function recorder(){
  const calls=[],values={}
  const gl=new Proxy({},{get:(_,name)=>/^[A-Z][A-Z0-9_]+$/.test(name)?name:(...a)=>{calls.push([name,...a]);return {}}})
  const program={use:()=>program,tex:(name,texture)=>{values[name]=texture;return program},
    set:(name,value)=>{values[name]=value;return program}}
  const target={texture:{},width:1024,height:512,resize(){},bind(){}}
  const ctx={gl,black:{},screen:()=>program,target:()=>target,mark(){},quad(){calls.push(['quad'])}}
  return {ctx,calls,values,program,count:name=>calls.filter(c=>c[0]===name).length}
}

test('a look change unpacks and blurs the picture once and publishes its light',()=>{
  const {ctx,calls,values,program,count}=recorder(),environment=new Environment(ctx),picture={}
  assert.equal(count('quad'),0)
  environment.setLook('gold',picture)
  assert.equal(count('quad'),SKY_LEVELS+1)
  const upload=calls.findIndex(c=>c[0]==='texSubImage2D'),conversion=calls.map((c,i)=>[c,i])
    .filter(([c])=>c[1]==='UNPACK_COLORSPACE_CONVERSION_WEBGL').map(([c,i])=>[c[2],i])
  assert.ok(calls[upload].at(-1)===picture)
  // Colour management would change the packed numbers. It is off for this upload only.
  assert.deepEqual(conversion.map(c=>c[0]),['NONE','BROWSER_DEFAULT_WEBGL'])
  assert.ok(conversion[0][1]<upload&&upload<conversion[1][1])
  assert.deepEqual(environment.sun,skies.gold.sun)
  assert.deepEqual(environment.sunColor,skies.gold.sunColor)
  environment.bind(program)
  assert.ok(values.skyMap===environment.texture)
  assert.equal(values.skyLods,environment.maxLod)
  assert.deepEqual([...values.skySH],[...new Float32Array(skies.gold.sh.flat())])
  assert.deepEqual(values.horizonColor,skies.gold.horizon)
})

test('a picture goes to the card once, and the next sky is made in pieces that no frame feels',()=>{
  const {ctx,count}=recorder(),environment=new Environment(ctx),at=(share,more)=>({from:{id:'day'},to:{id:'gold'},share,sunny:.5,...more})
  environment.setLook('day',{})
  environment.keep('gold',{})
  environment.setLook('gold',{})
  environment.setLook('day',{})
  assert.equal(count('texSubImage2D'),2)
  const {shown,spare,mixed}=environment.filter
  let before=count('quad'),most=0,pictures=0
  while(environment.texture===shown){
    environment.turn(at(.001))
    most=Math.max(most,count('quad')-before)
    before=count('quad')
    pictures++
  }
  // The small levels of the mixture go together, everything else a band at a time.
  assert.ok(most<=SKY_LEVELS-1&&pictures>20&&pictures<90,pictures+' pictures')
  assert.ok(environment.texture===mixed&&environment.filter.beat===3,'the whole map is mixed before anybody sees it')
  // The sun of the look that holds most of the sky, as much of it as gets through.
  environment.turn(at(.6))
  assert.deepEqual(environment.sun,skies.gold.sun)
  assert.deepEqual(environment.sunColor,skies.gold.sunColor.map(v=>v*.5))
  environment.arrive('gold')
  assert.ok(environment.texture===spare)
  assert.deepEqual([...environment.sh],[...new Float32Array(skies.gold.sh.flat())])
  assert.deepEqual(environment.sunColor,skies.gold.sunColor)
})

test('without a picture or with an unknown name a look still has light',()=>{
  const {ctx,values,count}=recorder(),environment=new Environment(ctx)
  environment.setLook('rain')
  assert.equal(count('texSubImage2D'),0)
  assert.equal(values.photo,0)
  assert.deepEqual(environment.sunColor,skies.rain.sunColor)
  environment.setLook('unknown')
  assert.deepEqual(environment.sun,skies.day.sun)
})

test('the offline file embeds every sky',()=>{
  assert.deepEqual(Object.keys(skyFiles),Object.keys(skies))
  for(const [id,file] of Object.entries(skyFiles)){
    assert.ok(Object.values(artFiles).includes(file),file)
    assert.equal(file+'.webp','sky/'+skies[id].file)
    assert.ok(existsSync(new URL('../public/art/'+file+'.webp',import.meta.url)))
  }
  const total=Object.values(skies).reduce((sum,s)=>sum+statSync(new URL(s.file,folder)).size,0)
  assert.ok(total<1.35e6,'the offline file has a size budget')
})

test('skies load as unconverted bitmaps, from the folder or packed, and may be missing',async t=>{
  const saved={fetch:globalThis.fetch,createImageBitmap:globalThis.createImageBitmap,document:globalThis.document}
  const {fromBase64}=Uint8Array
  t.after(()=>{Object.assign(globalThis,saved);Uint8Array.fromBase64=fromBase64})
  const asked=new Map()
  Uint8Array.fromBase64=undefined
  globalThis.fetch=async url=>({blob:async()=>url})
  globalThis.createImageBitmap=async(blob,options)=>{asked.set(blob,options);return {bitmap:blob}}
  const art=await loadArt({base:'/base/'})
  assert.deepEqual(art.skies.day,{bitmap:'/base/art/sky/day.webp'})
  assert.ok(!('day' in art)&&art.asphalt.bitmap==='/base/art/asphalt.webp')
  for(const look of ['day','gold','rain']){
    const options=asked.get(`/base/art/sky/${look}.webp`)
    assert.ok(options.colorSpaceConversion==='none'&&options.premultiplyAlpha==='none'&&!options.imageOrientation)
  }
  // The offline file carries every picture as text in its own element.
  globalThis.document={getElementById:id=>({textContent:id.slice('art:'.length)})}
  assert.deepEqual((await loadArt()).skies.gold,{bitmap:'data:image/webp;base64,sky/gold'})
  globalThis.document=undefined
  globalThis.fetch=async url=>{if(url.includes('/sky/'))throw Error('missing');return {blob:async()=>url}}
  assert.deepEqual((await loadArt({base:'/base/'})).skies,{day:null,gold:null,rain:null})
})
