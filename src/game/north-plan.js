// Where the line through the wood stands, beside Timber Road from Pinewood over the
// channel to Fernhill. Nothing else is in here: the woods keep off it as well.
export const NORTH_LINE=[[-686,-1036],[-629,-1036],[-572,-1036],[-515,-1036],[-458,-1036],[-401,-1036],[-294,-1036]]
const SWATH=7                 // metres on both sides without a tree
const [[FROM,Z]]=NORTH_LINE,[TO]=NORTH_LINE.at(-1)
export const underLine=(x,z,more=0)=>Math.abs(z-Z)<SWATH+more&&x>FROM-SWATH-more&&x<TO+more
