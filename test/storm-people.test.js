import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Crowd} from '../src/game/crowd.js'
import {ID,vec} from '../src/game/common.js'
import {Score} from '../src/game/score.js'
import {haste,sheltered,wantsUmbrella} from '../src/game/weather-people.js'

const STEP=1/60
// Forty-eight people on an empty street in front of the camera.
function street(rain){
  const arena={city:{towers:[],props:[]},cars:[],ruins:[],score:new Score()},crowd=arena.crowd=new Crowd(arena)
  while(crowd.people.length)crowd.remove(crowd.people.length-1)
  crowd.refreshBins()
  for(let i=0;i<48;i++)crowd.add(vec((i%8-3.5)*1.6,.02,18-Math.floor(i/8)*2))
  if(rain)arena.weather={rain,storm:1,wind:vec(12,0,-3)}
  const view={eye:vec(0,1.67,26),q:ID,quality:'high',aspect:16/9,fov:80}
  const pictures=n=>{for(let i=0;i<n;i++){crowd.time+=STEP;crowd.build(view)}return crowd.rig.parts}
  return {crowd,pictures}
}
const canopies=parts=>parts.filter(a=>a.shape==='parasol')

test('In the rain about half of the people put up an umbrella, in dry weather nobody',()=>{
  const dry=street(0),wet=street(.8)
  assert.equal(canopies(dry.pictures(40)).length,0)
  assert.ok(dry.crowd.people.every(a=>a.figure&&a.figure.brolly===undefined),'nothing is even asked in dry weather')
  const list=canopies(wet.pictures(60)),up=wet.crowd.people.filter(sheltered)
  assert.ok(up.length>=14&&up.length<=36,up.length+' of 48')
  assert.equal(list.length,up.length)
  // Over the head of its owner, close enough to keep the shoulders dry, and
  // upright but for a little lean against the wind.
  for(const a of list){
    const owner=up.reduce((best,b)=>Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)<Math.hypot(best.p.x-a.p.x,best.p.z-a.p.z)?b:best)
    const away=Math.hypot(owner.p.x-a.p.x,owner.p.z-a.p.z),height=(a.p.y-owner.p.y)/owner.style.size,tip=vec(0,1,0).applyQuaternion(a.q)
    assert.ok(away<.55,away+' m away')
    assert.ok(height>1.8&&height<2.2,'above the head: '+height.toFixed(2))
    assert.ok(tip.y>.97&&tip.x<-.05)
  }
  wet.crowd.arena.weather.rain=0
  assert.equal(canopies(wet.pictures(60)).length,0,'and folds it when the rain is over')
})
test('Whoever panics lets go of the umbrella, and a crew has none',()=>{
  const {crowd,pictures}=street(.8)
  pictures(60)
  const a=crowd.people.find(sheltered)
  assert.ok(wantsUmbrella(a,.8))
  a.panic=6
  assert.ok(!wantsUmbrella(a,.8))
  assert.ok(!wantsUmbrella({...a,panic:0,role:'police'},.8)&&!wantsUmbrella({...a,panic:0,indoor:{}},.8))
  a.panic=0
  assert.ok(!wantsUmbrella(a,.01),'a few drops are no reason')
})
test('A downpour makes people walk faster, never run',()=>{
  assert.equal(haste(undefined),1)
  assert.equal(haste({rain:0}),1)
  assert.ok(haste({rain:.3})>1.05&&haste({rain:.3})<haste({rain:.9})&&haste({rain:1})<=1.25)
})
