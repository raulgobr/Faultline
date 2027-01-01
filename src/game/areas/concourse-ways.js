// Sizes of the moving things in the terminal, read by the builder, by the system that
// moves them and by the script that bakes their models.
// A flight goes up over `run` metres of floor and has `flat` metres of level steps at
// both ends. `belt` and `stair` are the widths of an escalator and of a stair.
export const FLIGHT={run:11.4,flat:1.1,belt:1.04,stair:3}
// Two walkways lie beside each other in a pier, `aside` metres from its middle, and run
// through these lengths of it, from the first to the last of each pair.
export const WALK={aside:1.35,belt:1.1,runs:[[1,4],[6,9],[11,13]]}
// The loop of a baggage belt: half of its straight part, the radius of the middle line.
export const LOOP={half:5.2,r:2.05}
// Steps on the slope, pallets in one length of a walkway.
export const TREAD={count:27,pallets:32}
// Metres a second: a stair, a walkway, a belt with bags.
export const PACE={stair:.75,walk:.75,bags:.42}
