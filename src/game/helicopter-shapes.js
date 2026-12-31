// The baked pieces of the helicopter: middle and size of the box of each, in
// metres with the wheels on y=0 and the nose along minus z. The modeller
// (tools/models/heli.mjs) and fleet-helicopter.js both read them here, so a
// piece and its part always agree. A close-up may reach beyond its box.
export const HELI={
  heliSkin:[[0,2.25,1.95],[2.9,3,14.1]],       // fuselage and boom, main colour
  heliTrim:[[0,2.75,1.85],[6.4,4.1,14.6]],     // cowlings, frames, wings, fin
  heliDark:[[0,2.3,.4],[6.3,4.3,11.6]],        // belly gear, pylons, pods, struts
  heliMarks:[[0,3.05,7.4],[1.2,3.4,3.4]],      // stripes, letters, tip of the fin
  heliGlass:[[0,2.1,-2.7],[2.7,1.8,4]],        // all panes in one shell
  heliRoom:[[0,1.95,-1.2],[2.6,2.1,6.6]],      // lining and cabin
  heliDesk:[[0,1.95,-3.1],[2.1,1.9,1.9]],      // seats, panel, levers
  heliCrew:[[0,1.8,-2.95],[1.8,1.5,1.7]],
  heliTurret:[[0,.95,-4.2],[.72,.4,.9]],
  heliGun:[[0,.969,-4.85],[.26,.3,1.75]],
  heliDoorGunL:[[-1.8,2.03,-.62],[.45,.4,1.9]],
  heliDoorGunR:[[1.8,2.03,-.62],[.45,.4,1.9]],
  heliHead:[[0,4.15,0],[2.24,.5,2.24]],
  // Along its own z axis: the part turns and carries it to its place.
  heliBlade:[[0,0,0],[.363,.067,6.553]],
  heliFan:[[.43,3.57,8.24],[.25,2.86,2.86]]
}
// Where the lens of the searchlight sits, and how wide it is.
export const LAMP={p:[.62,.76,-3.81],r:.135}
// The same place from the middle of the airframe, a little before the glass.
export const BEAM=[LAMP.p[0],LAMP.p[1]-1.85,LAMP.p[2]-.09]
