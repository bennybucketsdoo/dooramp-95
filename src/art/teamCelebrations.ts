import type { Team } from '../shared.ts'

// Key by badge so a Franchise trade or rename never changes the home tradition.
export const teamCelebrations=[
  ['summit','SUMMIT SLAM','titans'],
  ['crown','CROWN LIFT','kings'],
  ['bdt','BACKYARD BEAT','bdt'],
  ['freak','HORN HOP','fredholers'],
  ['reap','GRAVE RISE','reapers'],
  ['sleigh','SLEIGH RIDE','jackracker'],
  ['chomp','DOUBLE CHOMP','sharks'],
  ['harvest','BERRY TOSS','berries'],
  ['hop','TUCK HOP','hoppers'],
  ['scoot','KICK & COAST','scooters'],
  ['gallop','REAR & GALLOP','stallions'],
  ['claws','CROSSED CLAWS','bobcats'],
] as const satisfies readonly [string,string,Team['logo']][]

export type TeamMove=typeof teamCelebrations[number][0]
const byLogo=new Map<Team['logo'],TeamMove>(teamCelebrations.map(([kind,,logo])=>[logo,kind]))
const routines=new Set<string>(byLogo.values())
export const teamCelebration=(team:Team)=>byLogo.get(team.logo)
export const groupMove=(kind:string):kind is TeamMove=>routines.has(kind)
