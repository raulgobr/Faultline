// Colour and brightness of hot matter. Radiance follows the scale of the
// renderer, where a sunlit white wall is about 4: an ember at 1000 K is
// dimmer than the wall, burning gas at 2500 K is ten times brighter. The
// tone curve turns that into yellow and white, no colour is painted white.
// Soot shines more at short waves, so it looks hotter than it is.
export const heatGLSL=`
vec3 heatHue(float kelvin){
  kelvin=kelvin*1.15+260.;
  float hot=max(kelvin-1900.,0.);
  return vec3(1.,clamp(.029+(kelvin-1000.)*.000235,0.,.8),hot*(.00008+hot*5.5e-8));
}
vec3 heatLight(float kelvin){
  float x=max(kelvin,0.)/2500.;
  return heatHue(kelvin)*(40.*x*x*x*x*x)*smoothstep(650.,950.,kelvin);
}
`
// The same law for lights and tests.
export function heatLight(kelvin){
  const seen=kelvin*1.15+260,hot=Math.max(seen-1900,0),x=Math.max(kelvin,0)/2500,fade=Math.min(1,Math.max(0,(kelvin-650)/300))
  const power=40*x**5*fade*fade*(3-2*fade)
  return [power,power*Math.min(.8,Math.max(0,.029+(seen-1000)*.000235)),power*hot*(.00008+hot*5.5e-8)]
}
