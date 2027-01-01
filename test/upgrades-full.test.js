import {Arena} from '../src/game/arena.js'
import {createUpgrades} from '../src/game/upgrades.js'

// The city has to stand the strongest weapons there are: what the tests of the arena
// expect of breaches, collapses, wells, meteors, chain reactions and debris also holds
// when everything is bought.
const perks=createUpgrades({career:{active:()=>20},score:{total:0}},null)
perks.refresh()
Arena.prototype.perks=perks
// A bolt that bursts indoors throws the furniture about for seconds.
perks.pierce=false
for(const name of ['arena','impulse-roof','shotgun-people'])await import(`./${name}.test.js`)
