// Tone curve and colour grade. The numbers live here once: the shader text is
// built from them and `toneMap` is the same curve in JavaScript for the tests.
//
// AgX (Troy Sobotka, Blender 4 fit). Bright saturated light walks towards
// white instead of clipping one channel, so fire goes white-hot and the sky
// stays blue. Matrices are column-major like GLSL.
const toWide=[.6274,.0691,.0164, .3293,.9195,.088, .0433,.0113,.8956]
const fromWide=[1.6605,-.1246,-.0182, -.5876,1.1329,-.1006, -.0728,-.0083,1.1187]
const inset=[.856627153315983,.137318972929847,.11189821299995,
  .0951212405381588,.761241990602591,.0767994186031903,
  .0482516061458583,.101439036467562,.811302368396859]
const outset=[1.1271005818144368,-.1413297634984383,-.14132976349843826,
  -.11060664309660323,1.157823702216272,-.11060664309660294,
  -.016493938717834573,-.016493938717834257,1.2519364065950405]
// Stops covered by the curve, and a polynomial for its S shape.
const MIN_EV=-12.47393,MAX_EV=4.026069
const shape=[-.00232,.1191,.4298,-6.868,31.96,-40.14,15.5]
const weights=[.2126,.7152,.0722]

// One row per look. `lift` raises whites, which plain AgX leaves grey.
// `power` is contrast. `shade` and `light` tint the two ends of the range.
export const GRADES={
  day:{lift:1.17,power:1.24,saturation:1.2,shade:[.985,.997,1.025],light:[1.004,1,.992]},
  gold:{lift:1.15,power:1.2,saturation:1.26,shade:[.94,.985,1.07],light:[1.06,1,.9]},
  rain:{lift:1.12,power:1.2,saturation:.94,shade:[.955,1,1.05],light:[.985,1,1.015]},
  night:{lift:1.13,power:1.14,saturation:1.1,shade:[.90,.985,1.12],light:[1.02,1,.965]},
  storm:{lift:1.12,power:1.2,saturation:.93,shade:[.95,1,1.06],light:[1,1,1]}
}
const gradeOf=look=>GRADES[look?.id]??GRADES.day
export function gradeFor(look){
  if(!look?.to)return gradeOf(look)
  const a=gradeOf(look.from),b=gradeOf(look.to),mix=(v,w)=>v+(w-v)*look.share
  return Object.fromEntries(Object.keys(a).map(k=>[k,Array.isArray(a[k])?a[k].map((v,i)=>mix(v,b[k][i])):mix(a[k],b[k])]))
}

const times=(m,v)=>[0,1,2].map(i=>m[i]*v[0]+m[3+i]*v[1]+m[6+i]*v[2])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const clamp01=v=>Math.min(1,Math.max(0,v))
const smooth=(a,b,x)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t)}

// Exposed linear light in, linear display light from 0 to 1 out.
export function toneMap(rgb,grade=GRADES.day){
  const g=grade
  let c=times(inset,times(toWide,rgb)).map(v=>{
    const x=clamp01((Math.log2(Math.max(v,1e-10))-MIN_EV)/(MAX_EV-MIN_EV))
    const y=Math.max(0,shape.reduceRight((sum,k)=>sum*x+k,0))
    return Math.pow(g.lift*y/(1+(g.lift-1)*y**6),g.power)
  })
  const grey=dot(c,weights)
  c=times(outset,c.map(v=>grey+(v-grey)*g.saturation)).map(v=>Math.pow(Math.max(v,0),2.2))
  c=times(fromWide,c).map(clamp01)
  const t=smooth(.02,.62,Math.sqrt(dot(c,weights)))
  return c.map((v,i)=>clamp01(v*(g.shade[i]+(g.light[i]-g.shade[i])*t)))
}

// Negative numbers get brackets, `--1.` would be a decrement.
const num=v=>{const t=Number.isInteger(v)?v+'.':String(v);return v<0?`(${t})`:t}
const mat3=m=>`mat3(${m.map(num).join()})`
export const toneGLSL=`
uniform vec3 grading;       // lift, power, saturation
uniform vec3 shadeTint,lightTint;
vec3 toneMap(vec3 c){
  c=${mat3(inset)}*(${mat3(toWide)}*c);
  vec3 x=clamp((log2(max(c,1e-10))-${num(MIN_EV)})/${num(MAX_EV-MIN_EV)},0.,1.);
  vec3 y=max(${shape.slice(0,-1).reduceRight((sum,k)=>`(${sum}*x+${num(k)})`,num(shape.at(-1)))},0.);
  vec3 y3=y*y*y;
  c=pow(grading.x*y/(1.+(grading.x-1.)*y3*y3),vec3(grading.y));
  c=mix(vec3(luma(c)),c,grading.z);
  c=pow(max(${mat3(outset)}*c,0.),vec3(2.2));
  c=clamp(${mat3(fromWide)}*c,0.,1.);
  return clamp(c*mix(shadeTint,lightTint,smoothstep(.02,.62,sqrt(luma(c)))),0.,1.);
}
`
export function bindGrade(program,look){
  const g=gradeFor(look)
  program.set('grading',g.lift,g.power,g.saturation).set('shadeTint',g.shade).set('lightTint',g.light)
}
