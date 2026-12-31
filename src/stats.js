import {DESTRUCTION,FATALITIES} from './game/score.js'

const storage='faultline.totals.v1'
const $=id=>document.getElementById(id)
const fmt=new Intl.NumberFormat('en-US')
const labels={...DESTRUCTION,...FATALITIES,evacuated:'Evacuated',rescued:'Rescued'}
const keys=Object.keys(labels)
// Found on the shores and late in a run. Until then they would only fill the board.
const rare=new Set(['structure','crane','tankfarm','train','aircraft','boss'])
const empty=()=>Object.fromEntries(keys.map(k=>[k,0]))
function totals(){
  const data=empty()
  try{
    const saved=JSON.parse(localStorage.getItem(storage))
    for(const k of keys)if(Number.isSafeInteger(saved?.[k])&&saved[k]>=0)data[k]=saved[k]
  }catch{return null}
  return data
}

export class Scoreboard {
  constructor(){
    this.saved=totals()??empty()
    this.pending=null
    this.live=$('tally')
    this.button=$('tally-btn')
    this.closed=false
    this.board=$('tally-board')
    this.conditions=$('tally-people').querySelectorAll('b')
    this.view=$('tally-view')
    this.view.onclick=()=>{
      this.closed=!this.closed
      this.show(this.screen)
    }
    $('tally-close').onclick=()=>{
      if(this.screen==='playing')return this.toggle()
      this.closed=true
      this.show(this.screen)
    }
    this.board.innerHTML=keys.map(k=>`<div data-stat="${k}"><span>${labels[k]}</span><b>0</b><span>0</span></div>`).join('')
    window.addEventListener('storage',e=>{
      if(e.key!==storage||this.pending)return
      this.saved=totals()??this.saved
      this.refresh()
    })
  }
  bind(score){
    this.score=score
    this.expanded=false
    this.button.setAttribute('aria-pressed','false')
    this.recent=''
    this.saved=totals()??this.saved
    score.onEvacuated=()=>score.onDestroyed('evacuated',1)
    score.onRescued=n=>score.onDestroyed('rescued',n)
    score.onCasualty=score.onDestroyed=(key,count)=>{
      if(key!=='floors'&&key in DESTRUCTION)this.recent=labels[key]+'  ×'+score.counts[key]
      // A chain reaction can take out a whole line of cars on the same
      // frame. Put all of those changes in a single storage write.
      if(!this.pending){
        this.pending=empty()
        queueMicrotask(()=>this.flush())
      }
      this.pending[key]+=count
    }
    this.refresh()
  }
  flush(){
    if(!this.pending)return
    const updated=totals()??this.saved
    for(const key of keys)updated[key]=Math.max(updated[key],this.saved[key])+this.pending[key]
    this.saved=updated
    this.pending=null
    try{localStorage.setItem(storage,JSON.stringify(updated))}catch{}
    this.refresh()
  }
  refresh(){
    if(!this.score)return
    this.refreshPeople()
    for(const [i,key] of keys.entries()){
      const row=this.board.children[i]
      const count=this.score.counts[key]??this.score.fatalities[key]??this.score[key]??0
      row.children[1].textContent=fmt.format(count)
      row.children[2].textContent=fmt.format(this.saved[key])
      row.classList.toggle('scored',count>0)
      row.hidden=rare.has(key)&&!count&&!this.saved[key]
    }
    $('tally-last').textContent=this.recent||'Stats'
    const best=$('best-collapse')
    best.hidden=!(this.score.bestChain>=2)
    if(!best.hidden)best.textContent='Largest chain   /   '+this.score.bestChain+' buildings'
  }
  // Current conditions can resolve without a scoring event. Keep them out
  // of lifetime totals and avoid DOM writes on unchanged frames.
  refreshPeople(){
    if(this.live.hidden||!this.score)return
    const {injured,trapped,displaced}=this.score
    if(injured===this.injured&&trapped===this.trapped&&displaced===this.displaced)return
    this.conditions[0].textContent=fmt.format(this.injured=injured)
    this.conditions[1].textContent=fmt.format(this.trapped=trapped)
    this.conditions[2].textContent=fmt.format(this.displaced=displaced)
  }
  toggle(){
    this.expanded=!this.expanded
    this.button.setAttribute('aria-pressed',String(this.expanded))
    this.show(this.screen)
  }
  show(screen){
    if(screen!==this.screen)this.closed=matchMedia('(max-width:780px),(max-height:585px)').matches
    this.screen=screen
    const review=screen==='pause'||screen==='end'
    this.view.hidden=!review
    this.live.hidden=!(review?!this.closed:screen==='playing'&&this.expanded)
    this.live.classList.toggle('review',review)
    this.view.setAttribute('aria-pressed',String(review&&!this.closed))
    if(review||!this.live.hidden)this.refresh()
  }
}
