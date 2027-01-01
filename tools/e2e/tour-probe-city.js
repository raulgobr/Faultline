// What the chapters of version 0.11 ask inside the page. Runs after tour-probe.js
// and adds to the same object. Everything returns plain numbers and words: an
// object of the physics world never leaves the page.
(()=>{
  const tour=window.__tour,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  const shown=node=>!!node&&!node.hidden&&node.getClientRects().length>0
  const words=node=>node?.textContent.replace(/\s+/g,' ').trim()??''

  const read=id=>{
    const node=document.getElementById(id)
    return shown(node)?words(node):''
  }
  // What is told at this moment, as the key to press, what happened and what follows from
  // it. Since 0.16.0 one line has all of that. Before it were six places, often two at once.
  const PLACES={news:'',banner:'news',toast:'answer',tip:'hint',hints:'hint','collapse-note':'chain',place:'place'}
  const told=([id,kind])=>{
    const node=document.getElementById(id),parts=[...node.children].filter(shown).map(words).filter(Boolean)
    return {kind:kind||node.dataset.kind,text:parts.length?parts.join(': '):words(node)}
  }
  tour.news=()=>Object.entries(PLACES).filter(([id])=>shown(document.getElementById(id))).map(told)
  // What the screen says besides the numbers: news, cards, page. `haul` is what stands
  // under the stars, `answer` the line below it, `paused` those on the pause page.
  tour.screen=()=>({
    cards:[...document.querySelectorAll('#cards .card')].filter(shown).map(({children:[title,clock,text]})=>
      ({title:words(title),clock:shown(clock)?words(clock):'',text:words(text)})),
    news:tour.news(),ride:read('ride-prompt'),last:read('last-run'),
    haul:read('haul')?{worth:read('haul-worth'),factor:read('haul-factor')}:null,
    answer:read('dispatch'),
    paused:{safe:read('run-safe'),open:read('run-haul')},
    page:document.getElementById('console')?.open?words(document.querySelector('#console-tabs [aria-selected="true"] span')):''
  })
  // The buttons and switches of the open page, by the name that the page gives them.
  tour.offers=()=>[...document.querySelectorAll('#console-body [data-id]')].map(node=>
    ({id:node.dataset.id,ready:!node.disabled,on:node.checked??node.getAttribute('aria-pressed')==='true',text:words(node)}))

  // Where everybody within reach is now, to see a little later who has moved.
  let marks=new Map()
  tour.mark=reach=>{
    const {arena,player:{eye}}=tour.run(),near=list=>list.filter(o=>flat(o.p,eye)<reach)
    marks=new Map([...near(arena.cars),...near(arena.crowd.people.filter(a=>!a.dead))].map(o=>[o,[o.p.x,o.p.z]]))
    return marks.size
  }
  tour.moved=(least=.5)=>{
    let cars=0,driving=0,people=0,walking=0
    for(const [o,[x,z]] of marks){
      const moved=Math.hypot(o.p.x-x,o.p.z-z)>least
      if(o.vehicle){
        cars++
        // Exclude sliding wrecks and cars carried away by the water.
        if(moved&&o.body&&o.speed>0&&!o.active&&!o.abandoned&&!o.wrecked)driving++
      }else{
        people++
        if(moved&&!o.dead)walking++
      }
    }
    return {cars,driving,people,walking}
  }

  // Steel and brickwork: cranes, chimneys, tanks, wheels. `share` is what still stands.
  const share=s=>s.down?0:s.members.reduce((sum,m)=>sum+(m.standing?m.mass:0),0)/s.mass
  tour.structures=(area,name)=>{
    const fits=name?new RegExp(name,'i'):null
    return tour.run().arena.structures.list.filter(s=>(!area||s.area===area)&&(!fits||fits.test(s.name+' '+s.category)))
      .map(s=>({name:s.name,area:s.area??null,p:[s.p.x,s.p.y,s.p.z],high:s.height,wide:s.radius,down:!!s.down,share:share(s)}))
  }
  // Houses within reach, the nearest first.
  tour.houses=(x,z,reach)=>tour.run().arena.city.towers.filter(b=>b.rows.length&&Math.hypot(b.x-x,b.z-z)<reach)
    .map(b=>({index:b.index,name:b.name??'',x:b.x,z:b.z,w:b.w,d:b.d,base:b.base,top:b.top,floors:b.rows.length,area:b.area??null,d2:Math.hypot(b.x-x,b.z-z)}))
    .sort((a,b)=>a.d2-b.d2)
  tour.floors=index=>tour.run().arena.city.towers.find(b=>b.index===index)?.rows.length??0
  // Storeys, houses, wrecks and victims of the whole city, whoever is to blame.
  tour.tally=()=>{
    const {arena}=tour.run(),{people}=arena.crowd,{towers}=arena.city
    return {storeys:towers.reduce((sum,b)=>sum+b.rows.length,0),houses:towers.filter(b=>b.rows.length).length,
      wrecks:arena.cars.filter(c=>c.wrecked||c.damage>.3).length,cars:arena.cars.length,people:people.length,
      dead:people.filter(a=>a.dead).length,hurt:people.filter(a=>!a.dead&&a.injury).length,
      afraid:people.filter(a=>!a.dead&&a.panic>0).length,structures:arena.structures.list.filter(s=>s.down).length}
  }

  // A gamepad that is not there. The game asks for it in every picture.
  let pad=null
  const {getGamepads}=navigator
  navigator.getGamepads=()=>pad?[pad]:getGamepads?.call(navigator)??[]
  tour.plug=()=>{
    pad={id:'Tour pad (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],
      buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))}
    window.dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:pad}))
  }
  tour.button=(n,value)=>{
    pad.buttons[n]={pressed:value>.3,touched:value>0,value}
    pad.timestamp=performance.now()
  }
  tour.axes=(...axes)=>{
    pad.axes=axes
    pad.timestamp=performance.now()
  }
  tour.unplug=()=>{
    const gone=pad
    pad=null
    window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:gone}))
  }
})()
