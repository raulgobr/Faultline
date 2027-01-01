// Surface finishes that the corners of a baked model name, so that one mesh
// can hold paint, rubber, chrome and glass. The numbers are written into the
// files in src/assets/models: add new ones at the end, never renumber.
// What they look like is in src/render/materials/finishes.js.
export const FINISH=Object.freeze({
  OWN:0,          // the material of the part itself: car paint, facade, bark
  RUBBER:1,PLASTIC:2,GLOSS_BLACK:3,GAP:4,TYRE:5,
  CHROME:6,ALUMINIUM:7,STEEL:8,DARK_STEEL:9,GALVANISED:10,BRASS:11,COPPER:12,PATINA:13,RUSTY:14,DISC:15,
  REFLECTOR:16,CLEAR:17,RED_LENS:18,AMBER_LENS:19,SCREEN:20,WINDOW:21,
  LEATHER:22,CLOTH:23,CARPET:24,CANVAS:25,ROPE:26,
  TINT:27,        // satin paint in the colour of the part
  WHITE:28,BLACK:29,RED:30,YELLOW:31,ORANGE:32,BLUE:33,GREEN:34,GREY:35,CREAM:36,OLIVE:37,SAND:38,
  WOOD:39,WOOD_TINT:40,CONCRETE:41,BRICK:42,STONE:43,PLASTER:44,TERRACOTTA:45,ROOFING:46,SLATE:47,
  GRAVEL:48,SOIL:49,CERAMIC:50,TILE:51,
  LEAF:52,SKIN:53,
  LAMP:54,        // always lit
  // From here on a corner still wears the material of its part, which looks at
  // the number itself. Only facades know these, see materials/facade-close.js.
  PANE:55,        // glass with the room behind it
  FRAME:56,       // window frames in the paint of the building
  OPENING:57,     // the room without glass, where a sash is open
  // Living things and open country, see src/render/materials/finishes-nature.js.
  // All but BARK_BIRCH, MOSS, SNOW and CHARCOAL take the colour of the part.
  FUR:58,WOOL:59,FEATHER:60,HORN:61,   // short hair; curls; rows of vanes; horn, hoof, claw and beak
  WET_HIDE:62,    // the smooth skin of a dolphin, a seal or a snout, paler below
  BARK:63,BARK_SMOOTH:64,BARK_BIRCH:65,
  NEEDLES:66,MOSS:67,STRAW:68,ROCK:69,SNOW:70,
  CHARCOAL:71,    // burnt wood; the cracks glow if the part is red or orange
  GLOW:72         // gives light in the colour of the part
})
// A part whose `coverage` is CHARRED has been through a fire. Whatever finish its
// corners name, it is drawn as soot, ash and rust.
export const CHARRED=2
