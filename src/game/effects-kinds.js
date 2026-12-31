import {vec,rand,TAU} from './common.js'

// Sprite materials. The numbers are shared with the particle shaders in
// src/render and with the software renderer.
export const SMOKE=40,FIRE=41,GLOW=42,CORE=43,WELL=44,WAVE=45,FLARE=46
export const DUST=[0xab9e90,0xa99d92,0xbfb1a4,0xa29990],ASH=[0x554f49,0x444246,0x635952]
// Smoke of burning petrol.
export const SOOT=[0x1b1918,0x24211f,0x2d2927]
export const STONE=[0x9e9186,0x444652,0x797267,0x4f4e4b]
export const GLASS=[0x243b51,0xa8bec4,0x49778b,0x597789]
export const DOWN=vec(0,-1,0)
// Heat above this value marks an upright flame that is fed from below.
export const TORCH=1.325

// Budgets by detail level. Sprites are simulated here. Chips are the near
// fragments that collide, slide and make a sound. Shards are drawn on the
// graphics card from their launch values alone (see effects-shards.js).
export const spriteLimit=[105,640,1500]
export const chipLimit=[250,300,360]
export const probeLimit=[4,10,16]
export const fireLimit=[10,18,26]

export const signed=()=>rand(-1,1)
export function scatter(out=vec()){
  const y=signed(),a=rand(0,TAU),r=Math.sqrt(1-y*y)
  return out.set(r*Math.cos(a),y,r*Math.sin(a))
}
