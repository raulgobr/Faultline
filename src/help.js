import {TOOLS,cssColor,RUN_TIME} from './game/common.js'

// The page "Controls": every key, how to drive, and where the city keeps what
// is worth trying. Facts of the city in here are checked by test/hud-page.test.js.
const keys=(...names)=>names.map(k=>`<kbd>${k}</kbd>`).join('')
const table=(title,rows,kind='')=>`<section class="${kind}"><h3>${title}</h3><ul>${rows
  .map(([name,text])=>`<li><span>${name}</span><span>${text}</span></li>`).join('')}</ul></section>`

// What this version has brought comes first. Nobody looks for it among the rest.
const fresh=[
  ['Missions',keys('O')],
  ['Upgrades',keys('I')],
  ['Sandbox and disasters',keys('U')],
  ['Demolition charges',keys('0')],
  ['Set them off',keys('Y')],
  ['Fly a helicopter or a jet',keys('Z')],
  ['Night and thunderstorm',keys('G')]
]
const movement=[
  ['Move',keys('W','A','S','D')],
  ['Look around',keys('Mouse','Arrows')],
  ['Boost',keys('Shift')],
  ['Launch / rise',keys('Space')],
  ['Descend',keys('C')],
  ['Toggle flight',keys('F')],
  ['Return to spawn',keys('R')],
  ['Teleport map',keys('M')],
  ['Run stats',keys('B')],
  ['Restore mouse aim',keys('L')],
  ['Vanish / reappear',keys('V')]
]
const actions=[
  ['Fire / strike',keys('Left click','Enter')],
  ['Select weapon or power',keys('1–0','Wheel')],
  ['Grab / throw',keys('Right click','E')],
  ['Grapple',keys('Hold Q')],
  ['Mask on / off',keys('N')],
  ['Lock most dangerous enemy',keys('Hold X')],
  ['Slow motion',keys('T')],
  ['Cycle lighting',keys('G')],
  ['Frame times',keys('J')],
  ['Hide HUD and weapon',keys('H')],
  ['Save screenshot',keys('K')],
  ['Pause / resume',keys('Esc','P')]
]
const driving=[
  ['Get in / out',keys('Z')],
  ['Drive and steer',keys('W','A','S','D')],
  ['Full speed',keys('Shift')],
  ['Look and aim',keys('Mouse')],
  ['Fire',keys('Left click')],
  ['Machine gun of a tank',keys('E')],
  ['Horn or siren of a car',keys('E')],
  ["Handbrake / ship's horn",keys('Space')]
]
const helicopter=[
  ['Fly',keys('W','A','S','D')],
  ['Turn',keys('Mouse')],
  ['Rise / sink',keys('Space','C')],
  ['Rockets',keys('Left click')],
  ['Nose gun',keys('E')],
  ['Flares against missiles',keys('F')]
]
const jet=[
  ['Faster / slower',keys('W','S')],
  ['Take off from 225 km/h',keys('Space')],
  ['Steer',keys('Mouse')],
  ['Roll',keys('A','D')],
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
  ['Next tool, hold for all',keys('Y')],
  ['Tool back / forward',keys('LB','RB')],
  ['Slow motion / set off charges','Cross up / down'],
  ['Mask / lighting','Cross left / right'],
  ['Map / pause',keys('Back','Start')]
]
// The districts around the old city, clockwise from the north.
export const districts=[
  ['Fernhill','Houses and gardens'],
  ['Dynamo Flats','Power station'],
  ['Lantern Quarter','Old town'],
  ['Brightwater Pier','Fairground'],
  ['Breakwater Field','Airport'],
  ['Cinder Point','Refinery'],
  ['Ironside Docks','Container port'],
  ['Fort Calder','Army base']
]
const places=touch=>[
  ['Tanks','Plaza beside the start'],
  ['Ships','South quay'],
  ['Cars','Any street'],
  ['Helicopters','Army base, airport'],
  ['Jets','Airport'],
  ['Petrol stations','Two quays, Northbank'],
  ['Way in','Doors, broken windows'],
  ['Way to the roof','Up the stairs'],
  ['Tanks, ships and petrol','On the map'+(touch?'':' '+keys('M'))]
]
const tip=(title,text)=>`<p class="tip">${title?`<b>${title}</b> • `:''}${text}</p>`

// `icon` draws a picture of ui.js by its name, `buttons` are the touch controls.
export function controlsPage(touch,icon,buttons){
  const power=(tool,i)=>`<li><i style="color:${cssColor(tool.color)}">${icon(tool.icon)}</i><span><b>${
    touch?'':keys((i+1)%10)+' '}${tool.name}${tool.reach?` <small>${tool.reach} m</small>`:''}</b>${tool.detail}</span></li>`
  return `
    <div class="guide">
      <div>${table('New',fresh,'keys')}${table('Movement',movement,'keys')}${table('Gamepad',gamepad,'keys')}</div>
      <div>${table('Actions',actions,'keys')}${table('Where to find it',places(touch))}${table('Districts',districts)}</div>
      <div>${table('In a vehicle',driving,'keys')}${table('Helicopter',helicopter,'keys')}${table('Jet',jet,'keys')}</div></div>
    ${touch?tip('','Drag on the left side to move and on the right to aim. Tap a slot to equip it. Use the large button to fire or strike.')+
      `<ul class="touch-guide">${buttons.map(([,image,label])=>`<li>${icon(image)}${label}</li>`).join('')}</ul>`:''}
    <h3>Weapons and powers</h3>
    <ul class="power-guide">${TOOLS.map(power).join('')}</ul>
    ${[
      ['Missions',`${touch?'Open them from the pause menu':'Press O'} and choose one. It takes you to the right place. A better medal pays more points.`],
      ['Upgrades',`Whatever you destroy earns points. ${touch?'Spend them under Upgrades in the pause menu':'Press I to spend them'}. You keep what you buy.`],
      ['Charges',`Take ${touch?'the last tool, tap':'tool 0, click'} a column and do the same on more columns.${touch?'':' Step back and press Y. They go off one after the other. Hold Y for all at once.'}`],
      ['Sandbox',`${touch?'Sandbox in the pause menu':'Press U. The page'} sets stars, traffic and gravity, and starts an earthquake, a tornado or a flood wave.`],
      ['Aircraft',`Stand beside one and ${touch?'tap the wheel button':'press Z. For the jet hold W, then Space'}. Keep an enemy in the crosshair until it is locked, then fire. You can get out in the air.`],
      ['Vehicles',`Stand beside one and ${touch?'tap the wheel button. The left side drives and steers':'press Z'}. Any car will do, whoever sits in it. Police cars and fire engines are free once their crew has left. When yours is shot to pieces, you are thrown clear.`],
      ['Buildings','Front doors slide open as you come close. The stairs lead from floor to floor and out onto the roof.'],
      ['Mask',`${touch?'Tap the mask button':'Press N'} to see through dust and smoke.`],
      ['Chain collapses','From the starting view, aim about one floor lower and fire two Impulse shots. Watch the tower on the left. A falling section can lodge against it, shear off floors or shower its windows with debris. Press B to check the damage.'],
      ['','Hold the cutter on a broken opening to reach the next support. The meteor marker shows the first obstruction. A wide machine gun sight means the barrel needs to cool. With a melee weapon, the brackets close when your target is in reach.'],
      ['','Hold X to lock the most dangerous enemy in clear sight. The lock stays until that one is gone, then moves on to the next. Press X again when a missile comes. A quick tap just turns you toward it. Vanishing preserves stars. Gunfire reveals your position.'],
      ['','Different buildings count separately. More severe damage brings reinforcements sooner. The timer under the stars shows when the next response is due.'],
      ['','Open the map to disappear and choose a new location. Time keeps moving. The camera button saves a screenshot during play.'],
      ['Time attack',`You have ${RUN_TIME} seconds. Chain hits to multiply your score by up to 8×.`]
    ].map(([title,text])=>tip(title,text)).join('')}`
}
