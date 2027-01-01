// The chapters of the tour, and which of them share a browser. The groups play
// one after the other. Whoever changes the career or the switches of the sandbox
// comes last in its group: the browser keeps both for the next city.
import {helicopter,jet} from './tour-air.mjs'
import {blaze,streets} from './tour-blaze.mjs'
import {boss} from './tour-boss.mjs'
import {chargesChapter as charges} from './tour-charges.mjs'
import {difficulty} from './tour-difficulty.mjs'
import {disasterChapters} from './tour-disasters.mjs'
import {districts} from './tour-districts.mjs'
import {car,hijack,tank} from './tour-drive.mjs'
import {haul} from './tour-haul.mjs'
import {hide} from './tour-hide.mjs'
import {fuel,lines} from './tour-lines.mjs'
import {looks} from './tour-looks.mjs'
import {missile} from './tour-missile.mjs'
import {sandbox} from './tour-sandbox.mjs'
import {pad} from './tour-pad.mjs'
import {people,shotgun} from './tour-people.mjs'
import {quiet} from './tour-quiet.mjs'
import {train} from './tour-rails.mjs'
import {boat,ship} from './tour-sail.mjs'
import {mask} from './tour-sight.mjs'
import {sky} from './tour-sky.mjs'
import {ambulance,building,petrol} from './tour-town.mjs'
import {army,bridges,destroy} from './tour-war.mjs'

export const chapters={mask,shotgun,people,tank,hijack,boat,ship,car,building,petrol,ambulance,army,missile,bridges,destroy,
  ...districts,looks,...disasterChapters,train,blaze,streets,helicopter,jet,pad,charges,sandbox,boss,haul,difficulty,
  lines,fuel,hide,quiet,sky}
export const groups=[['mask','shotgun','people','ambulance','army','missile'],['tank','hijack','car','ship','building'],['boat','petrol','bridges','destroy'],
  [...Object.keys(districts),'looks'],['quake','tornado','flood'],['train','blaze','streets'],['helicopter','jet','pad','charges'],
  ['lines','fuel','hide'],['sandbox','boss'],['haul','difficulty'],['quiet','sky']]
// Chapters that need its buttons, or the key G, which only works there.
export const inSandbox=new Set(['looks','sky','blaze','boss',...Object.keys(disasterChapters),'sandbox'])
// Goes on in the city of the chapter before. Its limit counts from there.
export const onward=new Set(Object.keys(districts))
// Seconds of the city that a chapter may take, if it needs more than usual.
// Whoever comes from outside first drives half a kilometre.
export const limits={army:110,ambulance:160,hijack:110,bridges:130,people:90,looks:110,quake:130,tornado:170,flood:370,
  sandbox:200,train:210,blaze:310,streets:150,helicopter:150,jet:110,charges:200,boss:280,haul:190,
  lines:120,fuel:120,hide:140,quiet:170,sky:200}
