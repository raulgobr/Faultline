import test from 'node:test'
import assert from 'node:assert/strict'
import {facadesGLSL} from '../src/render/materials/facades.js'
import {materialSource} from '../src/render/materials/index.js'
import {suiteAddress} from '../src/game/common.js'

const source=facadesGLSL.replace(/\/\/.*$/gm,'')
const builtins=`const floor=Math.floor,min=Math.min,max=Math.max,exp2=x=>2**x,
  fract=x=>x-Math.floor(x),clamp=(x,a,b)=>Math.min(Math.max(x,a),b),mix=(a,b,t)=>a+(b-a)*t,
  smoothstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};`
// Runs the shader's own scalar helpers. They only use floats and builtins.
function scalar(name){
  const m=source.match(new RegExp(`float ${name}\\(([^)]*)\\)\\{(.+)\\}`))||
    source.match(new RegExp(`float ${name}\\(([^)]*)\\)\\{([^]*?)\\n\\}`))
  assert.ok(m,name+' is missing')
  const names=m[1].split(',').map(a=>a.trim().split(' ').at(-1))
  return Function(...names,builtins+m[2].replace(/\bfloat /g,'let '))
}
const share=scalar('share'),band=scalar('band'),over=scalar('over')

test('window coverage equals the exact average over a pixel',()=>{
  const steps=4000
  for(const width of [.06,.41,.78])for(const h of [.004,.03,.09,.2])for(const p of [-.61,-.2,0,.33,2.49]){
    let inside=0
    for(let i=0;i<steps;i++){
      const x=p-h+2*h*(i+.5)/steps
      if(Math.abs(x-Math.round(x))<width/2)inside++
    }
    assert.ok(Math.abs(share(p,width,h)-inside/steps)<.002,`${width} ${h} ${p}`)
  }
})

test('distant facades converge to their ratio of glass to wall',()=>{
  for(let p=-1;p<1;p+=.07)assert.ok(Math.abs(share(p,.62,60)-.62)<.01)
})

test('a pattern finer than the pixel grid leaves no false waves',()=>{
  // 1.3 pixels per window: a plain box filter still shows a third of it.
  const h=.5/1.3,values=Array.from({length:60},(_,i)=>share(i*2*h,.62,h))
  assert.ok(Math.max(...values)-Math.min(...values)<.06)
  // Nothing pops on the way there.
  for(let size=.01;size<1;size+=.001)assert.ok(Math.abs(share(.21,.62,size)-share(.21,.62,size+.001))<.02)
})

test('bars and edges keep their area when they shrink below a pixel',()=>{
  for(const h of [.002,.03,.5]){
    let area=0
    for(let x=-3;x<3;x+=.001)area+=band(x,.02,h)*.001
    assert.ok(Math.abs(area-.04)<.0005)
    assert.equal(over(-9,h),0)
    assert.equal(over(9,h),1)
  }
})

test('a rougher surface always reflects less at a shallow angle',()=>{
  // The search for the roughness of a mixed pixel relies on this order.
  const m=source.match(/float grazing\(float rough,float nv\)\{([^]*?)\n\}/)[1]
  const grazing=Function('rough','nv',builtins+m
    .replace(/vec4 r=[^;]*;/,`const r={x:1-rough,y:.0425-.0275*rough,z:1.04-.572*rough,w:.022*rough-.04};`))
  for(const nv of [.02,.1,.4,.9]){
    let last=Infinity
    for(let rough=.03;rough<=1;rough+=.01){
      const now=grazing(rough,nv)
      assert.ok(now<=last+1e-3,`${nv} ${rough}`)
      last=now
    }
  }
})

test('windows leave room for the ribs that stand in the middle of a bay',()=>{
  const layouts=[...source.matchAll(/if\(a\.family==(\w+)\)return Layout\(([^,?]*(?:\?[^:]*:[^,]*)?),/g)]
  const counts=new Map(layouts.map(([,name,count])=>[name,(count.match(/(?<![.\d])[1-9]\.(?!\d)/g)||[]).map(Number)]))
  for(const name of ['STONE','PIERS','DECO','STEEL']){
    assert.ok(counts.get(name)?.length,name)
    for(const n of counts.get(name))assert.equal(n%2,0,name)
  }
})

test('the shader finds the same room as the city on all four sides',()=>{
  // bay=address-1+floor(uv.x)*step, step from the direction of the wall.
  const b={index:41,nx:5,nz:6}
  const at=(i,j)=>suiteAddress(b,i,j)%4096-1
  for(let k=0;k<b.nx;k++){
    assert.equal(at(0,b.nz-1)+k*6,at(k,b.nz-1))
    assert.equal(at(b.nx-1,0)-k*6,at(b.nx-1-k,0))
  }
  for(let k=0;k<b.nz;k++){
    assert.equal(at(0,0)+k,at(0,k))
    assert.equal(at(b.nx-1,b.nz-1)-k,at(b.nx-1,b.nz-1-k))
  }
  assert.equal(Math.floor(at(3,2)/36),b.index)
})

test('facades replace the stand-in',()=>{
  assert.equal(materialSource.split('void facadeSurface(').length,2)
})
