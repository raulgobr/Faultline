
// Messages to the player: a job begins, is done or has failed, something was
// bought, a banner appears. Short and dry, so that they read as the player's own
// equipment and not as part of the city. The band has a piece of its own for the
// end of a job. While it plays (`s.band`), only a thud marks the moment.

const message={family:'message',at:'ui',sources:5,most:2,fade:.4,weight:3,loud:()=>.4}
// They share a family: the banner of a mission is silent beside its jingle.
// A tone with a soft third harmonic. `hold` seconds at its full level.
const tone=(s,hz,at,hold,level=.08)=>{
  s.sweep('sine',hz,hz,level,hold+.26,at,.005,.68,hold)
  s.sweep('triangle',hz*2,hz*2,level*.22,hold*.6+.1,at,.004,.68,hold*.3)
}
const low=(s,at,level=.16)=>s.sweep('sine',98,49,level,.42,at,.006)
export const signals={
  missionStart:{...message,gate:.5,sources:7,play(s){
    low(s,0,.18)
    s.sweep('air',420,2600,.1,.34,0,.16)
    tone(s,392,.12,.1)
    tone(s,587.3,.3,.2)
  }},
  missionWon:{...message,gate:.5,sources:9,play(s){
    low(s,0,.15)
    if(s.band)return
    tone(s,523.3,0,.07)
    tone(s,659.3,.13,.07)
    tone(s,784,.26,.07)
    tone(s,1046.5,.39,.34,.095)
  }},
  missionLost:{...message,gate:.5,sources:7,play(s){
    if(s.band)return low(s,0,.18)
    tone(s,392,0,.13)
    tone(s,311.1,.22,.13)
    tone(s,233.1,.44,.42,.1)
    low(s,.44,.18)
  }},
  // A lock turns and something slides into its place.
  upgrade:{...message,gate:.12,sources:7,play(s){
    s.take('hatch',{level:.2,rate:1.8})
    s.take('pump',{level:.18,rate:1.25,at:.05})
    tone(s,880,.2,.05,.065)
    tone(s,1318.5,.29,.16,.075)
  }},
  // `obj.tone` says what kind of news it is.
  notice:{...message,gate:.6,sources:4,weight:1.6,loud:()=>.25,play(s){
    const kind=s.obj?.tone
    if(kind==='bad'||kind==='warn'){
      tone(s,kind==='bad'?330:494,0,.06,.09)
      tone(s,kind==='bad'?277.2:494,.15,.1,.09)
    }else{
      s.sweep('air',900,2600,.08,.12,0,.05)
      tone(s,kind==='good'?784:659.3,.02,.07,.075)
    }
  }}
}
