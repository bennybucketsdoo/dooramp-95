import type { Player, Team } from '../shared.ts'
import { ROSTER } from '../preset.ts'

export interface Look {
  skin:string
  hair:string
  cut:'short'|'tousled'|'crop'|'fringe'|'swept'
    |'curly'|'bangs'|'waves'|'side'|'shag'|'long'|'coils'|'bushy'|'mullet'|'brush'|'spikes'|'curtains'
  glasses?:'wire'|'dark'|'clear'
  beard?:'salt'|'shadow'
  necklace?:boolean
  build?:'small'|'heavy'|'extraHeavy'
  hat?:'propeller'
}

// Returning players keep their artwork across seasons, lineup changes,
// team renames and substitutions. These overrides never enter the simulation.
const looks:Partial<Record<string,Look>>={
  'Ben Martinsen':   {skin:'#e4ab80',hair:'#332126',cut:'short',glasses:'wire',hat:'propeller'},
  'Adam Swartzfager':{skin:'#dfa58b',hair:'#4c3029',cut:'tousled'},
  'Clark Sheffield': {skin:'#f0b995',hair:'#925032',cut:'crop'},
  'Jaxon Gladhart':  {skin:'#d69a78',hair:'#271e24',cut:'fringe',glasses:'dark'},
  'Frank Patrone':   {skin:'#d79868',hair:'#e6ad50',cut:'swept'},

  'Finn Anderegg':   {skin:'#edb590',hair:'#65402d',cut:'bangs'},
  'Eros Mejia':      {skin:'#ac684d',hair:'#211e29',cut:'waves'},
  'Ben Hoag':        {skin:'#efb396',hair:'#b3572d',cut:'curly'},
  'Jameson Bench':   {skin:'#eab08a',hair:'#493026',cut:'curly'},

  'Ashton Anderegg': {skin:'#e9aa85',hair:'#4f3329',cut:'side'},
  'Eli Huntsman':    {skin:'#efba95',hair:'#b2773b',cut:'shag'},
  'Jack Baker':      {skin:'#f0ac91',hair:'#aa5226',cut:'long'},
  'Daniel Hassan':   {skin:'#a75f42',hair:'#241d21',cut:'coils',glasses:'clear'},

  'David Anderegg':  {skin:'#e6a278',hair:'#714630',cut:'brush',beard:'salt'},
  'Devin Murray':    {skin:'#d89670',hair:'#272029',cut:'waves'},
  'Zachary Armijo':  {skin:'#c78665',hair:'#281e21',cut:'curly',beard:'shadow',necklace:true,build:'heavy'},
  'Aiden Shipp':     {skin:'#ebb18a',hair:'#946338',cut:'spikes'},

  'Grant Bowers':    {skin:'#d69a73',hair:'#332327',cut:'side'},
  'Isaac Cameron':   {skin:'#e8af8a',hair:'#815139',cut:'brush'},
  'Archer Rugh':     {skin:'#efb58f',hair:'#694022',cut:'bushy'},
  'Isaac Solomon':   {skin:'#d2936e',hair:'#382127',cut:'mullet',necklace:true},

  'Orion Anderegg':  {skin:'#f1b298',hair:'#70462f',cut:'curtains',build:'small'},
  'Copper Armijo':   {skin:'#eab18b',hair:'#382729',cut:'side',build:'extraHeavy'},

  'Owen Buckwalter': {skin:'#e4a47a',hair:'#804327',cut:'shag'},
  'Owen Simmons':    {skin:'#efb991',hair:'#bb7440',cut:'crop',build:'small'},
  'Liam Cook':       {skin:'#e6a982',hair:'#b97e43',cut:'spikes'},
  'Max Goodman':     {skin:'#ecb391',hair:'#634128',cut:'waves'},
}
export function appearance(p:Pick<Player,'name'>,team:Pick<Team,'logo'>):Look|undefined {
  const look=looks[p.name]
  return look&&ROSTER[team.logo]?.some(bio=>bio[0]===p.name)?look:undefined
}
