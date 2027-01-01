// Runs inside the page before the game's own scripts and only watches: frames, errors and
// what the page shows. What goes on in the city tells tour-probe.js.
(()=>{
  // Since 0.16.0 time and weather change by themselves. Pictures and frame times of two
  // versions only compare in the same light, so every page begins on a clear day and stays
  // there until the test chooses something else. Without `since` the day would count as the
  // old default that nobody has chosen, and give way. Older versions ignore that word.
  try{
    const key='faultline.prefs.v1'
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),look:'day',since:16}))
  }catch{} // An empty page has no storage.

  const probe=window.__e2e={frames:[],long:[],gl:null,lost:0,longTasks:false,menuAt:0,clickAt:0,playAt:0}
  const screen=()=>document.body?.dataset.screen

  // One row per displayed frame: when it began, how long it stayed on screen
  // and how long the game's callbacks kept the main thread busy.
  const raf=window.requestAnimationFrame.bind(window)
  let last=0,work=0
  window.requestAnimationFrame=callback=>raf(time=>{
    const from=performance.now()
    try{callback(time)}finally{work+=performance.now()-from}
  })
  const tick=time=>{
    if(last)probe.frames.push([last,time-last,work])
    if(!probe.menuAt&&document.querySelector('#main-list button'))probe.menuAt=time
    if(!probe.playAt&&work&&screen()==='playing')probe.playAt=time
    last=time
    work=0
    raf(tick)
  }
  raf(tick)
  probe.longTasks=!!window.PerformanceObserver?.supportedEntryTypes?.includes('longtask')
  if(probe.longTasks)new PerformanceObserver(list=>{
    for(const task of list.getEntries())probe.long.push([task.startTime,task.duration])
  }).observe({type:'longtask',buffered:true})

  const getContext=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(type,...rest){
    const context=getContext.call(this,type,...rest)
    if(this.id==='game'&&type==='webgl2')probe.gl=context
    return context
  }
  window.addEventListener('webglcontextlost',()=>{probe.lost++},true)
  window.addEventListener('click',event=>{
    if(event.target.closest?.('button'))probe.clickAt=performance.now()
  },true)
  const node=id=>document.getElementById(id)
  const visible=element=>{
    if(!element||element.closest('[hidden]'))return false
    const style=getComputedStyle(element),box=element.getBoundingClientRect()
    return style.visibility!=='hidden'&&style.opacity!=='0'&&box.width>0&&box.height>0
  }
  const text=id=>visible(node(id))?node(id).textContent.trim():''
  const label=e=>((e.getAttribute('aria-label')??'')+' '+e.textContent).replace(/\s+/g,' ').trim()
  probe.hud=()=>{
    const tabs=[...document.querySelectorAll('[role="tab"]')].filter(visible),open=tabs.find(e=>e.getAttribute('aria-selected')==='true')
    return {screen:screen(),version:node('footer')?.querySelector('.version')?.textContent.trim()??'',
      map:visible(node('city-map')),jump:!node('jump')?.disabled,panel:!!node('panel')?.open,issue:text('issue'),
      tabs:tabs.map(label),tab:open?label(open):'',locked:!!document.pointerLockElement}
  }
  // A button or a tab by the words on it, wherever it stands. `at` is its middle.
  probe.find=(selector,words)=>{
    const fits=new RegExp(words,'i'),e=[...document.querySelectorAll(selector)].find(e=>visible(e)&&fits.test(label(e)))
    if(!e)return null
    e.scrollIntoView?.({block:'nearest'})
    const {x,y,width,height}=e.getBoundingClientRect()
    return {text:label(e),ready:!e.disabled,at:[x+width/2,y+height/2]}
  }
  probe.words=selector=>[...document.querySelectorAll(selector)].filter(visible).map(label)
  const display=()=>[...node('hud').querySelectorAll('*')].filter(visible)
  probe.says=words=>display().some(e=>e.textContent.includes(words))
  // What the player has before his eyes during play: the parts of the display that are shown
  // and hold something. The canvas for the rings around targets covers everything and is none.
  const holds=e=>/^(canvas|svg|img|button)$/i.test(e.tagName)||!e.children.length&&!!e.textContent.trim()
  probe.things=()=>[...node('hud').children].filter(e=>e.id!=='targets'&&visible(e)&&
    [e,...e.querySelectorAll('*')].some(part=>visible(part)&&holds(part))).map(e=>e.id||e.className)
  // Text that has to be readable on top of the picture, with its place on screen. One with
  // a question mark is looked at only in versions that have it.
  const present=selector=>!selector.endsWith('?')||!!document.querySelector(selector.slice(0,-1))
  probe.overlays=names=>names.filter(present).map(name=>name.replace('?','')).map(selector=>{
    const element=document.querySelector(selector),shown=visible(element)
    const {x,y,width,height}=element?.getBoundingClientRect()??{}
    return {selector,shown,text:element?.textContent.trim().slice(0,60)??'',box:[x,y,width,height]}
  })
  const names={1280:'INVALID_ENUM',1281:'INVALID_VALUE',1282:'INVALID_OPERATION',1285:'OUT_OF_MEMORY',
    1286:'INVALID_FRAMEBUFFER_OPERATION',37442:'CONTEXT_LOST_WEBGL'}
  // A flag stays set until it is read, so one read per step misses nothing and
  // keeps the slow round trip to the driver out of the measured frames.
  probe.glErrors=()=>{
    const found=[]
    for(let i=0;i<8;i++){
      const code=probe.gl?.getError()
      if(!code)break
      found.push(names[code]||'GL error '+code)
    }
    return found
  }
  probe.canvas=()=>{
    const gl=probe.gl,live=!!gl&&!gl.isContextLost()&&gl.canvas.isConnected
    const debug=live&&gl.getParameter(gl.RENDERER)==='WebKit WebGL'?gl.getExtension('WEBGL_debug_renderer_info'):null
    return {live,width:node('game')?.width,height:node('game')?.height,
      renderer:live?gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER):''}
  }
})()
