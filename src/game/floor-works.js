// The floors of works: one wide hall with columns in it, the stairs with their
// landing and two small stores along one wall. A builder asks for them with
// `b.works`, a name that furniture-works.js knows. The street doors stand in the
// third bay, see entrances() in floor-plan.js: on the side of the stairs that is
// the landing, on all others the hall.
const LANDING=2

export function worksFloor(sheet,ground,style,{BAY,WELL,LEADS,half,use}){
  const {nl,S,L}=sheet,line=n=>(n-nl/2)*BAY,from=-S-half,to=from+WELL
  const hall=sheet.room(use,to,S,-L,L)
  const well=sheet.well=sheet.room('stairs',from,to,line(LANDING+1),line(LANDING+2))
  const landing=sheet.room(ground?'lobby':'corridor',-S,to,line(LANDING),line(LANDING+1))
  sheet.join(landing,hall,0)
  sheet.join(well,landing,1.14,well.s0+LEADS)
  sheet.join(sheet.room('store',-S,to,-L,line(LANDING)),hall,1.2)
  if(nl>LANDING+2)sheet.join(sheet.room('store',-S,to,line(LANDING+2),L),hall,1.2)
}
