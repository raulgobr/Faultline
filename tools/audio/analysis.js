// Level, loudness, spectrum and spectrogram of a rendered stereo buffer.
const db=x=>10*Math.log10(Math.max(x,1e-12))
const round=(x,n=1)=>+x.toFixed(n)

// In-place radix-2 transform. Tables are cached per size.
const tables=new Map()
function fft(re,im){
  const n=re.length
  let t=tables.get(n)
  if(!t){
    const bits=Math.log2(n),flip=new Uint32Array(n)
    for(let i=0;i<n;i++)for(let b=0;b<bits;b++)if(i>>b&1)flip[i]|=1<<(bits-1-b)
    t={flip,cos:Float64Array.from({length:n/2},(_,i)=>Math.cos(2*Math.PI*i/n)),
      sin:Float64Array.from({length:n/2},(_,i)=>Math.sin(2*Math.PI*i/n))}
    tables.set(n,t)
  }
  for(let i=0;i<n;i++){
    const j=t.flip[i]
    if(j>i){let x=re[i];re[i]=re[j];re[j]=x;x=im[i];im[i]=im[j];im[j]=x}
  }
  for(let size=2;size<=n;size*=2){
    const half=size/2,step=n/size
    for(let i=0;i<n;i+=size)for(let j=0,k=0;j<half;j++,k+=step){
      const a=i+j,b=a+half
      const x=re[b]*t.cos[k]+im[b]*t.sin[k],y=im[b]*t.cos[k]-re[b]*t.sin[k]
      re[b]=re[a]-x;im[b]=im[a]-y
      re[a]+=x;im[a]+=y
    }
  }
}

// Power per bin over time. A full-scale sine reads 0 dB.
export function spectra(left,right,rate,size=4096,hop=1024){
  const frames=[],window=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size))
  const scale=(4/size)**2
  for(let at=0;at+size<=left.length;at+=hop){
    const power=new Float64Array(size/2)
    for(const channel of [left,right]){
      const re=new Float64Array(size),im=new Float64Array(size)
      for(let i=0;i<size;i++)re[i]=channel[at+i]*window[i]
      fft(re,im)
      for(let i=0;i<size/2;i++)power[i]+=.5*scale*(re[i]*re[i]+im[i]*im[i])
    }
    frames.push(power)
  }
  return {frames,hop,size,rate,time:i=>(i*hop+size/2)/rate,bin:hz=>hz*size/rate}
}

const ranges={sub:[20,60],bass:[60,250],mid:[250,2000],high:[2000,16000]}
export function bands(s,from=0,to=Infinity){
  const sum=Object.fromEntries(Object.keys(ranges).map(k=>[k,0]))
  let count=0
  s.frames.forEach((power,i)=>{
    const t=s.time(i)
    if(t<from||t>to)return
    count++
    for(const [k,[lo,hi]] of Object.entries(ranges)){
      for(let b=Math.ceil(s.bin(lo));b<Math.min(power.length,s.bin(hi));b++)sum[k]+=power[b]
    }
  })
  return Object.fromEntries(Object.entries(sum).map(([k,v])=>[k,round(db(v/Math.max(1,count)))]))
}
export function centroid(s,from=0,to=Infinity){
  let weighted=0,total=0
  s.frames.forEach((power,i)=>{
    const t=s.time(i)
    if(t<from||t>to)return
    for(let b=1;b<power.length;b++){weighted+=b*power[b];total+=power[b]}
  })
  return total?Math.round(weighted/total*s.rate/s.size):0
}

// ITU-R BS.1770 momentary loudness. The standard only lists its K-weighting for
// 48 kHz, these are the same two filters for any rate.
function kWeighting(rate){
  const shelf=Math.tan(Math.PI*1681.974450955533/rate),high=10**(3.999843853973347/20),band=high**.4996667741545416
  const q=shelf/.7071752369554196,a=1+q+shelf*shelf
  const pass=Math.tan(Math.PI*38.13547087602444/rate),p=pass/.5003270373238773,c=1+p+pass*pass
  return [[(high+band*q+shelf*shelf)/a,2*(shelf*shelf-high)/a,(high-band*q+shelf*shelf)/a,2*(shelf*shelf-1)/a,(1-q+shelf*shelf)/a],
    [1,-2,1,2*(pass*pass-1)/c,(1-p+pass*pass)/c]]
}
function weighted(x,rate){
  const stages=kWeighting(rate)
  let input=x
  for(const [b0,b1,b2,a1,a2] of stages){
    const y=new Float64Array(x.length)
    let x1=0,x2=0,y1=0,y2=0
    for(let i=0;i<x.length;i++){
      const v=input[i],w=b0*v+b1*x1+b2*x2-a1*y1-a2*y2
      x2=x1;x1=v;y2=y1;y1=w
      y[i]=w
    }
    input=y
  }
  return input
}
export function loudness(left,right,rate){
  const a=weighted(left,rate),b=weighted(right,rate),block=Math.round(rate*.4),hop=Math.round(rate*.1)
  let top=-Infinity
  const curve=[]
  for(let at=0;at+block<=a.length;at+=hop){
    let sum=0
    for(let i=at;i<at+block;i++)sum+=a[i]*a[i]+b[i]*b[i]
    const l=-.691+db(sum/block)
    curve.push(l)
    top=Math.max(top,l)
  }
  return {momentary:round(top),curve}
}

// Questions about a stretch of time, for scenes that check themselves.
export function questions(left,right,rate,report){
  const a=weighted(left,rate),b=weighted(right,rate)
  const spectrum=(from,to,size)=>{
    const sum=new Float64Array(size/2),first=Math.max(0,Math.round(from*rate)),count=Math.min(size,Math.round((to-from)*rate))
    for(const channel of [left,right]){
      const re=new Float64Array(size),im=new Float64Array(size)
      for(let i=0;i<count;i++)re[i]=(channel[first+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/count))
      fft(re,im)
      for(let i=0;i<size/2;i++)sum[i]+=.5*(4/count)**2*(re[i]*re[i]+im[i]*im[i])
    }
    return sum
  }
  const span=(size,[lo,hi])=>[Math.max(1,Math.ceil(lo*size/rate)),Math.min(size/2-2,Math.floor(hi*size/rate))]
  return {
    // Loudness, K-weighted.
    loud(from,to){
      let sum=0
      const first=Math.max(0,Math.round(from*rate)),last=Math.min(a.length,Math.round(to*rate))
      for(let i=first;i<last;i++)sum+=a[i]*a[i]+b[i]*b[i]
      return round(-.691+db(sum/Math.max(1,last-first)))
    },
    // Power between two frequencies, in dB.
    band(from,to,range){
      const power=spectrum(from,to,8192),[lo,hi]=span(8192,range)
      let sum=0
      for(let i=lo;i<=hi;i++)sum+=power[i]
      return db(sum)
    },
    // The strongest tone between two frequencies, in hertz.
    pitch(from,to,range){
      const size=32768,power=spectrum(from,to,size),[lo,hi]=span(size,range)
      let top=lo
      for(let i=lo;i<=hi;i++)if(power[i]>power[top])top=i
      const [l,c,r]=[top-1,top,top+1].map(i=>Math.log(power[i]+1e-30))
      return (top+.5*(l-r)/(l-2*c+r))*rate/size
    },
    // Loudest 0.4 seconds, as a meter would show it.
    momentary(from,to){
      let top=-Infinity
      for(let t=from;t+.4<=to+1e-6;t+=.05)top=Math.max(top,this.loud(t,t+.4))
      return top
    },
    peak(from,to){
      let top=0
      for(let i=Math.round(from*rate);i<Math.min(left.length,to*rate);i++)top=Math.max(top,Math.abs(left[i]),Math.abs(right[i]))
      return round(20*Math.log10(Math.max(top,1e-6)))
    },
    // Centre of the spectrum, in hertz.
    centre(from,to,size=8192){
      const power=spectrum(from,to,size)
      let sum=0,total=0
      for(let i=2;i<power.length;i++){sum+=i*power[i];total+=power[i]}
      return Math.round(sum/Math.max(total,1e-30)*rate/size)
    },
    // Seconds from the loudest moment until the level stays `drop` dB lower.
    fall(from,to,drop){
      const step=Math.round(rate*.005),e=[]
      for(let i=Math.round(from*rate);i+step<Math.min(left.length,to*rate);i+=step){
        let sum=0
        for(let j=i;j<i+step;j++)sum+=left[j]**2+right[j]**2
        e.push(Math.sqrt(sum/step/2))
      }
      const top=e.indexOf(Math.max(...e)),floor=e[top]*10**(-drop/20)
      let last=top
      for(let i=top;i<e.length;i++)if(e[i]>floor)last=i
      return round((last-top)*.005,3)
    },
    // Seconds from the scripted event until something is heard of it.
    delay:report.delay
  }
}

export function levels(left,right,rate){
  const step=Math.round(rate*.01),envelope=[]
  let peak=0,clipped=0,sum=0,at=0
  for(let i=0;i<left.length;i+=step){
    let e=0
    const end=Math.min(i+step,left.length)
    for(let j=i;j<end;j++){
      const l=left[j],r=right[j],m=Math.max(Math.abs(l),Math.abs(r))
      if(m>peak){peak=m;at=j/rate}
      if(m>=1)clipped++
      e+=.5*(l*l+r*r)
    }
    sum+=e
    envelope.push(Math.sqrt(e/(end-i)))
  }
  return {peak,peakAt:at,clipped,rms:Math.sqrt(sum/left.length),envelope}
}
// Seconds from the loudest 10 ms block until the level stays this far below it.
function decay(envelope,drop,from=0){
  let top=from
  for(let i=from;i<envelope.length;i++)if(envelope[i]>envelope[top])top=i
  const floor=envelope[top]*10**(-drop/20)
  let last=top
  for(let i=top;i<envelope.length;i++)if(envelope[i]>floor)last=i
  return (last-top)*.01
}
export function measure(left,right,rate,{event=0}={}){
  const l=levels(left,right,rate),s=spectra(left,right,rate)
  const first=Math.floor(event*100)
  const quiet=Math.max(1e-6,...l.envelope.slice(0,Math.max(1,first)))
  const reach=Math.max(...l.envelope)
  // Arrival of the event, clear of the ambience that was already playing.
  const onset=l.envelope.findIndex((v,i)=>i>=first&&v>Math.max(quiet*2.2,reach*.05))
  return {spectra:s,levels:l,report:{
    peakDb:round(20*Math.log10(Math.max(l.peak,1e-6))),clipped:l.clipped,rmsDb:round(20*Math.log10(Math.max(l.rms,1e-6))),
    lufs:loudness(left,right,rate).momentary,delay:onset<0?null:round(onset*.01-event,2),
    fall20:round(decay(l.envelope,20,first),2),fall40:round(decay(l.envelope,40,first),2),
    bands:bands(s,event),centroid:centroid(s,event)}}
}

const heat=[[0,0,4],[40,11,84],[101,21,110],[159,42,99],[212,72,66],[245,125,21],[250,193,39],[252,255,164]]
function shade(v){
  const x=Math.max(0,Math.min(.9999,v))*(heat.length-1),i=Math.floor(x),f=x-i
  return heat[i].map((c,k)=>c+(heat[i+1][k]-c)*f)
}
// Level over time on top, spectrogram on a log axis below.
export function picture(result,title,left,right,rate){
  const {spectra:s,levels:l}=result,width=1000,strip=90,height=330,margin=46,seconds=left.length/rate
  const canvas=document.createElement('canvas')
  canvas.width=width+margin+8;canvas.height=strip+height+48
  const c=canvas.getContext('2d')
  c.fillStyle='#0b0d12';c.fillRect(0,0,canvas.width,canvas.height)
  c.font='12px sans-serif';c.fillStyle='#e8ecf2'
  c.fillText(title,margin,13)
  const x=t=>margin+t/seconds*width
  c.fillStyle='#161b24';c.fillRect(margin,18,width,strip)
  // Level in dBFS, floor at -72.
  const y=v=>18+strip*Math.min(1,Math.max(0,-20*Math.log10(Math.max(v,1e-5))/72))
  c.beginPath();c.moveTo(margin,18+strip)
  l.envelope.forEach((v,i)=>c.lineTo(x(i*.01),y(v)))
  c.lineTo(margin+width,18+strip);c.fillStyle='#5aa9e6';c.fill()
  c.fillStyle='#aab4c2'
  for(const v of [-18,-36,-54]){
    const h=18+strip*-v/72
    c.fillText(v,8,h+4);c.fillRect(margin,h,width,.5)
  }
  const image=c.createImageData(width,height),top=18+strip+8,lo=20,hi=18000
  for(let py=0;py<height;py++){
    const hz=lo*(hi/lo)**(1-py/height),above=lo*(hi/lo)**(1-(py-1)/height)
    const first=Math.floor(s.bin(hz)),last=Math.max(first+1,Math.ceil(s.bin(above)))
    for(let px=0;px<width;px++){
      const power=s.frames[Math.min(s.frames.length-1,Math.max(0,Math.round((px/width*seconds*rate-s.size/2)/s.hop)))]
      let best=0
      for(let b=first;b<last;b++)best=Math.max(best,power[b]||0)
      const [r,g,b]=shade((db(best)+100)/92),k=4*(py*width+px)
      image.data[k]=r;image.data[k+1]=g;image.data[k+2]=b;image.data[k+3]=255
    }
  }
  c.putImageData(image,margin,top)
  c.fillStyle='#e8ecf2'
  for(const hz of [30,60,125,250,500,1000,2000,4000,8000,16000]){
    const h=top+height*(1-Math.log(hz/lo)/Math.log(hi/lo))
    c.fillText(hz<1000?hz:hz/1000+'k',8,h+4);c.fillRect(margin-4,h,4,1)
  }
  for(let t=0;t<=seconds;t++){c.fillText(t+' s',x(t)+2,top+height+14);c.fillRect(x(t),top+height,1,5)}
  return canvas
}
