// What the hunt hears from others. The radar dome of Fort Calder and the control tower
// of the airport guide the aircraft of the army. Each is worth half. Without them
// helicopters and jets take off later and have to come closer to find a player who
// hides. Nobody builds them up again in the same run. And the television mast of
// Fernhill carries the reports of the people: for a minute after its fall the search for
// somebody who got away does not expand. Whoever reappears, fires or is seen is hunted
// as quickly as with it. Where there are no such places everything is as ever. What all of
// Fort Calder is worth is in lifelines.js.
export const DELAY=40            // seconds later without both
const NARROW=.5                  // share of the range in a search that goes with both
const LOOK=.5                    // seconds between two looks
const LAPSED=12                  // seconds without a call until the next is a new one
export const SILENCE=60          // seconds without the mast

const named=(list,name)=>list.find(s=>s.name===name)
// The new tower of the airport, or the old one where that is missing.
const POSTS=[
  // One of the three aerials of the fort. Only the end of all of them is in the news.
  {part:list=>named(list,'Radome')?.ids.get('ball')},
  {text:'Control tower down',part:(list,city)=>(list.find(s=>s.def===city?.flightTower)??named(list,'Control tower'))?.ids.get('cab')},
  {text:'Television mast down',mast:true,part:list=>named(list,'Television mast')?.ids.get('mast8')}
]
const GUIDES=POSTS.filter(a=>!a.mast).length

export class Command{
  constructor(arena){
    this.arena=arena
    this.posts=null
    this.lost=0                  // 0 to 1
    this.look=0
    this.silentUntil=0
    this.calls={}
  }
  step(){
    const {arena}=this,{structures,city,time}=arena
    if(time<this.look)return
    this.look=time+LOOK
    // The structures of a run are built after the response.
    if(!this.posts){
      if(!structures?.list)return
      this.posts=POSTS.map(a=>({...a,part:a.part(structures.list,city),down:false})).filter(a=>a.part)
    }
    for(const post of this.posts)if(!post.down&&!post.part.standing)this.lose(post)
  }
  lose(post){
    const {arena}=this
    post.down=true
    if(post.mast)this.silentUntil=arena.time+SILENCE
    else this.lost=Math.min(1,this.lost+1/GUIDES)
    if(post.text)arena.emit('notice',arena.response.player.eye.clone(),1,null,{text:post.text,
      sub:post.mast?'For 1 minute the search for you does not expand':'Aircraft arrive later and search half blind'})
  }
  get silent(){return this.arena.time<this.silentUntil}
  // Whether the aircraft that is wanted now is still on the ground. After that the
  // whole wave comes, and for one that was shot down the wait begins again.
  late(kind,t){
    if(!this.lost)return false
    const call=this.calls[kind]??={since:t,last:t}
    if(t-call.last>LAPSED)call.since=t
    call.last=t
    return t-call.since<DELAY*this.lost
  }
  // Share of its range from which an aircraft finds a player who hides.
  get keen(){return 1-NARROW*this.lost}
}
