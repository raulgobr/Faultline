import {CELL} from './terrain.js'
import {FUELS,NONE,TOWN,WOOD} from './wildfire-land.js'

// How a fire runs, after the idea of Rothermel: a square in flames heats the
// ones around it. How fast they catch fire depends on what grows there and how
// dry it is, on the wind and above all on the slope, because flames lean
// against the ground above them. Every square in flames keeps how far it has
// come towards each of its eight neighbours, so wind and rain may change on the
// way. Nothing but these squares is ever stepped.
export const MOST=520         // squares in flames
const CROWDED=380             // from here on they burn out faster, to make room
export const GLOWING=1100     // squares that only glow
const NOTHING=-1
const DIAGONAL=CELL*Math.SQRT2
// Neighbours in turn from the east over the south.
const DX=[1,1,0,-1,-1,-1,0,1],DZ=[0,1,1,1,0,-1,-1,-1]
const UPHILL=1.15,STEEP=3.5   // the slope counts by its square
const WIND=.27,AGAINST=.33    // per m/s along the way and against it
const LEAST=.13               // backwards and down it creeps
const CLIFF=1.05              // steeper than this nothing speeds it up any more
const CROWN=1.5               // from crown to crown it runs faster
const RISE=.12                // share of its time in which a square flares up
export const SOAKED=95        // seconds until water has dried
const PUDDLES=700             // wet squares that the picture shows

export class Front{
  constructor(land,cells){
    this.land=land
    this.cells=cells            // 0 whole .. 255 burnt out
    this.count=this.glowing=0
    this.dry=1                  // 0 to 1, see Wildfire.damp()
    this.wind={x:0,z:0}
    this.lit=0                  // squares that have ever burnt
  }
  // Tables of the whole land, once something burns.
  open(){
    if(this.slot)return
    const {cells,land}=this
    land.open()
    this.slot=new Int16Array(cells.length).fill(NOTHING)
    this.wetUntil=new Float32Array(cells.length)
    this.wet=new Uint8Array(cells.length) // 255 soaked .. 0 dry, for the picture of the ground
    this.pool=new Int32Array(PUDDLES)     // the squares that are not dry yet
    this.pools=0
    this.k=new Int32Array(MOST)
    this.age=new Float32Array(MOST)
    this.span=new Float32Array(MOST)
    this.power=new Float32Array(MOST)     // 0..1, how high its flames stand
    this.high=new Float32Array(MOST)      // metres of flame at full power
    this.crown=new Uint8Array(MOST)
    this.paid=new Uint8Array(MOST)
    this.was=new Uint8Array(MOST)         // how far it had burnt before
    this.way=new Float32Array(MOST*8)
    this.ember=new Int32Array(GLOWING)
    this.left=new Float32Array(GLOWING)   // seconds that it still glows
    this.guilty=new Uint8Array(GLOWING)
    this.step8=DX.map((x,d)=>DZ[d]*land.wide+x)
  }
  // Something that can burn, and does not yet.
  fuel(k,time=0){
    if(k<0||this.cells[k]>120||this.slot[k]!==NOTHING||this.wetUntil[k]>time)return NONE
    return this.land.kind(k)
  }
  light(k,crown,paid){
    if(this.count>=MOST)this.retire()
    const n=this.count++,f=FUELS[this.land.kind(k)]
    this.k[n]=k
    this.slot[k]=n
    this.age[n]=this.power[n]=0
    this.span[n]=f.burn*(.75+.5*this.land.ease[k])*(crown?1.15:1)
    this.high[n]=f.flame*(.7+.5*this.land.ease[k])*(crown?2.1:1)
    this.crown[n]=crown?1:0
    this.paid[n]=paid?1:0
    this.was[n]=this.cells[k]
    this.way.fill(0,n*8,n*8+8)
    this.lit++
    return n
  }
  // The square that has burnt longest gives its place to a new one.
  retire(){
    let oldest=0
    for(let n=1;n<this.count;n++)if(this.age[n]/this.span[n]>this.age[oldest]/this.span[oldest])oldest=n
    this.burnOut(oldest)
  }
  drop(n){
    const last=--this.count
    this.slot[this.k[n]]=NOTHING
    if(n===last)return
    this.k[n]=this.k[last];this.age[n]=this.age[last];this.span[n]=this.span[last]
    this.power[n]=this.power[last];this.high[n]=this.high[last];this.crown[n]=this.crown[last]
    this.paid[n]=this.paid[last];this.was[n]=this.was[last]
    this.way.copyWithin(n*8,last*8,last*8+8)
    this.slot[this.k[n]]=n
  }
  burnOut(n){
    const k=this.k[n],paid=this.paid[n]
    this.cells[k]=Math.max(this.cells[k],214)
    this.drop(n)
    let at=this.glowing
    if(at<GLOWING)this.glowing++
    else this.cells[this.ember[at=k*7919%GLOWING]]=255
    this.ember[at]=k
    this.left[at]=FUELS[this.land.kind(k)].embers*(.6+.6*this.land.ease[k])
    this.guilty[at]=paid
    this.onBurnt?.(k,paid)
  }
  // Metres per second from a square in flames to its neighbour d.
  pace(k,m,d,crown){
    const {land}=this,f=FUELS[land.kind(m)],away=d&1?DIAGONAL:CELL
    const slope=Math.max(-CLIFF,Math.min(CLIFF,(land.heights[m]-land.heights[k])/away))
    const along=(this.wind.x*DX[d]+this.wind.z*DZ[d])*(d&1?Math.SQRT1_2:1)*f.wind
    const blown=along>0?1+WIND*along:1/(1-AGAINST*along)
    const hill=slope>0?UPHILL*slope+STEEP*slope*slope:.9*slope
    return f.rate*land.ease[m]*this.dry*Math.max(LEAST,blown+hill)*(crown&&land.kind(m)===WOOD?CROWN:1)
  }
  // One square for `dt` seconds. `caught(k,m,n)` hears of a neighbour that
  // catches fire, `town(k,m)` of flames at the edge of a built-up piece.
  burn(n,dt,time,caught,town){
    const k=this.k[n],hurry=(1+1.6*(1-this.dry))*(this.count>CROWDED?1+(this.count-CROWDED)/90:1)
    const age=this.age[n]+=dt*hurry,t=age/this.span[n]
    if(t>=1){this.burnOut(n);return}
    this.power[n]=Math.min(1,t/RISE)*Math.min(1,(1-t)*2.4)*(.25+.75*this.dry)
    this.cells[k]=Math.max(this.was[n],1+t*212)
    const {step8,way,crown}=this,strong=dt*Math.min(1,t/RISE+.25)
    for(let d=0;d<8;d++){
      const m=k+step8[d]
      if(this.slot[m]!==NOTHING||this.cells[m]>120)continue
      const kind=this.land.kind(m)
      if(kind===NONE)continue
      if(kind===TOWN){if(!(d&1))town(k,m,n);continue}
      if(this.wetUntil[m]>time)continue
      const o=n*8+d
      if((way[o]+=this.pace(k,m,d,crown[n])*strong)<(d&1?DIAGONAL:CELL))continue
      way[o]=-1e9
      caught(k,m,n)
      // The list has changed if there was no room left.
      if(this.k[n]!==k)return
    }
  }
  // Embers, one at a time. True when it has gone cold.
  cool(at,dt){
    const k=this.ember[at],left=this.left[at]-=dt*(1+3*(1-this.dry))
    this.cells[k]=Math.min(255,Math.max(this.cells[k],255-left*.3))
    if(left>0)return false
    this.cells[k]=255
    const last=--this.glowing
    this.ember[at]=this.ember[last];this.left[at]=this.left[last];this.guilty[at]=this.guilty[last]
    return true
  }
  moisten(k){
    if(!this.wet[k]){
      if(this.pools===PUDDLES)return
      this.pool[this.pools++]=k
    }
    this.wet[k]=255
  }
  // The ground dries as long as it keeps the flames away. True while it is wet.
  drain(seconds){
    const {wet,pool}=this,less=Math.ceil(seconds*255/SOAKED)
    for(let i=this.pools-1;i>=0;i--){
      const k=pool[i]
      if((wet[k]=Math.max(0,wet[k]-less))===0)pool[i]=pool[--this.pools]
    }
    return this.pools>0
  }
  // Water on one square. What burns goes out, what is whole stays wet a while.
  soak(k,time){
    if(k<0)return false
    this.wetUntil[k]=time+SOAKED
    this.moisten(k)
    const n=this.slot[k]
    if(n===NOTHING)return false
    this.cells[k]=Math.max(this.cells[k],Math.min(118,40+this.age[n]/this.span[n]*160))
    this.drop(n)
    return true
  }
}
