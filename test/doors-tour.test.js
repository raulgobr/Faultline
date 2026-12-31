import test from 'node:test'
import assert from 'node:assert/strict'
import {tour} from './helpers/tour.js'

// In from the street, up all the stairs, onto the roof, into a room on the way
// down and out again: a house of three by four bays with the stairs turned
// round, a block of flats with a column in the wide opening of a room, and an
// office tower with a tree in front of the entrance.
const WALKS=[[105,4],[85,7],[17,16]]

for(const [index,floors] of WALKS)test(`somebody walks through all of building ${index} and out again`,()=>{
  const walk=tour(index)
  assert.equal(walk.stuck,null)
  assert.ok(walk.floors>=floors,`only ${walk.floors} storeys up`)
  assert.ok(walk.roof,'he was not on the roof')
  assert.ok(walk.room,'he saw no room')
})
