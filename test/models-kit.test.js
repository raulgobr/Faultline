import test from 'node:test'
import assert from 'node:assert/strict'
import * as kit from '../tools/models/kit.mjs'
import * as core from '../tools/models/kit-core.mjs'
import {FINISH} from '../src/game/finishes.js'

// Every piece of the modelling kit, once with its defaults and with the
// variants whose geometry differs.
const VARIANTS={
  bolt:[{washer:false}],screw:[{drive:'slot'},{drive:'hex'}],hinge:[{kind:'heavy'},{kind:'tailgate'}],padlock:[{open:true}],
  grabHandle:[{grip:true}],ladder:[{h:6,cage:true}],hose:[{ribs:0},{path:[[0,0,0],[.2,.1,0],[.4,0,.2]]}],
  pipe:[{path:[[0,0,0],[1,0,0],[1,1,0]],joints:.4}],cable:[{plugs:true}],cableTray:[{hangers:2}],valveWheel:[{body:false}],
  meshGrille:[{diagonal:true}],slats:[{upright:true,frame:.01}],perforated:[{open:true,pitch:.04}],fan:[{guard:'bars',square:true}],
  wallLamp:[{kind:'lantern'},{kind:'barn'},{kind:'updown'}],workLamp:[{bracket:false}],ledHeadlamp:[{lit:true}],
  wingMirror:[{kind:'truck'}],antenna:[{kind:'radio'}],camera:[{kind:'dome'},{kind:'car'}],fuelCap:[{square:true},{kind:'cap'},{kind:'tank'}],
  exhaust:[{twin:true}],exhaustStack:[{shield:false}],plateFrame:[{lamp:true}],
  towHook:[{kind:'eye'},{kind:'ball'},{kind:'pintle'}],winch:[{rope:false}],chain:[{from:[0,1,0],to:[0,0,0]}],
  railing:[{kind:'rails'},{kind:'glass'},{kind:'mesh'}],stairs:[{kind:'concrete'},{kind:'wood',rails:1}],chainLink:[{barbed:true}],
  downpipe:[{hopper:true},{neck:0,shoe:false,h:1}],windowFrame:[{kind:'casement'},{kind:'fixed',sill:false},{lift:1}],awningArm:[{open:.2,side:-1}],
  doorLeaf:[{style:'glazed'},{style:'steel',handle:'bar'},{style:'plank',side:-1},{slot:true,frame:false}],letterBox:[{kind:'slot'},{kind:'bank'}],
  intercom:[{columns:2,camera:false}],airConditioner:[{kind:'window'}],roofFan:[{kind:'turbine'},{kind:'box'}],solarPanel:[{stand:false}],
  duct:[{path:[[0,0,0],[2,0,0],[2,1,0],[2,1,-1]]},{path:[[0,0,0],[2,0,0],[2,1,0]],round:true}],tap:[{kind:'hydrant'}],meterBox:[{kind:'gas'}],
  crate:[{lid:false,brace:false}],drum:[{dents:1},{kind:'plastic'},{kind:'keg'}],sandbag:[{tie:true,seed:3}],fender:[{kind:'ball'},{kind:'tyre'}],
  bollard:[{kind:'dock'},{kind:'steel'}],anchor:[{kind:'stockless'}],
  gauge:[{light:true,value:.8}],airVent:[{kind:'rect'}],hatch:[{kind:'square'}],towCable:[{drop:.2},{path:[[0,0,0],[.4,.1,0],[.8,0,.1]],eyes:false}],
  tool:[{kind:'axe',straps:true},{kind:'pick'},{kind:'crowbar'},{kind:'hammer'}],accessPanel:[{gills:4}],radiator:[{kind:'column'}],
  wallPlate:[{kind:'switch'},{kind:'double'},{kind:'data'}],ceilingUnit:[{kind:'sprinkler'},{kind:'speaker'}],stripLight:[{guard:true,tubes:1}],
  ventPipe:[{kind:'hood'},{kind:'chimney'}],skylight:[{kind:'pitched'}],rollerShutter:[{open:.6}],bin:[{kind:'hood'},{kind:'wheelie'}],
  cover:[{kind:'gully'},{kind:'valve'}],
}
// Dear pieces are looked into or walked past closely; all others stay small.
const LIMIT=4000,DEAR={stairs:7000,tarpaulin:7000,duct:7000,ropeCoil:6000}
const known=new Set(Object.values(FINISH))
const pieces=Object.entries(kit).filter(([name,make])=>typeof make==='function'&&!(name in core))

function check(name,parts){
  assert.ok(Array.isArray(parts)&&parts.length>0,`${name} returns parts`)
  assert.equal(new Set(parts.map(([finish])=>finish)).size,parts.length,`${name}: one mesh per finish`)
  for(const [finish,mesh] of parts){
    assert.ok(known.has(finish),`${name}: finish ${finish}`)
    for(let i=0;i<mesh.v.length;i+=3){
      const [a,b,c]=[mesh.v[i],mesh.v[i+1],mesh.v[i+2]]
      for(const v of [a,b,c]){
        assert.ok(v.slice(0,8).every(Number.isFinite),`${name}: finite corners`)
        assert.ok(Math.abs(Math.hypot(v[3],v[4],v[5])-1)<1e-3,`${name}: normals of length one`)
      }
      const u=core.minus(b,a),w=core.minus(c,a)
      const face=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
      assert.ok(Math.hypot(...face)>1e-12,`${name}: no collapsed triangles`)
      const facing=[0,1,2].reduce((sum,k)=>sum+face[k]*(a[3+k]+b[3+k]+c[3+k]),0)
      assert.ok(facing>=0,`${name}: winding follows the normals`)
    }
  }
  assert.ok(kit.count(parts)<=(DEAR[name]??LIMIT),`${name}: ${kit.count(parts)} triangles`)
}

test('every kit piece is sound with its defaults and variants',()=>{
  assert.ok(pieces.length>105,`${pieces.length} pieces`)
  for(const [name,make] of pieces)for(const options of [{},...(VARIANTS[name]||[])])check(name,make(options))
})

test('pieces land where they are put, facing outwards',()=>{
  const {p,s}=kit.bounds(kit.bolt({at:[1,2,3],out:[0,1,0],r:.01}))
  assert.ok(Math.abs(p[0]-1)<1e-3&&Math.abs(p[2]-3)<1e-3)
  assert.ok(p[1]-s[1]/2>1.9999&&s[1]<s[0])
})

test('a mirrored piece keeps its size and its outward faces',()=>{
  const lamp=kit.place(kit.tailLamp(),{at:[.6,.8,2]}),other=kit.mirror(lamp)
  check('mirrored lamp',other)
  assert.ok(Math.abs(kit.bounds(lamp).p[0]+kit.bounds(other).p[0])<1e-9)
  assert.equal(kit.count(kit.both(lamp)),kit.count(lamp)*2)
})

test('rows and paths place the asked number of copies',()=>{
  const one=kit.rivet()
  assert.equal(kit.count(kit.row(one,5,.1)),kit.count(one)*5)
  assert.equal(kit.count(kit.ring(one,6)),kit.count(one)*6)
  assert.equal(kit.count(kit.along([[0,0,0,0,0,1],[1,0,0,0,0,1]],one,.25)),kit.count(one)*5)
})

// The renderer drops faces that look away, so a sheet that was modelled
// inside out would simply be missing.
test('solid pieces show their outside',()=>{
  const solid=[['tarpaulin'],['sandbag'],['drum'],['drum',{dents:1}],['fender'],['fender',{kind:'ball'}],['raftCanister'],['jerryCan'],['fin'],['bin',{kind:'wheelie'}],['toolBox'],['crate']]
  for(const [name,options] of solid){
    const flux=kit[name](options).map(([,mesh])=>{
      const {p}=mesh.bounds()
      let sum=0,area=0
      for(let i=0;i<mesh.v.length;i+=3){
        const [a,b,c]=[mesh.v[i],mesh.v[i+1],mesh.v[i+2]],u=core.minus(b,a),w=core.minus(c,a)
        const face=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]]
        for(let k=0;k<3;k++)sum+=face[k]*((a[k]+b[k]+c[k])/3-p[k])
        area+=Math.hypot(...face)
      }
      return {sum,area}
    }).sort((a,b)=>b.area-a.area)[0]
    assert.ok(flux.sum>0,`${name} ${JSON.stringify(options??{})} is inside out`)
  }
})

test('a pane fills the whole opening and nothing twice',()=>{
  const outlineArea=loop=>loop.reduce((sum,[x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]
    return sum+(x*v-u*y)/2
  },0)
  const meshArea=({v})=>{
    let sum=0
    for(let i=0;i<v.length;i+=3)sum+=outlineArea([v[i],v[i+1],v[i+2]])
    return sum
  }
  const openings=[[kit.rect(1.2,.8),.05],[[[-1,0],[1,0],[0,1]],.1],[kit.oval(.19,.12,.62,20),.016],[kit.oval(.19,.36,.35,20),.016]]
  for(const [outline,inset] of openings)
    assert.ok(Math.abs(meshArea(kit.pane(outline,{inset}))-outlineArea(outline))<1e-6)
})
