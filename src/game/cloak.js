// Vanishing in front of the hunters costs a charge. Whoever has them on his heels can hide
// with V for a few seconds, or spend all of it on a jump, on the map or with R to the plaza.
// Out of their sight all of that is free, so it pays to get behind a building first. Without
// stars, and in time attack, there is no charge at all.
export const HOLDS=8      // seconds that a full charge hides somebody
export const FILLS=40     // seconds from empty to full
const LEAST=1             // seconds that have to be left for V
// After every return the hunters need 2.6 seconds until they look again, see phase() in
// response.js. Nobody is unseen only because they have not had the time yet: for so long
// they are asked whether anybody could see him.
const DOUBT=3
const SLOWER=FILLS/HOLDS  // it refills this much slower than it is used up
const TINY=1e-6           // the sum of many small steps never ends exactly at a whole number

export class Cloak{
  constructor(arena,player){
    this.name='cloak'
    this.arena=arena
    this.player=player
    this.left=HOLDS
    this.paid=false         // they saw him vanish, so this time it costs
    this.whole=false        // the charge was full when the map opened, and is enough for a jump
    this.away=false         // he has vanished, and step() has not noticed yet that he is back
    this.doubt=-Infinity    // the end of that time after his return
    this.empty=null         // to be called when nothing is left
  }
  // Stars that the sandbox holds count like any others.
  get hunted(){return this.arena.score.mode!=='rush'&&!!this.arena.response?.level}
  // Whether vanishing costs something now. Nobody watches an invisible player, so for him it
  // matters how he has vanished.
  get seen(){
    const {arena,player}=this,{response}=arena
    if(!this.hunted)return false
    if(player.vanished)return this.paid
    return response.watched||(this.away||arena.time<this.doubt)&&response.sighted()
  }
  get counting(){return this.paid&&this.player.vanished&&this.hunted}
  // Seconds until V works, and until a jump on the map does.
  get readyIn(){return this.player.vanished||!this.seen?0:Math.max(0,LEAST-this.left)*SLOWER}
  get jumpIn(){
    if(!this.seen||this.whole&&this.counting)return 0
    return this.counting?this.left+FILLS:(HOLDS-this.left)*SLOWER
  }

  // The answer to a key that has to wait for so many seconds, nothing when it has not.
  refusal(label,seconds){
    if(!seconds)return ''
    return `${this.player.vanished?'They saw you vanish':'They see you'}: ${label} is ready in ${Math.ceil(seconds)} s`
  }

  // Right before the player becomes invisible. `empty` has to make him visible again.
  hide(empty){
    this.paid=this.seen
    this.whole=false
    this.away=true
    this.empty=empty
  }
  // The map opens. Only now a full charge can be set aside for the jump, or V and then the
  // map would be a jump for less.
  open(){this.whole=this.left>=HOLDS}
  spend(){
    this.left=0
    this.paid=this.whole=false
  }
  back(){
    this.paid=this.whole=this.away=false
    this.doubt=this.arena.time+DOUBT
  }

  step(dt){
    if(this.paid&&!this.hunted)this.paid=false
    if(this.away&&!this.player.vanished)this.back()
    if(!this.counting){
      this.left=this.left+dt/SLOWER>HOLDS-TINY?HOLDS:this.left+dt/SLOWER
      return
    }
    this.left-=dt
    if(this.left>TINY)return
    this.left=0
    this.back()
    this.empty()
  }
}

export function createCloak(arena,player){
  return new Cloak(arena,player)
}
