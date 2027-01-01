// The page Statistics of the window: eight numbers of this run. The page after the end of a
// run shows the same ones, and the career keeps the best of each, see career.js. Nothing is
// counted here, every number is looked up when somebody wants to see it.
const fmt=new Intl.NumberFormat('en-US')
const ARMY=['tank','apc','truck','helicopter','fighter','landing']
const ROWS=[
  ['districts','Districts',arena=>arena.districts?.down],
  ['buildings','Buildings',({score})=>score.counts.tower],
  ['floors','Floors',({score})=>score.counts.floors],
  ['chain','Longest chain',({score})=>score.bestChain],
  ['bridges','Bridges',({score})=>score.counts.bridge],
  ['army','Army',({score})=>ARMY.reduce((sum,kind)=>sum+(score.counts[kind]||0),0)],
  ['out','People who got out',({score})=>score.evacuated],
  ['best','Best haul',({haul})=>haul?.most]
]
// Each {id,label,value}. The districts also tell how many there are.
export const rowsOf=arena=>ROWS.map(([id,label,read])=>({id,label,value:read(arena)||0,
  ...id==='districts'&&{of:arena.districts?.list.length||18}}))

const line=({id,label,value,of})=>`<div data-row="${id}"><dt>${label}</dt><dd>${fmt.format(value)}${of?` <small>of ${of}</small>`:''}</dd></div>`
const list=(rows,name)=>`<dl class="tab-numbers ${name}">${rows.map(line).join('')}</dl>`

export const statsTab={id:'statistics',title:'Statistics',
  render(root,{arena}){root.innerHTML=`<div class="run-page"><h3>This run</h3>${list(rowsOf(arena),'run')}</div>`}
}
// The best of all runs, at the end of the career page.
export const recordsTab={id:'records',title:'Records',
  render(root,{career}){
    const best=career?.records??{}
    root.innerHTML=`<p class="tab-note">The best of all your runs.</p>${list(ROWS.map(([id,label])=>({id,label,value:best[id]||0})),'records')}`
  }
}
