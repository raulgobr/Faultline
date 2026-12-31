// Metres per second squared. The sandbox changes it while the city runs, see
// rules.js. An import always reads the present value, so nobody should copy it
// into a constant.
const ORDINARY=9.81
export let gravity=ORDINARY
// The same as a share of the ordinary one.
export let weight=1

export function setGravity(share){
  weight=share
  gravity=ORDINARY*share
}
