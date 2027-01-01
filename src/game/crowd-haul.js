// What somebody has in their hands on the way, as a small number in their style:
// nothing, a rolling case behind them, a trolley with cases in front of them, skis
// on the shoulder, a briefcase or a shopping bag. It is drawn by crowd-baggage.js.
// The numbers of `a.tow` in crowd-person.js say what the arms do for it.
export const HAUL={NONE:0,CASE:1,CART:2,SKIS:3,BRIEF:4,SHOPPING:5}
export const TOW={PUSH:1,PULL:-1,CARRY:2,SHOULDER:3}
const ARMS=[0,TOW.PULL,TOW.PUSH,TOW.SHOULDER,TOW.CARRY,TOW.CARRY]
export const armsFor=style=>ARMS[style.haul]??0
