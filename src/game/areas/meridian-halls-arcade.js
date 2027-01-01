// The lines of the Galleria, for the builder (meridian-halls-galleria.js) and the models.
// In the frame of a bay x runs along the nave, +z from its middle line into the shops of
// one side, and y=0 is the floor.
export const ARCADE={bay:9.3,bays:9,nave:7,walk:4.4,deep:21,floor:5,top:10.4,spring:10.9}
// Height of the glass vault above its springing, z metres from the middle.
export const vaultAt=z=>ARCADE.spring+Math.sqrt(Math.max(0,ARCADE.nave**2-z*z))*1.02
