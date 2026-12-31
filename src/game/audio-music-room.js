import {pole} from './audio-paint.js'

// The hall the band plays in: a large, dark, empty works. Eight delays feed
// each other, so the reply grows dense at once and dies away evenly. Two short
// all-passes in front of them break up the attack of a drum. A dull reply does
// with every second sample.
const LINES=[.0301,.0377,.0439,.0515,.0583,.0661,.0734,.0813]
const SPREAD=[[.0029,.0079],[.0022,.0057]]
const SECONDS=1.75,DAMP=3800,FLOOR=170,LEVEL=.36
// Which delays each ear hears, and with which sign.
const EARS=[[1,.5,-1,0,1,-.5,-1,0],[0,1,.5,-1,0,1,-.5,-1]]

export class Room{
  constructor(full){
    const rate=this.rate=full/2
    this.lines=LINES.map(s=>new Float32Array(Math.round(s*rate)))
    // Within the shortest delay nothing comes back, so that much is worked out
    // at a time, one delay after the other.
    this.block=Math.min(1024,this.lines[0].length)
    // What is left after one round trip, for the same decay in every line.
    this.keep=LINES.map(s=>10**(-3*s/SECONDS))
    this.back=LINES.map(()=>new Float32Array(this.block))
    this.sum=new Float32Array(this.block)
    this.spread=SPREAD.map(row=>row.map(s=>new Float32Array(Math.round(s*rate))))
  }
  // Halves the rate in place, leaves out the bass and smears what is left.
  diffuse(x,side,length){
    const floor=pole(FLOOR,this.rate),[a,b]=this.spread[side]
    let low=0,i=0,j=0
    a.fill(0);b.fill(0)
    for(let n=0;n<length;n++){
      const y=.5*(x[2*n]+x[2*n+1])
      low+=(y-low)*floor
      const p=a[i],u=y-low-.62*p
      a[i]=u
      const q=b[j],v=p+.62*u-.55*q
      b[j]=v
      x[n]=q+.55*v
      if(++i===a.length)i=0
      if(++j===b.length)j=0
    }
    return x
  }
  // Adds the reply to `n` samples of `send` to the two channels of `out`, and
  // uses up `send`.
  reply(send,out,n){
    const length=n>>1,feeds=send.map((x,side)=>this.diffuse(x,side,length)),{lines,keep,back,sum,block}=this
    const k=pole(DAMP,this.rate),at=lines.map(()=>0),dull=lines.map(()=>0),ears=[0,1].map(()=>new Float32Array(length+1))
    for(const line of lines)line.fill(0)
    for(let from=0;from<length;from+=block){
      const n=Math.min(block,length-from)
      sum.fill(0)
      lines.forEach((line,m)=>{dull[m]=read(line,at[m],back[m],sum,n,dull[m],k,keep[m])})
      lines.forEach((line,m)=>{at[m]=write(line,at[m],back[m],sum,feeds[m&1],from,n)})
      EARS.forEach((ear,side)=>ear.forEach((level,m)=>{if(level)add(back[m],ears[side],from,n,level*LEVEL)}))
    }
    ears.forEach((ear,side)=>restore(ear,out[side],length))
  }
}
function read(line,at,back,sum,n,dull,k,keep){
  for(let i=0,p=at;i<n;i++){
    dull+=(line[p]-dull)*k
    sum[i]+=back[i]=dull*keep
    if(++p===line.length)p=0
  }
  return dull
}
function write(line,at,back,sum,feed,from,n){
  for(let i=0;i<n;i++){
    line[at]=back[i]-sum[i]*.25+feed[from+i]
    if(++at===line.length)at=0
  }
  return at
}
function add(back,out,from,n,level){
  for(let i=0;i<n;i++)out[from+i]+=back[i]*level
}
// Back to the full rate, halfway between two samples where there was none.
function restore(ear,out,length){
  let last=0
  for(let n=0;n<length;n++){
    const now=ear[n]
    out[2*n]+=.5*(last+now)
    out[2*n+1]+=now
    last=now
  }
}
