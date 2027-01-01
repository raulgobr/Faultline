// Where things are in Pinewood, for its builders and for the system that moves
// them. Metres in the world, y=0 is the street. The mill lies on the large lot
// between Lake Trail and Rampart Road, its yard for the trunks in the west, that
// for the boards in the east; the camp and the shops face it across Timber Road.
export const FLOOR=.24
// The hall along x: `bays` of `bay` metres, open at both ends.
export const HALL={x:-884,z:-1096,bays:8,bay:6,wide:16.4,post:5.4}
export const LEFT=HALL.x-HALL.bays*HALL.bay/2,RIGHT=HALL.x+HALL.bays*HALL.bay/2
// The saw stands in the hall; the carriage runs west of it and past it, and the
// boards leave to the east. All of it on the line z=LINE.
export const LINE=HALL.z+2.4,SAW_AT=HALL.x-3
// They leave beside the rails, on the side to which the saw drops them.
export const BELT={from:SAW_AT+3.6,to:RIGHT+11,y:.96,z:LINE-.72}
export const CRANE={x:-951,z:-1097,high:15.5,reach:25}
export const SILO_AT={x:-868,z:-1119}
export const BURNER_AT={x:-918,z:-1142}
export const POND={x:-982,z:-1097,rx:12.5,rz:15}
export const GATE={x:-884,z:-1017}
// Piles of trunks: rows of the yard, the logs lie along x.
export const PILES=[[-1156,7],[-1147,7],[-1056,4],[-1047,5],[-1038,5]].flatMap(([z,n])=>Array.from({length:n},(_,i)=>({x:-992+i*6.9+(i>1?5:0)+(i>4?7:0),z})))
export const CAMP_FIRE={x:-958,z:-978}
export const SIREN={x:-742,z:-994,high:9.4}
export const TOWER={x:-890,z:-1330,y:58,deck:15.4}
