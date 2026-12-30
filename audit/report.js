'use strict'
const get=id=>document.getElementById(id)
const selectAll=s=>[...document.querySelectorAll(s)]
const {findings,slides,frames,images}=JSON.parse(get('reportData').textContent)
const create=(name,cls='',text='')=>{
  const n=document.createElement(name)
  if(cls)n.className=cls
  if(text)n.textContent=text
  return n
}
const pressed=(button,active)=>button.setAttribute('aria-pressed',String(!!active))
const number=n=>String(n).padStart(2,'0')
const slug=label=>label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const isVersion=text=>/^\d+\.\d+(?:\.\d+)?$/.test(text)
const tag=(text,side)=>isVersion(text)?side+' · '+text:text

// Older comparisons only specified their reference version. Later pairs
// may show different moments or subjects in a single build, so each side
// can carry its own caption instead of implying a version change.
const scenes=slides.map(([label,left,right,title,copy,check,baseline,first,second],i)=>{
  const a=(second&&first)||baseline||(i===0?'0.3':'0.4')
  const b=second||first||(i===0?'0.7.3':'0.5')
  const version=String(b).match(/\b0\.[3-7](?:\.\d+)?\b/)?.[0]||
    (isVersion(baseline)?baseline:'0.7.3')
  const archive=!version.startsWith('0.7')
  const leftLabel=tag(a,'Before'),rightLabel=tag(b,'After')
  const context=archive?'Archive':'Build '+version
  return {label,left,right,title,copy,check,leftLabel,rightLabel,context,id:'view-'+slug(label)}
})
let current=0,currentFrame=frames.includes(345)?345:frames[0]
const thumbs=[]
const ticker=get('timing')
const viewer=get('compare')
const range=get('cut')
function compare(value){
  const cut=Math.min(100,Math.max(0,+value))
  range.value=cut
  viewer.style.setProperty('--cut',cut+'%')
  const {leftLabel,rightLabel}=scenes[current]
  range.setAttribute('aria-valuetext',cut+'% '+leftLabel+' and '+(100-cut)+'% '+rightLabel)
  get('leftTag').hidden=cut<24
  get('rightTag').hidden=cut>76
  viewer.querySelector('.divider').hidden=cut===0||cut===100
  pressed(get('earlier'),cut===100)
  pressed(get('later'),cut===0)
  pressed(get('both'),cut>0&&cut<100)
}
get('earlier').onclick=()=>compare(100)
get('later').onclick=()=>compare(0)
get('both').onclick=()=>compare(50)
range.oninput=()=>compare(range.value)

// A mixed archive contains both wide and 16:9 captures. The viewer adopts
// the dimensions of each pair, never stretching the old frame to fit.
get('after').onload=function(){
  if(this.naturalWidth&&this.naturalHeight)viewer.style.aspectRatio=this.naturalWidth+'/'+this.naturalHeight
}
function pictures(a,b,time=''){
  const scene=scenes[current]
  for(const [id,key,label] of [['before',a,scene.leftLabel],['after',b,scene.rightLabel]]){
    const img=get(id)
    img.alt=scene.title+' · '+label+time
    if(img.dataset.key!==key){
      img.dataset.key=key
      img.src=images[key]
    }
  }
}

const momentNotes={
  219:'The first tower has just struck its neighbor in the earlier replay. Watch the line where the top floors meet.',
  254:'Follow the first pieces down the gap between the towers. The larger sections provide a reference for the scale of the dust.',
  310:'A second roof gave way at 5.12 seconds in 0.3. The solver is already pushing part of it upward.',
  330:'The earlier roof is rising above the surrounding floors. Follow the same roofline on the right.',
  370:'In the earlier replay, the highest section has passed 121 m above the ground. That height includes the floors beneath its release point.',
  420:'The earlier roof has risen out of the main impact area. Check the gap between the buildings for fragments and dust in the revised view.'
}
function timeFrame(frame){
  currentFrame=frame
  const scene=scenes[0]
  const at=key=>key.replace(/\d+$/,String(frame))
  const seconds=(frame/60).toFixed(2)
  pictures(at(scene.left),at(scene.right),' at '+seconds+' seconds')
  for(const button of ticker.querySelectorAll('button'))pressed(button,+button.dataset.tick===frame)
  get('plateIndex').textContent='01 / '+scenes.length+'   ·   Replay at '+seconds+' s'
  get('plateText').textContent=momentNotes[frame]||scene.copy
}

function plate(index){
  current=index
  const scene=scenes[index]
  get('scene').selectedIndex=index
  get('plateIndex').textContent=number(index+1)+' / '+scenes.length+'   ·   '+scene.context
  get('plateTitle').textContent=scene.title
  get('plateText').textContent=scene.copy
  get('plateCheck').textContent=scene.check
  get('leftTag').textContent=scene.leftLabel
  get('rightTag').textContent=scene.rightLabel
  get('earlier').setAttribute('aria-label','Show '+scene.leftLabel)
  get('later').setAttribute('aria-label','Show '+scene.rightLabel)
  ticker.replaceChildren()
  if(!index){
    ticker.setAttribute('aria-label','Replay time in seconds')
    ticker.append(create('span','fine','Time / s'))
    for(const n of frames){
      const seconds=(n/60).toFixed(2)
      const button=create('button','',seconds)
      button.dataset.tick=n
      button.setAttribute('aria-label','View at '+seconds+' seconds')
      button.onclick=()=>timeFrame(n)
      ticker.append(button)
    }
    timeFrame(currentFrame)
  }else{
    ticker.setAttribute('aria-label','Comparison labels')
    ticker.append(create('span','fine',scene.leftLabel+'   /   '+scene.rightLabel))
    pictures(scene.left,scene.right)
  }
  compare(range.value)
  thumbs.forEach((b,i)=>{
    pressed(b,i===index)
    b.tabIndex=i===index?0:-1
  })
  // Scroll only the thumbnail rail. Moving it with scrollIntoView would
  // also move the full-size comparison away from the top of the window.
  const rail=get('gallery'),tile=thumbs[index]
  const left=tile.offsetLeft,right=left+tile.offsetWidth
  if(left<rail.scrollLeft)rail.scrollLeft=left
  else if(right>rail.scrollLeft+rail.clientWidth)rail.scrollLeft=right-rail.clientWidth
}
function choose(index){
  plate((index+scenes.length)%scenes.length)
  if(viewer.getBoundingClientRect().top<0)get('evidence').scrollIntoView()
}
function preview(scene){
  const img=create('img')
  img.loading='lazy'
  img.decoding='async'
  img.alt=''
  img.src=images[scene.right]
  return img
}
scenes.forEach((scene,i)=>{
  const button=create('button')
  button.title=scene.title
  button.append(preview(scene),create('span','',scene.label))
  button.onclick=()=>choose(i)
  get('gallery').append(button)
  thumbs.push(button)
  get('scene').add(new Option(number(i+1)+'   '+scene.label,i))
})
get('prev').onclick=()=>choose(current-1)
get('next').onclick=()=>choose(current+1)
get('scene').onchange=e=>choose(e.target.selectedIndex)
get('gallery').onkeydown=e=>{
  const dest={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:scenes.length-1}
  if(!Object.hasOwn(dest,e.key))return
  e.preventDefault()
  choose(dest[e.key])
  thumbs[current].focus({preventScroll:true})
}
for(const link of selectAll('[data-scene]')){
  const scene=scenes.find(s=>s.label.toLowerCase().includes(link.dataset.scene))
  if(scene){
    link.href='#'+scene.id
    link.prepend(preview(scene))
    const arrow=create('span','','↗')
    arrow.setAttribute('aria-hidden','true')
    link.append(arrow)
  }else link.removeAttribute('href')
}
plate(0)
get('original').onclick=()=>{
  if(!get('sourceImg').hasAttribute('src'))get('sourceImg').src=images.original
  get('sourceShot').showModal()
}
get('sourceShot').onclick=e=>{
  if(e.target===get('sourceShot'))get('sourceShot').close()
}
get('dismiss').onclick=()=>get('sourceShot').close()

const film=get('film'),clip=get('clip')
get('silentPlay').onclick=()=>{
  if(!clip.hasAttribute('src')){
    clip.src='data:video/mp4;base64,'+get('clipBytes').textContent.trim()
    get('clipBytes').remove()
  }
  film.showModal()
  if(clip.ended)clip.currentTime=0
  clip.play().catch(()=>{
    if(film.open)get('clipHint').textContent='Use the play control or open Faultline-preview.mp4 in your video player.'
  })
}
film.onclose=()=>clip.pause()
film.onclick=e=>{if(e.target===film)film.close()}
get('stopFilm').onclick=()=>film.close()

// Completion belongs to the whole register. The evidence filter describes
// whether a specific automated test names the ID of an individual row.
const evidence=v=>v.verification?'named':'manual'
const captions={named:'Named test',manual:'Manual check only'}
const named=findings.filter(v=>v.verification).length
get('coverage').textContent=named+' findings have an automated test that cites their ID. The other '+(findings.length-named)+' have a manual check and a source file. The full test suite below also covers behavior outside the original audit.'
const rows=new Map(),indexText=new Map()
let mode='changes',selection=[],expanded=false,beforePrint
function byMode(item){
  if(mode==='changes')return item.version==='0.6'
  if(mode==='critical')return item.priority==='Critical'
  return mode==='all'||mode===item.type
}
function makeFinding(item){
  const row=create('details')
  row.id=item.id
  const head=create('summary'),kind=evidence(item)
  head.append(create('span','rank',item.id),create('strong','',item.area),
    create('span','topic',item.topic),create('span','stamp '+kind,captions[kind]))
  const body=create('div','findBody')
  const cols=create('div','columns')
  for(const [label,copy] of [['Earlier issue',item.issue],['What changed',item.action],['How to check',item.check]]){
    const piece=create('div')
    piece.append(create('h4','',label),create('p','',copy))
    cols.append(piece)
  }
  const refs=create('div','ref')
  refs.append(create('span','state',item.version?'Implemented in '+item.version:'Implemented'),create('span','priority',item.priority))
  for(const [label,path] of [['Source',item.source],['Test',item.verification]]){
    if(!path)continue
    const ref=create('span')
    ref.append(label+' ',create('code','',path))
    refs.append(ref)
  }
  body.append(cols,refs)
  row.append(head,body)
  return row
}
for(const v of findings){
  const row=makeFinding(v)
  rows.set(v.id,row)
  indexText.set(v.id,(Object.values(v).join(' ')+' '+captions[evidence(v)]+' implemented').toLowerCase())
  get('results').append(row)
}
function buttonLabel(){
  expanded=selection.length>0&&selection.every(v=>rows.get(v.id).open)
  get('openAll').textContent=expanded?'Collapse all':'Expand all'
}
function draw(){
  const q=get('q').value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const proof=get('evidenceType').value,topic=get('topic').value
  const subset=findings.filter(byMode)
  selection=subset.filter(v=>{
    if((proof&&evidence(v)!==proof)||(topic&&v.topic!==topic))return false
    return q.every(word=>indexText.get(v.id).includes(word))
  })
  const ids=new Set(selection.map(v=>v.id))
  for(const [id,row] of rows)row.hidden=!ids.has(id)
  get('matches').textContent=selection.length+' of '+subset.length+' findings'
  get('openAll').disabled=get('export').disabled=!ids.size
  document.querySelector('.empty').hidden=!!ids.size
  buttonLabel()
}
function filters(next,expandFirst=false){
  mode=next
  for(const b of selectAll('[data-filter]'))pressed(b,b.dataset.filter===mode)
  const group=findings.filter(byMode)
  const topics=[...new Set(group.map(v=>v.topic))].sort()
  get('topic').replaceChildren(new Option('All topics',''),...topics.map(t=>new Option(t,t)))
  get('q').value=''
  get('evidenceType').value=''
  for(const o of get('evidenceType').options)o.disabled=!!o.value&&!group.some(v=>evidence(v)===o.value)
  for(const row of rows.values())row.open=false
  if(expandFirst&&group.length)rows.get(group[0].id).open=true
  draw()
}
get('results').addEventListener('toggle',buttonLabel,true)
get('openAll').onclick=()=>{
  const shouldOpen=!expanded
  selection.forEach(x=>{rows.get(x.id).open=shouldOpen})
  buttonLabel()
}
get('q').oninput=draw
get('topic').onchange=get('evidenceType').onchange=draw
get('clear').onclick=()=>filters(mode)
get('seeAll').onclick=()=>filters('all')
get('back').onclick=()=>{
  get('catalog').scrollIntoView()
  document.querySelector('[data-filter][aria-pressed=true]').focus({preventScroll:true})
}
for(const b of selectAll('[data-filter]'))b.onclick=()=>filters(b.dataset.filter,true)
for(const link of selectAll('[data-mode]'))link.onclick=e=>{
  e.preventDefault()
  filters(link.dataset.mode,true)
  get('catalog').scrollIntoView()
  document.querySelector('[data-filter][aria-pressed=true]').focus({preventScroll:true})
}
function focusFinding(id){
  const row=rows.get(id)
  const item=findings.find(v=>v.id===id)
  filters(item.version==='0.6'?'changes':item.priority==='Critical'?'critical':item.type)
  row.open=true
  buttonLabel()
  row.scrollIntoView()
  row.querySelector('summary').focus({preventScroll:true})
}
for(const [id,title,copy] of [
  ['R053','Street acoustics','Compare the echo between office towers with the same shot by the water.'],
  ['G001','Breaking pursuit','Break the line of sight and watch officers search your last known location.'],
  ['G030','Safe arrivals','Follow an evacuation and check the number of people who reached safety.']
]){
  const link=create('a')
  link.href='#'+id
  link.append(create('span','fine',id+'   ↘'),create('strong','',title),create('p','',copy))
  get('shortlist').append(link)
}
function navigate(){
  const id=location.hash.slice(1)
  if(rows.has(id))return focusFinding(id)
  if(!id.startsWith('view-'))return
  let key
  try{key='view-'+slug(decodeURIComponent(id.slice(5)))}catch{return}
  const index=scenes.findIndex(s=>s.id===key)
  if(index<0)return
  plate(index)
  compare(50)
  get('evidence').scrollIntoView()
  range.focus({preventScroll:true})
}
filters('changes',true)
navigate()
for(const link of selectAll('a[href^="#"]'))link.addEventListener('click',e=>{
  if(link.hash!==location.hash||(!rows.has(link.hash.slice(1))&&!link.hash.startsWith('#view-')))return
  e.preventDefault()
  navigate()
})
window.addEventListener('hashchange',navigate)
get('export').onclick=()=>{
  const cols=['id','type','priority','topic','area','status','version','issue','action','check','source','verification','evidence']
  const quote=s=>'"'+String(s??'').replaceAll('"','""')+'"'
  const lines=[cols.join(','),...selection.map(v=>cols.map(c=>quote(c==='evidence'?captions[evidence(v)]:v[c])).join(','))]
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=create('a')
  a.href=url
  a.download='Faultline-'+mode+'-'+selection.length+'.csv'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
window.addEventListener('beforeprint',()=>{
  if(beforePrint)return
  beforePrint=[...rows.values()].map(row=>[row,row.hidden,row.open])
  for(const [row] of beforePrint){row.hidden=false;row.open=true}
})
window.addEventListener('afterprint',()=>{
  for(const [row,hidden,open] of beforePrint||[]){row.hidden=hidden;row.open=open}
  beforePrint=null
  buttonLabel()
})
get('print').onclick=()=>window.print()
