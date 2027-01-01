import {TOOLS,cssColor,RUN_TIME} from './game/common.js'
import {STEP} from './game/haul.js'
import {COUNTDOWN,SAFE} from './game/reactor.js'
import {FILLS,HOLDS} from './game/cloak.js'

// The page "Controls": every key, how to drive, and where the city keeps what
// is worth trying. Facts of the city in here are checked by test/hud-page.test.js.
const keys=(...names)=>names.map(k=>`<kbd>${k}</kbd>`).join('')
const table=(title,rows,kind='')=>`<section class="${kind}"><h3>${title}</h3><ul>${rows
  .map(([name,text])=>`<li><span>${name}</span><span>${text}</span></li>`).join('')}</ul></section>`

// The rule of the game comes first. Nobody looks for it among the keys.
const stake=[
  ['Points with stars','Your haul'],
  ['Each further star','+'+STEP*100+'% for all of it'],
  ['Last star gone','The haul is safe'],
  ['Armor broken','Half of it is lost']
]
const extras=[
  ['Missions',keys('O')],
  ['Upgrades',keys('I')],
  ['Sandbox and disasters',keys('U')],
  ['Demolition charges',keys('0')],
  ['Set them off',keys('Y')],
  ['Fly a helicopter or a jet',keys('Z')],
  ['Hold the light or let it change',keys('G')]
]
const movement=[
  ['Move',keys('W','A','S','D')],
  ['Look around',keys('Mouse','Arrows')],
  ['Boost',keys('Shift')],
  ['Launch / rise',keys('Space')],
  ['Descend',keys('C')],
  ['Toggle flight',keys('F')],
  ['Back to the plaza',keys('R')],
  ['Teleport map',keys('M')],
  ['Run stats / frame times',keys('B','J')],
  ['Restore mouse aim',keys('L')],
  ['Vanish / reappear',keys('V')]
]
const actions=[
  ['Fire / strike',keys('Left click','Enter')],
  ['Select weapon or power',keys('1–0','Wheel')],
  ['Grab / throw',keys('Right click','E')],
  ['Grapple',keys('Hold Q')],
  ['Mask on / off',keys('N')],
  ['Retarget / track enemy',keys('Tap X','Hold X')],
  ['Slow motion',keys('T')],
  ['Save screenshot / display on and off',keys('K','H')],
  ['Pause / resume',keys('Esc','P')]
]
const driving=[
  ['Get in / out',keys('Z')],
  ['Drive and steer',keys('W','A','S','D')],
  ['Full speed',keys('Shift')],
  ['Cannon / machine gun',keys('Left click','E')],
  ['Horn or siren of a car',keys('E')],
  ["Handbrake / ship's horn",keys('Space')]
]
const helicopter=[
  ['Fly and turn',keys('W','A','S','D','Mouse')],
  ['Rise / sink',keys('Space','C')],
  ['Rockets',keys('Left click')],
  ['Nose gun',keys('E')],
  ['Flares against missiles',keys('F')]
]
const jet=[
  ['Faster / slower',keys('W','S')],
  ['Take off from 225 km/h',keys('Space')],
  ['Steer and roll',keys('Mouse','A','D')],
  ['Afterburner',keys('Shift')],
  ['Cannon, missile when locked',keys('Left click')],
  ['Bombs',keys('E')],
  ['Flares against missiles',keys('F')]
]
const gamepad=[
  ['Move, push for full speed','Left stick'],
  ['Look, push to lock on','Right stick'],
  ['Fire',keys('RT')],
  ['Grab or second gun',keys('LT')],
  ['Up / down',keys('A','B')],
  ['Get in / out',keys('X')],
  ['Tools, hold Y for all',keys('LB','RB','Y')],
  ['Flares in an aircraft',keys('LB','RB')],
  ['Slow motion / charges','Cross up / down'],
  ['Mask / lighting','Cross left / right'],
  ['Map / pause',keys('Back','Start')]
]
// The districts: what is there, how it is called, and on which side of the old city.
export const districts=[
  ['Airport','Breakwater Field','south'],
  ['Army base','Fort Calder','northwest'],
  ['Container port','Ironside Docks','west'],
  ['Refinery','Cinder Point','southwest'],
  ['Nuclear power station','Dynamo Flats','northeast'],
  ['Old town','Lantern Quarter','east'],
  ['Fairground','Brightwater Pier','southeast'],
  ['Houses and gardens','Fernhill','north'],
  ['Main terminal','Breakwater International','southeast'],
  ['Freight and hangars','Cargo City','southwest'],
  ['Runways','The Runways','south'],
  ['New town','Meridian','east'],
  ['Mountain village','Highmoor','north'],
  ['Timber town','Pinewood','northwest'],
  ['Farms','Goldfield','northeast'],
  ['Quarry','Greyrock Quarry','northeast']
]
const places=touch=>[
  ['Tanks','Fort Calder parade ground'],
  ['Helicopters','Fort Calder helipads'],
  ['Jets','Fort Calder airstrip'],
  ['Armed cutter','Fort Calder east quay'],
  ['Freighter and motorboat','South quay'],
  ['Haul truck, bulldozer','Greyrock Quarry'],
  ['Tractor, harvester','Goldfield'],
  ['Cars','Any street'],
  ['Petrol stations','Two quays, Northbank'],
  ['Way in','Doors, broken windows'],
  ['Way to the roof','Up the stairs'],
  ['Glass lift','Walk in, The Needle'],
  ['Vehicles and petrol','On the map'+(touch?'':' '+keys('M'))]
]
const quarters=districts.map(([what,name,side])=>[what,name+', '+side])
const tip=(title,text)=>`<p class="tip">${title?`<b>${title}</b> • `:''}${text}</p>`

// `icon` draws a picture of ui.js by its name, `buttons` are the touch controls.
export function controlsPage(touch,icon,buttons){
  const power=(tool,i)=>`<li><i style="color:${cssColor(tool.color)}">${icon(tool.icon)}</i><span><b>${
    touch?'':keys((i+1)%10)+' '}${tool.name}${tool.reach?` <small>${tool.reach} m</small>`:''}</b>${tool.detail}</span></li>`
  return `
    <div class="guide">
      ${table('Your haul',stake)}${table('Movement',movement,'keys')}
      ${table('Actions',actions,'keys')}${table('Missions and more',extras,'keys')}${table('Gamepad',gamepad,'keys')}
      ${table('In a vehicle',driving,'keys')}${table('Helicopter',helicopter,'keys')}${table('Jet (F-16)',jet,'keys')}
      ${table('Where to find it',places(touch))}${table('Districts',quarters)}</div>
    ${touch?tip('','Drag on the left side to move and on the right to aim. Tap a slot to equip it. Use the large button to fire or strike.')+
      `<ul class="touch-guide">${buttons.map(([,image,label])=>`<li>${icon(image)}${label}</li>`).join('')}</ul>`:''}
    <h3>Weapons and powers</h3>
    <ul class="power-guide">${TOOLS.map(power).join('')}</ul>
    <div class="tips">${[
      ['Missions',`${touch?'Open them from the pause menu':'Press O'} and choose one. It takes you to the right place. A better medal pays more points.`],
      ['Upgrades',`Points that are safe buy upgrades. ${touch?'Open Upgrades in the pause menu':'Press I'}. You keep what you buy.`],
      ['Charges',`Take ${touch?'the last tool, tap':'tool 0, click'} a column and do the same on more columns.${touch?'':' Step back and press Y. They go off one after the other. Hold Y for all at once.'} In the sandbox a planned collapse pays more than three times as much, and twice that if no other building loses a floor.`],
      ['Sandbox',`${touch?'Sandbox in the pause menu':'Press U. The page'} sets stars, traffic and gravity, and starts an earthquake, a tornado or a flood wave.`],
      ['Fort Calder',`${touch?'Open the map':'Press M'} and pick a tank, helicopter, fighter jet or cutter under Vehicles to drive. Choose Street, then Reappear. ${touch?'Tap the wheel button':'Press Z'} to board.`],
      ['Aircraft',`${touch?'Accelerate straight ahead to take off in a jet':'For a jet, hold W and Shift, then press Space at 225 km/h'}. Keep an enemy in the crosshair until it is locked, then fire. To land, ${touch?'slow down':'hold S'} and come in low over one of the two runways south of the airport. You can also get out in the air.`],
      ['Mountains',`Walk into a cable car in Highmoor. Its doors close and it takes you to the summit. ${touch?'':'Space gets you out on the way. '}Run over the end of the glider ramp up there to fly down.${touch?'':' W is faster, S slower, and Space lets go.'} Wind on a slope carries you.`],
      ['Forest fires','Blasts, burning wrecks and lightning light grass and trees, and the wind carries the fire on to the villages. A large blast close to the flames blows them out.'],
      ['Reactor',`Break the pumps or cooling towers of Dynamo Flats and a core overheats. Something heavy on a dome does it at once. Once it melts down you have ${COUNTDOWN} seconds to get ${SAFE} m away.`],
      ['Dam','Keep hitting the wall of Stillwater Dam until it cracks, then leave the valley. The lake behind it comes down to the bay.'],
      ['Vehicles',`Stand beside one and ${touch?'tap the wheel button. The left side drives and steers':'press Z'}. Any car will do, whoever sits in it. Police cars and fire engines are free once their crew has left.`],
      // A touch screen has no button for the lock.
      ...touch?[]:[['Enemies','Each tap of X picks the most dangerous threat in sight. Incoming missiles come first. Hold X to stay on your target until it is gone, then track the next one.']],
      ['Stars','More severe damage brings reinforcements sooner. Under the stars you read why the last one came. While they search for you, it says how long you still have to stay out of sight.'],
      ['What feeds the hunt','Three places, marked on the map, and what you destroy there is missing for the rest of the run. Without the radar, dome and mast of Fort Calder no tank and no helicopter comes. Without most of the tanks of Cinder Point half as many come, and late. Without the power station at Dynamo Flats they lose you sooner in dark streets.'],
      ['Hiding',`Out of their sight you can vanish, jump on the map and go back to the plaza for nothing. While they see you, vanishing lasts ${HOLDS} seconds and a jump takes the whole charge. It refills in ${FILLS}. Your stars stay, and gunfire reveals you.`],
      ['Night and weather','They change by themselves. In the dark, in rain, in smoke and under trees they see you from less far, and in a storm no helicopter takes off.'],
      ['Mask',`${touch?'Tap the mask button':'Press N'} to see through dust and smoke.`],
      ['Weapons','Hold the cutter on a broken opening to reach the next support. A wide machine gun sight means the barrel needs to cool. With a melee weapon, the brackets close when your target is in reach.'],
      ['Series and chains','In the sandbox, hits that follow within 3.5 seconds are a series and pay up to three times as much. When a building falls on another one, the second pays double and each further one three times as much.'],
      ['Time attack',`You have ${RUN_TIME} seconds. Chain hits to multiply your score by up to 8×.`]
    ].map(([title,text])=>tip(title,text)).join('')}</div>`
}
