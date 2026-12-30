// The chapters of the tour, and which of them share a browser. The groups play
// at the same time and take about as long as each other.
import {hijack,tank} from './tour-drive.mjs'
import {people,shotgun} from './tour-people.mjs'

export const chapters={people,shotgun,tank,hijack}
export const groups=[['people','shotgun'],['tank','hijack']]
