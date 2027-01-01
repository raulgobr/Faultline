// What the radar shows while nobody sends to it: snow, two slow bars and a few words.
// See areas/meridian-life.js for the mast that carries it.
const FLAKES=130
export function snow(c,t){
  const {width:w,height:h}=c.canvas,unit=w/180
  c.setTransform(1,0,0,1,0,0)
  c.fillStyle='#10181c'
  c.fillRect(0,0,w,h)
  for(let i=0;i<FLAKES;i++){
    c.fillStyle=i%3?'rgba(170,190,196,.28)':'rgba(225,235,238,.5)'
    c.fillRect(Math.random()*w,Math.random()*h,(1+Math.random()*7)*unit,unit)
  }
  c.fillStyle='rgba(180,205,212,.1)'
  for(const [pace,high] of [[.21,18],[.13,30]])c.fillRect(0,(t*pace%1)*h,w,high*unit)
  c.fillStyle='#e8eef0'
  c.font=`600 ${Math.round(13*unit)}px system-ui,sans-serif`
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText('NO SIGNAL',w/2,h/2)
}
