// The market hall of Meridian: three vaults side by side, each of five sections.
export const HALL={wide:12,long:12,rows:3,bays:5,spring:5.2,rise:3.6}
// Underside of a vault, x metres from its middle
export const archAt=x=>HALL.spring+HALL.rise*Math.sqrt(Math.max(0,1-(x/(HALL.wide/2+.9))**2))
