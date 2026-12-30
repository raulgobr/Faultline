// The chapters of the tour, and which of them share a browser. The groups play
// at the same time and take about as long as each other.
import {car,hijack,tank} from './tour-drive.mjs'
import {people,shotgun} from './tour-people.mjs'
import {mask} from './tour-sight.mjs'
import {ambulance,building,petrol} from './tour-town.mjs'
import {army,bridges,destroy} from './tour-war.mjs'

export const chapters={mask,shotgun,people,tank,hijack,car,building,petrol,ambulance,army,bridges,destroy}
export const groups=[['mask','shotgun','people','ambulance','army'],['tank','hijack','car','building'],['petrol','bridges','destroy']]
