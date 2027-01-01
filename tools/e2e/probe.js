// Runs inside the page before the game's own scripts. It only watches: the
// tester plays through real keyboard and mouse events and never calls the game.
(()=>{
  // Since 0.16.0 time and weather change by themselves. Pictures and frame times of two
  // versions only compare in the same light, so every page begins on a clear day and stays
  // there until the test chooses something else. Without `since` the day would count as the
  // old default that nobody has chosen, and give way. Older versions ignore that word.
  try{
    const key='faultline.prefs.v1'
    localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)),look:'day',since:16}))
  }catch{} // An empty page has no storage.

  const probe=window.__e2e={frames:[],long:[],moved:[0,0],movedAt:0,pose:null,gl:null,lost:0,
    longTasks:false,menuAt:0,clickAt:0,playAt:0}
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
    if(['radar','island'].includes(this.id)&&context&&!context.watched)watchMap(context)
    return context
  }
  // Both maps draw the player last, as translate(x,z) and rotate(-yaw). Reading
  // those two calls gives a position without a handle inside the game.
  function watchMap(context){
    const {translate,rotate}=context
    let at=null
    context.watched=true
    context.translate=function(x,y){at=[x,y];return translate.call(this,x,y)}
    context.rotate=function(angle){
      if(at)probe.pose={x:at[0],z:at[1],yaw:-angle,at:performance.now()}
      return rotate.call(this,angle)
    }
  }
  window.addEventListener('webglcontextlost',()=>{probe.lost++},true)
  window.addEventListener('click',event=>{
    if(event.target.closest?.('[data-command]'))probe.clickAt=performance.now()
  },true)
  document.addEventListener('mousemove',event=>{
    if(!document.pointerLockElement)return
    probe.moved[0]+=event.movementX
    probe.moved[1]+=event.movementY
    probe.movedAt=performance.now()
  },true)

  const node=id=>document.getElementById(id)
  const visible=element=>{
    if(!element||element.closest('[hidden]'))return false
    const style=getComputedStyle(element),box=element.getBoundingClientRect()
    return style.visibility!=='hidden'&&style.opacity!=='0'&&box.width>0&&box.height>0
  }
  const text=id=>visible(node(id))?node(id).textContent.trim():''
  const digits=value=>Number(String(value??'').replace(/[^\d]/g,'')||0)
  const charge=()=>Number(document.querySelector('#tools .recharge')?.style.transform.match(/scaleY\((.+)\)/)?.[1]??0)
  const stat=key=>digits(document.querySelector('[data-stat="'+key+'"] b')?.textContent)
  // All that the list behind B counts in this run. Whoever got away is in it too, but no loss.
  const losses=()=>[...document.querySelectorAll('[data-stat]')].filter(row=>!/evacuated|rescued/.test(row.dataset.stat))
    .reduce((sum,row)=>sum+digits(row.querySelector('b')?.textContent),0)
  // Up to 0.14.0 `damage` is the number for everything. Since then only a time attack has
  // it. The sandbox shows the haul instead, as long as there are stars.
  probe.hud=()=>({
    now:performance.now(),screen:screen(),version:node('footer')?.querySelector('.version')?.textContent.trim()??'',
    damage:digits(text('damage')),haul:digits(text('haul-worth')),factor:Number(text('haul-factor').slice(1))||1,
    losses:losses(),towers:stat('tower'),floors:stat('floors'),
    safe:text('run-safe'),open:text('run-haul'),last:text('last-run'),
    height:Number(node('altitude')?.textContent.match(/(-?\d+) m/)?.[1]??NaN),
    ground:/^Ground/.test(node('altitude')?.textContent??''),
    tool:text('tool-name'),reach:text('tool-reach'),motion:text('motion'),prompt:text('prompt'),
    mode:text('mode-label'),fps:text('fps'),meter:text('frame-meter'),armor:text('armor-value'),
    stars:document.querySelectorAll('#stars .on').length,
    marker:text('meteor-mark'),map:visible(node('city-map')),place:text('map-zone'),coords:text('map-coords'),
    jump:!node('jump')?.disabled,
    panel:!!node('panel')?.open,issue:text('issue'),
    locked:!!document.pointerLockElement,focus:document.hasFocus(),
    pose:probe.pose,moved:probe.moved.slice(),movedAt:probe.movedAt,charge:charge()
  })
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
