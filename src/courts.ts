import type { Team } from './shared.ts'

// Stable names keep saved choices and match footage independent of menu order.
export const courtIds=['mice','bdt','cutters','sewer','river','vatos','mill','christmas',
  'titans','graveyard','alley','sharks','farm','junkyard','school','hills','winterdome'] as const
export type Court=typeof courtIds[number]
export const courtChoices=['home','away','random',...courtIds] as const
export type CourtChoice=typeof courtChoices[number]

export const courts={
  mice:    {name:'The Mouse House',club:'mice',light:'Summer sun'},
  bdt:     {name:'The Backyard',club:'bdt',light:'Overcast'},
  cutters: {name:'The Old Yard',club:'scooters',light:'Early autumn'},
  sewer:   {name:'The Sewer',club:'fredholers',light:'Underground'},
  river:   {name:"King's Landing",club:'kings',light:'Riverside'},
  vatos:   {name:'El Patio',club:'vatos',light:'Sunset'},
  mill:    {name:'The Lumber Mill',club:'hoppers',light:'Old mill'},
  christmas:{name:'Christmas Court',club:'jackracker',light:'Snowfall'},
  titans:  {name:'The Summit',club:'titans',light:'Snowbound'},
  graveyard:{name:'The Graveyard',club:'reapers',light:'Moonlight'},
  alley:   {name:'The Bowling Alley',club:'bobblers',light:'Neon'},
  sharks:  {name:'The Shark Tank',club:'sharks',light:'Underwater'},
  farm:    {name:'The Berry Farm',club:'berries',light:'Sundown'},
  junkyard:{name:'The Junkyard',club:'kruck',light:'Twilight'},
  school:  {name:'Midville Elementary',club:'stallions',light:'Recess'},
  hills:   {name:'Pine Hollow',club:'bobcats',light:'Morning mist'},
  winterdome:{name:'Winterdome',club:null,light:'Grand Finals'},
} as const

export function teamCourt(team:Team):Court {
  const club=team.logo==='mice25'?'mice':team.logo
  return courtIds.find(id=>courts[id].club===club)??'mice'
}

export function previewCourt(choice:CourtChoice,home:Team,away:Team):Court|'random' {
  return choice==='home'?teamCourt(home):choice==='away'?teamCourt(away):choice
}

const standardCourts=courtIds.filter(id=>id!=='winterdome')
export const quickCourts=(unlocked:boolean):readonly Court[]=>unlocked?courtIds:standardCourts

// Roll once before starting a match. Venue selection never advances game RNG.
export function selectCourt(choice:CourtChoice,home:Team,away:Team,roll=Math.random,available:readonly Court[]=courtIds):Court {
  const id=previewCourt(choice,home,away)
  if(id==='random')return available[Math.floor(roll()*available.length)]
  return available.includes(id)?id:teamCourt(home)
}
