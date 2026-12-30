// Meshes for what falls off a torn facade: panes that broke along their
// cracks and cladding with one ragged side. Unit size, flat in z.
const outlines={
  // Daggers, a corner of a pane and a long splinter.
  glassA:[[-.5,-.3],[.06,-.5],[.5,.2],[.05,.12],[-.24,.46]],
  glassB:[[-.46,-.42],[.38,-.5],[.5,-.1],[.13,.12],[.24,.5],[-.3,.34]],
  glassC:[[-.5,-.14],[-.1,-.22],[.5,-.03],[.12,.1],[-.38,.2]],
  glassD:[[-.4,-.5],[.3,-.38],[.46,.22],[-.06,.5],[-.5,.1]],
  panelA:[[-.5,-.5],[.42,-.5],[.5,-.22],[.36,-.05],[.47,.14],[.31,.3],[.38,.5],[-.5,.5]],
  panelB:[[-.5,-.41],[-.28,-.5],[-.08,-.36],[.14,-.48],[.5,-.33],[.5,.5],[-.5,.5]]
}
export const PANES=['glassA','glassB','glassC','glassD'],CLADDING=['panelA','panelB']

// The outline runs counter-clockwise and is seen whole from its centre.
function plate(outline){
  const data=[],put=(x,y,z,nx,ny,nz)=>data.push(x,y,z,nx,ny,nz,x+.5,y+.5)
  const n=outline.length,cx=outline.reduce((a,p)=>a+p[0],0)/n,cy=outline.reduce((a,p)=>a+p[1],0)/n
  outline.forEach(([ax,ay],i)=>{
    const [bx,by]=outline[(i+1)%n],length=Math.hypot(bx-ax,by-ay),nx=(by-ay)/length,ny=(ax-bx)/length
    put(cx,cy,.5,0,0,1);put(ax,ay,.5,0,0,1);put(bx,by,.5,0,0,1)
    put(cx,cy,-.5,0,0,-1);put(bx,by,-.5,0,0,-1);put(ax,ay,-.5,0,0,-1)
    put(ax,ay,-.5,nx,ny,0);put(bx,by,-.5,nx,ny,0);put(bx,by,.5,nx,ny,0)
    put(ax,ay,-.5,nx,ny,0);put(bx,by,.5,nx,ny,0);put(ax,ay,.5,nx,ny,0)
  })
  return new Float32Array(data)
}
export const debrisShapes=()=>Object.fromEntries(Object.entries(outlines).map(([name,o])=>[name,plate(o)]))
