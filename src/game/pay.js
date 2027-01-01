// What everything is worth, in one place. The game counts damage. The player earns
// points: SHARE of a point for each of it, more for a plan and less for the tools that
// need none.
//
// How these numbers were found: the same tower of 14 storeys was felled three to five times
// with each tool, and paid by the rules of 0.14.0 and by these. With the impulse it is
// worth what it was. One collapse is only one step of a series now, so BASE makes up for
// the high multiplier that it used to run into by itself. A multiplier that grows by a half
// for every two steps, up to 3, is the one with which a plain half brings the meteor and
// the well to half of what they used to pay. BASE times the top is 7.5, close to the 8 that
// a long series reached before.
export const SHARE=1/100
export const BASE=2.5
// By what broke it, and by what began the collapse that did. Everything else pays 1.
export const CAUSE={meteor:.5,well:.5}
// Only for a building that loses a floor in a chain with this cause, from its first wound
// on. The cars and houses around it pay 1: blowing up a parked car takes no plan. The tower
// above paid 408 points in 0.14.0 when charges brought it down. Three times as much means
// three times that, 1,225 points, and CLEAN makes it 2,451. The number is higher than 3
// because charges go off without a series before them, and the things around pay 1.
export const PLAN={charge:3.8}
// Cutter and machine gun work on one building for long, and their many small cuts used to
// fill the multiplier. A collapse that they begin counts at least like a series of this
// height. It is no factor: on top of a long series it would pay more than twice what it
// ever did.
export const WORK={cutter:3.3,auto:3.6}
export const CLEAN=1            // times more for a demolition that hurt nobody else
export const CHAIN=[1,2,3]      // the first, the second, and every further building of a chain
// A building that everybody has left before its first floor goes pays so many times as much,
// and counts for the stars only this share. One with people in it never pays less for that.
export const EMPTY=2,CALMER=.5
// For everybody who gets out of a building: five points. With ten it was a fifth of what a
// slow beginner earned in three minutes, which is no small bonus any more.
export const OUT=500
// The multiplier of a series of hits: `gain` more for every `per` steps, `most` at the top.
// A small thing like a street lamp is only a `chip` of a step.
export const SERIES={chip:.25,per:2,gain:.5,most:3}
// What arena.deed is while one of these tools is at work, see blame() in score.js. For
// cutter and machine gun only a collapse that they begin is work: a street full of cars
// takes them no time at all.
export const DEEDS={
  meteor:{cause:'meteor'},well:{cause:'well'},
  cutter:{begins:'cutter'},auto:{begins:'auto'}
}
