import {FINISH as F} from '../../src/game/finishes.js'
import {coach} from '../../src/game/automotive-coach.js'
import {merge} from '../../src/game/automotive-mesh.js'
import {FineBody} from './cars-body.mjs'
import {FineHouse} from './cars-house.mjs'
import {bonnet,boot} from './cars-decks.mjs'
import {mirror,handles,sill,moulding,rails,wing} from './cars-trim.mjs'
import {liners,underbody,engine,cowl} from './cars-under.mjs'
import {door} from './cars-door.mjs'
import {mended} from './cars-tools.mjs'

// Close-ups of the coachwork of saloon, SUV, hatchback and van. Every shape
// keeps the box of the plain one, so dents and loose panels fit both.
const both=meshes=>merge(...meshes).both()
const shade={reach:.32,strength:.85}

export function build(name){
  const fine=new FineBody(name).open(),grips=handles(fine)
  fine.close()
  const hood=bonnet(fine),lid=boot(fine),house=new FineHouse(fine).build()
  const glass=mirror(fine),cover=sill(fine),strips=moulding(fine),rail=rails(fine,house),tail=wing(fine)
  return {fine,grips,hood,lid,house,glass,cover,strips,rail,tail}
}
export default function*(){
  for(const name of (process.env.CARS||'saloon,suv,hatch,van').split(','))yield* car(name)
}
function* car(name){
  const {boxes}=coach(name),made=build(name),{fine,grips,hood,lid,house,glass,cover,strips,rail,tail}=made
  const under=underbody(fine),bay=engine(fine),scuttle=cowl(fine)
  const one=(piece,parts,more)=>({name:name+piece+'+',box:boxes[piece.replace('Torn','')],
    parts:parts.map(([finish,mesh])=>[finish,mended(mesh)]).filter(([,mesh])=>mesh.v.length),shade,...more})
  const cage=[[F.OWN,both([...house.paint,...glass.paint,...tail.paint])],[F.PLASTIC,both([...glass.plastic,...tail.plastic])],
    [F.AMBER_LENS,both(glass.amber)],[F.GLOSS_BLACK,both(glass.gloss)]]
  if(house.window)cage.push([F.WINDOW,both(house.window)])
  const paint=[...fine.paint,...grips.paint,...(lid?[lid]:[])]
  const shell=one('Shell',[[F.OWN,both(paint)],[F.STEEL,both(grips.bright)],[F.ALUMINIUM,both(fine.metal)],[F.RUBBER,both(grips.dark)]])
  yield shell
  yield one('Cage',cage)
  yield one('Glass',[[F.OWN,both(house.glass)],[F.GLOSS_BLACK,both(house.pane)]],{shade:false})
  yield one('Seals',[[F.RUBBER,both(house.seal)],[F.CHROME,both(house.trim)],[F.GLOSS_BLACK,both([...house.gloss,...rail.foot])],
    [F.GAP,both(house.dark)],[F.ALUMINIUM,both(rail.bar)]])
  yield one('Black',[[F.PLASTIC,both([...fine.plastic,...cover.plastic,...strips,...scuttle.plastic,...liners(fine),...bay.plastic,...under.pan])],
    [F.GAP,both([...fine.dark,...scuttle.gap,...cover.gap])],
    [F.DARK_STEEL,merge(...under.dark,...bay.dark)],[F.STEEL,merge(...under.steel,...bay.steel)],[F.RUSTY,merge(...under.rust)],
    [F.ALUMINIUM,merge(...bay.alloy)],[F.RUBBER,merge(...bay.rubber)],[F.YELLOW,merge(...bay.yellow)],[F.RED,merge(...bay.red)],
    [F.WHITE,merge(...bay.white)],[F.BLACK,merge(...bay.tub,...bay.paint)]],{against:[shell.parts[0][1]]})
  yield one('Bonnet',[[F.OWN,hood.outer.both()]])
  yield one('BonnetTorn',[[F.OWN,merge(hood.outer,hood.inner).both()]])
  const skin=fine.spec.bumpers?F.PLASTIC:F.OWN
  for(const [piece,meshes,back] of [['Nose',fine.nose,fine.noseBack],['Tail',fine.tail,fine.tailBack]]){
    const mesh=merge(...meshes)
    yield one(piece,[[skin,mesh.both()]])
    yield one(piece+'Torn',[[skin,mesh.both()],[F.PLASTIC,both(back)]])
  }
  yield* door(name,made)
}
