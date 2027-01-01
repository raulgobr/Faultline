// What may stand on the screen while somebody plays. In calm moments that is five or six
// things and never more than ten, and everybody can say what each of them is for. Whatever
// neither asks for a decision nor shows what the last one did has no place here.
//
// The most important first. When more of them want to be shown, the last ones wait.
export const ORDER=[
  'sight',   // the crosshair, with the ring of slow motion and where a shot went
  'fps',     // somebody who has switched it on wants to see it all the time
  'danger',  // one card: what comes at the player, or what counts down beside him
  'armor',   // only while something is missing
  'stars',   // only while there are any, with the haul, its factor and one line
  'craft',   // what the player drives or flies
  'goal',    // what to do next, and the lamps of that district
  'prompt',  // what E does now, or what the last shot has done
  'news',    // one line of cause and effect
  'radar',
  'tool',    // the one in hand, and all seven right after a change
  'rules'    // the small print of a free sandbox
]
export const MOST=10
// `wants` says by these names what has something to show.
export const shown=wants=>ORDER.filter(id=>wants[id]).slice(0,MOST)
