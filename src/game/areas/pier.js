import {park} from './pier-park.js'
import {plaza} from './pier-plaza.js'
import {shore} from './pier-shore.js'
import {stadium} from './pier-stadium.js'

// "Brightwater Pier": amusement park, boardwalk and stadium on the south-east
// shore. The avenue x=560 leads from the big wheel north into the old town. What
// moves by itself is handed to the system of pier-rides.js.
export function pier(kit){
  shore(kit)
  const wheel=plaza(kit),rides=park(kit)
  stadium(kit)
  kit.city.rides={wheel,...rides}
}
