import {test} from 'node:test'
import assert from 'node:assert/strict'
import {vec,seeded} from '../src/game/common.js'
import {CrowdRig} from '../src/game/crowd-model.js'
import {BodyPool,ABOUT,FLOATS,memory} from '../src/game/crowd-bones.js'
import {Library} from '../src/render/people-model.js'
import {wardrobe} from '../src/game/wardrobe.js'
import {outfit} from '../src/game/crowd-outfit.js'
import {bodyGLSL} from '../src/render/materials/people.js'
import {fleshGLSL} from '../src/render/materials/people-skin.js'
import {locksGLSL} from '../src/render/materials/people-hair.js'
import {stuffGLSL} from '../src/render/materials/people-cloth.js'
import {people as json,data} from './helpers/people-file.js'

// The real people of the game, not the stand-in of the other skin tests.
const library=new Library(json,data)
const GREY=0x867c6f,OLDER=library.models.filter(m=>m.old).map(m=>m.name),SUITS=['consultant','manager','tailor']
const colour=c=>parseInt(c.slice(1),16)
const light=c=>(c>>16&255)*.3+(c>>8&255)*.59+(c&255)*.11
// Seeds side by side begin alike, so these lie far apart.
const crowd=Array.from({length:1200},(_,i)=>{
  const style=wardrobe('civilian',seeded(i*7919)),look=outfit(style,'civilian')
  return {style,look,model:library.models[library.choose(look,'civilian',style)]}
})

test('Who has a suit in the wardrobe gets a body in a suit, with dark shoes, and nobody else does',()=>{
  for(const {style,model} of crowd){
    assert.equal(SUITS.includes(model.name),style.suit,model.name)
    if(style.suit)assert.ok(light(style.shoe)<60,'shoes '+style.shoe.toString(16))
  }
})

test('Grey hair mostly goes with the older faces',()=>{
  const grey=crowd.filter(({style})=>style.hair===GREY&&!style.suit),others=crowd.filter(({style})=>style.hair!==GREY&&!style.suit)
  const share=list=>list.filter(({model})=>OLDER.includes(model.name)).length/list.length
  assert.ok(grey.length>30)
  assert.ok(share(grey)>.7,'of the grey ones '+share(grey).toFixed(2))
  assert.ok(share(others)<.3,'of the others '+share(others).toFixed(2))
})

test('Every body is in use, and none fills the street',()=>{
  for(const woman of [false,true]){
    const group=crowd.filter(({look})=>look.woman===woman),names=json.models.filter(m=>m.role==='civilian'&&(m.sex==='female')===woman).map(m=>m.name)
    for(const name of names){
      const share=group.filter(({model})=>model.name===name).length/group.length
      assert.ok(share>.05&&share<.42,`${name} ${(share*100).toFixed()} %`)
    }
  }
})

test('One body comes in light and in dark skin',()=>{
  for(const name of ['courier','runner']){
    const tones=crowd.filter(({model})=>model.name===name).map(({look})=>light(look.complexion))
    assert.ok(Math.max(...tones)>165&&Math.min(...tones)<105,`${name} from ${Math.min(...tones).toFixed()} to ${Math.max(...tones).toFixed()}`)
  }
})

test('A uniform keeps the colours that it was painted for, clothes of civilians take those of the wardrobe',()=>{
  const row=(role,occupation)=>{
    const style={...wardrobe(role,seeded(5)),coat:0x123456,pants:0x345678,shoe:0x56789a}
    const a={id:1,role,occupation,p:vec(0,.02,0),face:vec(0,0,1),v:vec(),aim:vec(0,0,1),nozzle:vec(),speed:0,phase:0,pending:0,panic:0,recover:0,figure:memory(),style}
    const pool=new BodyPool(),rig=new CrowdRig()
    rig.begin()
    pool.begin(library,1)
    rig.bodies=pool
    pool.group(library.choose(outfit(style,role),role,style),0)
    rig.draw(a,0,a)
    return {model:pool.model,of:what=>pool.rows[what*8+3]}
  }
  for(const role of ['patrol','apc','truck','engine','ambulance']){
    const {model,of}=row(role,role),{colors}=json.models[model.index]
    assert.notEqual(model.role,'civilian')
    assert.equal(of(ABOUT.COAT),colour(colors.coat),role)
    assert.equal(of(ABOUT.LEGS),colour(colors.trousers),role)
    assert.equal(of(ABOUT.SHOES),colour(colors.shoes),role)
  }
  const {of}=row('civilian')
  assert.deepEqual([ABOUT.COAT,ABOUT.SHOES].map(of),[0x123456,0x56789a])
  assert.ok(FLOATS>0)
})

test('Only skin mirrors as little as skin, because light and thermal mask tell it by that',()=>{
  const parts=(fleshGLSL+locksGLSL+stuffGLSL+bodyGLSL).split(/^void /m).slice(1),found={}
  for(const text of parts)for(const [,value] of text.matchAll(/s\.f0=(?:mix\()?([^;]+);/g))
    for(const n of value.match(/(?<![\w.])\.\d+/g)??[])(found[text.match(/^\w+/)[0]]??=[]).push(+n)
  assert.ok(found.fleshSurface.every(v=>v<.0313),'skin '+found.fleshSurface)
  for(const name of ['locksSurface','clothSurface','leatherSurface','hardSurface','eyeSurface','bodySurface'])
    assert.ok(found[name].every(v=>v>.0315),name+' '+found[name])
  assert.ok(found.clothSurface.every(v=>v<.0357)&&found.leatherSurface.every(v=>v>.0357),'gear mirrors more than cloth')
})
