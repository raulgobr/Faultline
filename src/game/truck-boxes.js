// Where the baked pieces of the tanker and the lorries sit, in metres from the
// middle of the truck at road height. The models in tools/models/trucks*.mjs are
// drawn in the same frame, so both sides read this table.
export const TRUCK_BOXES={
  // Rails, axles, guards, tanks and the whole tail of each chassis.
  tankerFrame:{p:[0,.88,.18],s:[2.44,1.36,9.2]},
  lorryFrame:{p:[0,.8,.18],s:[2.44,1.2,9.2]},
  truckBumper:{p:[0,.66,-4.6],s:[2.46,.5,.5]},
  truckSpoiler:{p:[0,3.3,-2.86],s:[2,.6,1.25]},
  truckMarkers:{p:[0,2.27,0],s:[2.46,1.72,8.9]},
  truckHead:{p:[.95,1.12,-4.6],s:[.4,.24,.2]},
  lorryLoad:{p:[0,2.535,1.52],s:[2.44,2.57,6.06]},
  // On the lorries of the country: logs, a tub with stone in it, bales of straw.
  lorryLogs:{p:[0,2.36,1.55],s:[2.46,2.42,6.4]},
  tipperTub:{p:[0,2.44,.9],s:[2.48,2.76,7.4]},
  tipperStone:{p:[0,2.35,1.52],s:[2.4,2.3,6.1]},
  lorryBales:{p:[0,2.42,1.52],s:[2.46,2.5,6.5]},
  // The bus, the tractor with its bale, and the house on the back of a van.
  busBody:{p:[0,1.86,0],s:[2.84,3.2,10.9]},
  busGlass:{p:[0,1.86,0],s:[2.56,2.3,10.5]},
  busSign:{p:[0,2.6,0],s:[2.56,.7,10.5]},
  tractorBody:{p:[0,1.63,.2],s:[2.3,2.5,5.3]},
  tractorGlass:{p:[0,1.9,.36],s:[1.24,1.6,1.7]},
  tractorBale:{p:[0,1.12,2.36],s:[1.4,1.5,1.5]},
  camperBody:{p:[0,1.78,.75],s:[2.42,2.64,5.1]}
}
