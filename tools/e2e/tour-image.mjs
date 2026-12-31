// What the tour reads from a picture, see image.mjs for the decoder.
const light=(r,g,b)=>.2126*r+.7152*g+.0722*b

// A box in shares of the picture, so that every window size works. The middle
// of the view, clear of the display, the sight and the tool in hand.
export const middle=[.27,.2,.46,.46]
function pixels(image,[x,y,w,h],gap,visit){
  const {width,height,channels,data}=image
  const x0=Math.floor(x*width),y0=Math.floor(y*height),x1=Math.min(width,Math.ceil((x+w)*width)),y1=Math.min(height,Math.ceil((y+h)*height))
  for(let v=y0;v<y1;v+=gap)for(let u=x0;u<x1;u+=gap){
    const i=(v*width+u)*channels
    visit(data[i],data[i+1],data[i+2],u,v)
  }
}

// Brightness, contrast and the amount of detail. Haze lifts the dark parts,
// lowers the contrast and hides edges.
export function clarity(image,box=middle){
  const {width,height,channels,data}=image,reach=3
  const bright=(x,y)=>{const i=(y*width+x)*channels;return light(data[i],data[i+1],data[i+2])}
  let n=0,sum=0,squares=0,edges=0
  pixels(image,box,2,(r,g,b,x,y)=>{
    const here=light(r,g,b)
    n++;sum+=here;squares+=here*here
    if(x+reach<width&&y+reach<height)edges+=Math.abs(bright(x+reach,y)-here)+Math.abs(bright(x,y+reach)-here)
  })
  const mean=sum/n
  return {mean:round(mean),contrast:round(Math.sqrt(Math.max(0,squares/n-mean*mean))),detail:round(edges/n)}
}
const round=v=>Math.round(v*10)/10

// Share of the picture that a test accepts.
export function share(image,test,box=[0,0,1,1]){
  let n=0,hits=0
  pixels(image,box,1,(r,g,b)=>{n++;if(test(r,g,b))hits++})
  return hits/n
}
// Wet and dried blood in daylight and shade: clearly red, never bright.
export const bloody=(r,g,b)=>r<190&&g<74&&(r>38?r>g*2.05&&r>b*1.85:r>24&&r>g*2.3&&r>b*2.1)
