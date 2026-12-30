// The vision mask, as far as every pass needs to know it. `visor` in the
// Frame block is 0 without the mask, 1 while it is worn, and moves within a
// quarter of a second in between. At 0 all of this gives the plain picture.

// Share of dust, smoke and mist that the mask sees through. The rest stays, so
// a cloud is still felt.
export const CLEARED=.93

export const visorGLSL=`
// The mask is pulled down over the eyes. Its lower rim crosses the picture,
// and what it has passed is seen through the mask. \`at\` runs from 0 to 1.
float visorEdge(){return 1.3-1.6*visor;}
float visorAt(vec2 at){return smoothstep(-.07,.07,at.y-visorEdge());}
// What is left of the air at this place on the screen.
float airLeft(vec2 at){return 1.-${CLEARED}*visorAt(at);}
`
