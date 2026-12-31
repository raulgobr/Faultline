import {TOOLS,cssColor,RUN_TIME} from './game/common.js'

// The page "Controls": every key, how to drive, and where the city keeps what
// is worth trying. Facts of the city in here are checked by test/hud-page.test.js.
const keys=(...names)=>names.map(k=>`<kbd>${k}</kbd>`).join('')
const table=(title,rows,kind='')=>`<section class="${kind}"><h3>${title}</h3><ul>${rows
  .map(([name,text])=>`<li><span>${name}</span><span>${text}</span></li>`).join('')}</ul></section>`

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
  ['Select weapon or power',keys('1–'+TOOLS.length,'Wheel')],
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
const places=touch=>[
  ['Tanks','Plaza beside the start'],
  ['Ships','South quay'],
  ['Cars','Any street'],
  ['Petrol stations','Two quays, Northbank'],
  ['Way in','Doors, broken windows'],
  ['Way to the roof','Up the stairs'],
  ['Tanks, ships and petrol','On the map'+(touch?'':' '+keys('M'))]
]
const tip=(title,text)=>`<p class="tip">${title?`<b>${title}</b> • `:''}${text}</p>`

// `icon` draws a picture of ui.js by its name, `buttons` are the touch controls.
export function controlsPage(touch,icon,buttons){
  const power=(tool,i)=>`<li><i style="color:${cssColor(tool.color)}">${icon(tool.icon)}</i><span><b>${
    touch?'':keys(i+1)+' '}${tool.name}${tool.reach?` <small>${tool.reach} m</small>`:''}</b>${tool.detail}</span></li>`
  return `
    <div class="guide">${table('Movement',movement,'keys')}${table('Actions',actions,'keys')}
      <div>${table('In a vehicle',driving,'keys')}${table('Where to find it',places(touch))}</div></div>
    ${touch?tip('','Drag on the left side to move and on the right to aim. Tap a slot to equip it. Use the large button to fire or strike.')+
      `<ul class="touch-guide">${buttons.map(([,image,label])=>`<li>${icon(image)}${label}</li>`).join('')}</ul>`:''}
    <h3>Weapons and powers</h3>
    <ul class="power-guide">${TOOLS.map(power).join('')}</ul>
    ${[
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
