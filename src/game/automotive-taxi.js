import {ID,MAT as M,part} from './common.js'
import {merge,sheet,steps,block,pod} from './automotive-mesh.js'
import {coach} from './automotive-coach.js'

// What turns a saloon into a cab of the Breakwater Cab Company: a lit sign on
// the roof and the marks on its doors. The marks lie on the bodywork and share
// the box of the shell, so a crash bends both alike. These are the light
// shapes; tools/models/tanker-taxi.mjs draws the rest around them.
export const BAND={from:-.8,to:1.03,low:.655,high:.739},SIGN={z:.16,w:.72,h:.15,d:.2,round:.34}

// Height of the roof under the sign, at x metres from the middle.
export function roofAt(x,z=SIGN.z){
  const {body}=coach('saloon'),s=body.house.find(['z',z]),wide=body.roof(s,1)[0]
  return body.roof(s,Math.min(1,Math.abs(x)/wide))
}
let shapes=null
export function taxiShapes(){
  if(shapes)return shapes
  const {body:{skin},boxes}=coach('saloon'),{from,to,low,high}=BAND,{z,w,h,d,round}=SIGN,top=roofAt(0)[1]
  const band=sheet(steps(skin.find(['z',from]),skin.find(['z',to]),8),[low,high],(a,y)=>skin.on(a,y,.004).slice(0,3),{flip:true}).both()
  const base=merge(block([0,top+.04,z],[.8,.045,.25],.012),...[-.3,.3].map(x=>block([x,top+.008,z],[.07,.05,.2],.01)))
  const lamp=pod([0,top+.066+h/2,z],[w,h,d],round,16,8)
  shapes={taxiMarks:{mesh:band.pack(boxes.Shell),box:boxes.Shell}}
  for(const [name,mesh] of [['taxiBase',base],['taxiLamp',lamp]]){
    const box=mesh.bounds()
    shapes[name]={mesh:mesh.pack(box),box}
  }
  return shapes
}
export function taxiKit(sheet){
  const piece=(name,color,mat)=>{const {p,s}=taxiShapes()[name].box;return part(...p,...s,color,mat,ID,name)}
  sheet.piece(piece('taxiBase',0x202326,M.PLAIN))
  sheet.piece(piece('taxiLamp',0xffc34a,M.GLOW),{outline:true})
  sheet.detail(piece('taxiMarks',0x1b1916,M.CAB),{coachwork:true,thin:true})
}
