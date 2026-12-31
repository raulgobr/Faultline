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
  lorryLoad:{p:[0,2.535,1.52],s:[2.44,2.57,6.06]}
}
