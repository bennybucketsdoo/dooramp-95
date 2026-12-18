import type { Player, Team } from '../shared.ts'

export interface Look {
  skin:string
  hair:string
  cut:'short'|'tousled'|'crop'|'fringe'|'swept'
  glasses?:'wire'|'dark'
  hat?:'propeller'
}

// Keep styling out of the simulation. Slots and display names for clubs
// can change, so match by the immutable club logo and the player's name.
const mice:Partial<Record<string,Look>>={
  'Ben Martinsen':   {skin:'#e4ab80',hair:'#332126',cut:'short',glasses:'wire',hat:'propeller'},
  'Adam Swartzfager':{skin:'#dfa58b',hair:'#4c3029',cut:'tousled'},
  'Clark Sheffield': {skin:'#f0b995',hair:'#925032',cut:'crop'},
  'Jaxon Gladhart':  {skin:'#d69a78',hair:'#271e24',cut:'fringe',glasses:'dark'},
  'Frank Patrone':   {skin:'#d79868',hair:'#e6ad50',cut:'swept'},
}
export function appearance(p:Pick<Player,'name'>,team:Pick<Team,'logo'>):Look|undefined {
  return team.logo==='mice'?mice[p.name]:undefined
}
