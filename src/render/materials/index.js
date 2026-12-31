import {streetsGLSL} from './streets.js'
import {pavingGLSL} from './paving.js'
import {settsGLSL} from './setts.js'
import {bedsGLSL} from './beds.js'
import {terrainGLSL} from './terrain.js'
import {finishGLSL} from './finish.js'
import {dentsGLSL} from './dents.js'
import {vehiclesGLSL} from './vehicles.js'
import {peopleGLSL} from './people.js'
import {deviceGLSL} from './device.js'
import {metalsGLSL} from './metals.js'
import {structureGLSL} from './structure.js'
import {woundsGLSL} from './wounds.js'
import {facadesGLSL} from './facades.js'
import {waterGLSL} from './water.js'
import {foliageGLSL} from './foliage.js'
import {cargoGLSL} from './cargo.js'
import {skylineGLSL} from './skyline.js'
import {roomToolsGLSL} from './room-tools.js'
import {roomFinishesGLSL} from './room-finishes.js'
import {roomShelvesGLSL} from './room-shelves.js'
import {roomThingsGLSL} from './room-things.js'
import {bloodGLSL} from './blood.js'
import {plantGLSL} from './plant.js'
import {tanksGLSL} from './tanks.js'
import {RUNS} from '../../game/areas/refinery-shapes.js'

// All material functions, and the switch that picks one per part.
export const materialSource=[
  streetsGLSL,
  pavingGLSL,
  settsGLSL,
  terrainGLSL,
  finishGLSL,
  bedsGLSL,
  roomToolsGLSL,
  dentsGLSL,
  vehiclesGLSL,
  peopleGLSL,
  deviceGLSL,
  metalsGLSL,
  structureGLSL,
  woundsGLSL,
  facadesGLSL,
  waterGLSL,
  foliageGLSL,
  cargoGLSL,
  skylineGLSL,
  roomFinishesGLSL,
  roomShelvesGLSL,
  roomThingsGLSL,
  bloodGLSL,
  plantGLSL,
  tanksGLSL
].join('\n')
export const materialMain=`
  if(id>=10.&&id<=15.)facadeSurface(s);
  else if(id==40.)roomSurface(s);
  else if(id==2.)roadSurface(s);
  else if(id==17.&&seed==18.)deckSurface(s);
  else if(id==3.&&seed>.5)settsSurface(s);
  else if(id==3.)pavingSurface(s);
  else if(id==18.)markSurface(s);
  else if(id==47.)bloodSurface(s);
  else if(plantPart(mod(seed,1024.)))plantSurface(s);
  else if(w.y<.4&&device<.5&&groundPart(s))streetPart=true;
  else if(id==33.&&seed>.5)bedSurface(s,seed>1.5);
  else if(id==33.)turfSurface(s);
  else if(id==48.)woundSurface(s);
  else if(id==39.)craterSurface(s);
  else if(id==4.)waterSurface(s);
  else if(id==9.)leafSurface(s);
  else if(id==27.)barkSurface(s);
  else if(id==5.)skylineSurface(s);
  else if(id==20.)paintSurface(s);
  else if(id==21.)tyreSurface(s);
  else if(id==8.)glassSurface(s);
  else if(id==37.)personSurface(s);
  else if(id==6.&&seed>=${RUNS}.)tankSurface(s);
  else if(id==6.||id==19.||id==22.)metalSurface(s);
  else if(id==7.&&seed==7.)paperSurface(s);
  else if(id==7.)glowSurface(s);
  else if(id>=23.&&id<=26.)deviceSurface(s);
  else if(id==29.||id==30.)signSurface(s);
  else structureSurface(s);
`
