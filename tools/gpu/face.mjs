// Noses and tails of the lofted cars from two metres away, on the stage of the
// showroom. show() stands one car there and clears the rest of the traffic.
const [x,z]=[224,40]
const near=(name,length)=>{
  const end=length*.5
  return [
    {shot:name+'-nose',eye:[x-1.75,1.12,z-end-1.45],target:[x-.42,.6,z-end+.25],fov:52},
    {shot:name+'-lamp',eye:[x-1.25,.98,z-end-.62],target:[x-.62,.68,z-end+.24],fov:44},
    {shot:name+'-tail',eye:[x-1.75,1.18,z+end+1.45],target:[x-.42,.62,z+end-.25],fov:52},
    {shot:name+'-glass',eye:[x-1.7,1.95,z-end-.35],target:[x-.1,.98,z-end+1.35],fov:50}
  ]
}
export const faces=show=>[{tick:1},...[['car',4.56],['suv',4.58],['hatch',4.05],['van',5.3],['patrol',4.85]]
  .flatMap(([name,length])=>[{eval:show(name)},...near(name,length)]),
{eval:show('car:corner')},...near('dent',4.4)]
