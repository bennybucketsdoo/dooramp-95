import { random } from './game/model.ts'
import { FREDDIE, MYSTERY_PLAYER, playerSeedName, type Bio } from './preset.ts'
import type { Stamina } from './shared.ts'

// Year is a player's current season on a roster. An absent record means
// their first season, including the current year when loading an older save.
export type Career={year:number;prime:number;last:number}

// Roll once at the end of the debut season. Trading or promoting a player
// cannot change the result, nor can changing the order of the roster.
export function secondSeason(key:string,seed:number):Career{
  const stream={rng:seed^0x414745}
  for(const ch of playerSeedName(key))stream.rng=Math.imul(stream.rng^ch.charCodeAt(0),16777619)
  const prime=3+Math.floor(random(stream)*3)
  return {year:2,prime,last:prime+4+Math.floor(random(stream)*3)}
}

export function validCareer(c:Career,year:number){
  return !!c&&Number.isInteger(c.prime)&&c.prime>=3&&c.prime<=5&&
    Number.isInteger(c.last)&&c.last>=c.prime+4&&c.last<=c.prime+6&&
    Number.isInteger(c.year)&&c.year>=2&&c.year<=year&&c.year<=c.last
}

export function decline(bio:Bio,years:number):Bio{
  if(years<=0||bio[0]===FREDDIE)return bio
  const row:Bio=[...bio],all=Math.max(0,years-2)
  for(const i of [2,3,4,5,6,7] as const)row[i]=Math.max(0,row[i]-(i<=3?years:all))
  row[8]=Math.max(1,row[8]-all) as Stamina
  return row
}

export function careerBio(bio:Bio,career?:Career):Bio{
  if(!career||career.year<=career.prime)return bio
  const years=career.year-career.prime
  if(bio[0]!==MYSTERY_PLAYER)return decline(bio,years)
  // Mickey's six hidden skills are rolled on game day. Carry his penalty
  // with the match setup so that saved replays use the same roll and age.
  const row:Bio=[...bio]
  row[13]=years
  return row
}
