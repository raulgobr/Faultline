import {readFileSync} from 'node:fs'
import {unpackPeople} from '../../src/render/people-file.js'

// The people of the game as the renderer gets them: people.json as parsed and
// people.bin unpacked.
export const folder=new URL('../../src/assets/',import.meta.url)
export const people=JSON.parse(readFileSync(new URL('people.json',folder),'utf8'))
export const packed=readFileSync(new URL('people.bin',folder))
export const data=new Uint8Array(await unpackPeople(people,packed))
