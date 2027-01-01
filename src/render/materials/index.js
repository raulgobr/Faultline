import {streetsGLSL} from './streets.js'
import {pavingGLSL} from './paving.js'
import {plazaGLSL} from './plaza.js'
import {settsGLSL} from './setts.js'
import {bedsGLSL} from './beds.js'
import {greensGLSL} from './greens.js'
import {coverGLSL} from './country-cover.js'
import {terrainGLSL} from './terrain.js'
import {airfieldGroundGLSL} from './airfield-ground.js'
import {FIELD_GROUND} from '../../game/areas/airfield-ground.js'
import {FIELD_SIGN} from './airfield-letters.js'
import {finishGLSL} from './finish.js'
import {dentsGLSL} from './dents.js'
import {vehiclesGLSL} from './vehicles.js'
import {peopleGLSL} from './people.js'
import {deviceGLSL} from './device.js'
import {metalsGLSL} from './metals.js'
import {structureGLSL} from './structure.js'
import {airframeGLSL} from './airframe.js'
import {ARMOURED,armourGLSL} from './armour.js'
import {woundsGLSL} from './wounds.js'
import {facadesGLSL} from './facades.js'
import {bayPlaceGLSL,curtainGLSL,inBay} from './facade-curtain.js'
import {waterGLSL} from './water.js'
import {foliageGLSL,mipGLSL} from './foliage.js'
import {forestGLSL} from './forest.js'
import {cargoGLSL} from './cargo.js'
import {shipsGLSL} from './ships.js'
import {skylineGLSL} from './skyline.js'
import {roomToolsGLSL} from './room-tools.js'
import {roomFinishesGLSL} from './room-finishes.js'
import {roomShelvesGLSL} from './room-shelves.js'
import {roomThingsGLSL} from './room-things.js'
import {roomGoodsGLSL} from './room-goods.js'
import {bloodGLSL} from './blood.js'
import {plantGLSL} from './plant.js'
import {reactorGLSL} from './reactor.js'
import {quarryGLSL} from './quarry.js'
import {damGLSL} from './dam.js'
import {tanksGLSL} from './tanks.js'
import {armyGLSL} from './army.js'
import {finishesGLSL} from './finishes.js'
import {plumageGLSL} from './plumage.js'
import {shopsGLSL} from './shops.js'
import {RUNS} from '../../game/areas/refinery-shapes.js'
import {oldSteelGLSL} from './old-steel.js'
import {OLD_STEEL} from '../../game/rail-shapes.js'
import {SKIN} from '../../game/fighter-paint.js'
import {goliathGLSL} from './goliath.js'
import {hideGLSL} from './sealife.js'
import {airlinerGLSL} from './airliner.js'

// All material functions, and the switch that picks one per part.
export const materialSource=[
  streetsGLSL,
  pavingGLSL,
  plazaGLSL,
  settsGLSL,
  greensGLSL,
  coverGLSL,
  terrainGLSL,
  finishGLSL,
  airfieldGroundGLSL,
  bedsGLSL,
  roomToolsGLSL,
  dentsGLSL,
  vehiclesGLSL,
  peopleGLSL,
  deviceGLSL,
  metalsGLSL,
  structureGLSL,
  airframeGLSL,
  airlinerGLSL,
  goliathGLSL,
  armourGLSL,
  woundsGLSL,
  bayPlaceGLSL,
  inBay(facadesGLSL+curtainGLSL),
  waterGLSL,
  mipGLSL+forestGLSL+foliageGLSL,
  cargoGLSL,
  shipsGLSL,
  skylineGLSL,
  roomFinishesGLSL,
  roomShelvesGLSL,
  roomThingsGLSL,
  roomGoodsGLSL,
  bloodGLSL,
  plantGLSL,
  reactorGLSL,
  quarryGLSL,
  damGLSL,
  tanksGLSL,
  armyGLSL,
  plumageGLSL,
  hideGLSL,
  finishesGLSL,
  oldSteelGLSL,
  shopsGLSL
].join('\n')
export const materialMain=`
  if(${ARMOURED})armourSurface(s);
  else if(airlinerPart())airlinerSurface(s);
  else if(id>=10.&&id<=15.)towerSurface(s);
  else if(id==40.)roomSurface(s);
  else if(id==2.&&seed==${FIELD_GROUND}.){streetPart=true;fieldSurface(s);}
  else if(id==2.)roadSurface(s);
  else if(id==17.&&seed==18.)deckSurface(s);
  else if(id==3.&&seed>1.5)plazaSurface(s,seed>2.5);
  else if(id==3.&&seed>.5)settsSurface(s);
  else if(id==3.)pavingSurface(s);
  else if(id==18.)markSurface(s);
  else if(id==47.)bloodSurface(s);
  else if(reactorPart(mod(seed,1024.)))reactorSurface(s,mod(seed,1024.));
  else if(quarryPart(mod(seed,1024.)))quarrySurface(s,mod(seed,1024.));
  else if(plantPart(mod(seed,1024.)))plantSurface(s);
  else if(id==45.)coverSurface(s);
  else if(damPart(mod(seed,1024.)))damSurface(s);
  else if(id==33.&&seed==6.)metalSurface(s);
  else if(id==33.&&seed>2.5)greenSurface(s);
  else if(w.y<.4&&device<.5&&groundPart(s))streetPart=true;
  else if(id==33.&&seed>.5)bedSurface(s,seed>1.5);
  else if(id==33.)turfSurface(s);
  else if(id==48.)woundSurface(s);
  else if(id==52.)shopSurface(s);
  else if(id==39.)craterSurface(s);
  else if(id==4.)waterSurface(s);
  else if(id==9.)leafSurface(s);
  else if(id==27.)barkSurface(s);
  else if(id==5.)skylineSurface(s);
  else if(id==20.)paintSurface(s);
  else if(id==21.)tyreSurface(s);
  else if(id==8.)glassSurface(s);
  else if(id==37.)personSurface(s);
  else if(onGoliath())goliathSurface(s);
  else if(armyPart())armySurface(s);
  else if(id==6.&&seed>=${RUNS}.)tankSurface(s);
  else if(id==6.&&seed==${OLD_STEEL}.)oldSteel(s);
  else if(id==6.||id==19.||id==22.)metalSurface(s);
  else if(id==7.&&seed==7.)paperSurface(s);
  else if(id==7.)glowSurface(s);
  else if(id>=23.&&id<=26.)deviceSurface(s);
  else if(id==29.&&seed==${FIELD_SIGN}.)fieldSign(s);
  else if(id==29.||id==30.)signSurface(s);
  else if(id==0.&&seed>=${SKIN.CODE}.&&seed<${SKIN.CODE+100}.)airframeSurface(s);
  else structureSurface(s);
`
