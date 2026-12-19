import type { Player, Team } from '../shared.ts'
import { ROSTER } from '../preset.ts'

export interface Look {
  skin:string
  hair:string
  cut:'short'|'tousled'|'crop'|'fringe'|'swept'
    |'curly'|'bangs'|'waves'|'side'|'shag'|'long'|'coils'|'bushy'|'mullet'|'brush'|'spikes'|'curtains'
    |'flow'|'bald'|'receding'|'bowl'
  accent?:'copper'|'zigzag'|'crown'|'fin'|'steps'|'slash'|'wick'|'tips'|'patch'|'cowlick'
  glasses?:'wire'|'dark'|'clear'|'black'|'round'|'sport'
  beard?:'salt'|'shadow'|'full'|'stubble'
  headband?:string
  wristband?:string
  necklace?:boolean
  build?:'small'|'heavy'|'extraHeavy'
  hat?:'propeller'|'durag'|'cap'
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
  'Cooper Armijo':   {skin:'#eab18b',hair:'#382729',cut:'side',build:'extraHeavy'},

  'Owen Buckwalter': {skin:'#e4a47a',hair:'#804327',cut:'shag'},
  'Owen Simmons':    {skin:'#efb991',hair:'#bb7440',cut:'crop',build:'small'},
  'Liam Cook':       {skin:'#e6a982',hair:'#b97e43',cut:'spikes'},
  'Max Goodman':     {skin:'#ecb391',hair:'#634128',cut:'waves'},

  'Marcus Lopez':      {skin:'#b57350',hair:'#33222a',cut:'waves',accent:'copper'},
  'Bernardo Lopez':    {skin:'#e3a277',hair:'#563126',cut:'brush',accent:'copper'},
  'Pedro Martinez':    {skin:'#844933',hair:'#623729',cut:'curly',headband:'#15dcca'},
  'Dan Johnson':       {skin:'#f0bfa2',hair:'#c29357',cut:'side',wristband:'#ffffff'},
  'Denize Rodrigez':   {skin:'#a96649',hair:'#211923',cut:'fringe',accent:'zigzag'},

  'Henry Richeston':   {skin:'#80462f',hair:'#2c1e24',cut:'coils',accent:'crown'},
  'Tony Johnston':     {skin:'#d99568',hair:'#38272d',cut:'swept',accent:'fin'},
  'Joseph Garig':      {skin:'#f0ba98',hair:'#743e2a',cut:'crop',glasses:'wire'},
  'Nate Clackston':    {skin:'#aa6647',hair:'#e2ae59',cut:'fringe',accent:'steps'},
  'Mack Diaz':         {skin:'#cd815c',hair:'#211d28',cut:'short',accent:'slash'},
  'Richard Long':      {skin:'#e4aa7c',hair:'#c48b4a',cut:'long'},

  'Alwick Inglewood':  {skin:'#854c39',hair:'#3a2224',cut:'brush',accent:'wick'},
  'Marcus Eubanc':     {skin:'#f4c1a3',hair:'#a64a2c',cut:'waves'},
  'Wyatt Thorn':       {skin:'#b77653',hair:'#30242a',cut:'spikes',accent:'tips'},
  'Finn Patch':        {skin:'#d79062',hair:'#643726',cut:'crop',accent:'patch'},
  'Cole Mullberry':    {skin:'#713e32',hair:'#532553',cut:'curly'},

  'Dakary Simmons':    {skin:'#c5865e',hair:'#c59152',cut:'curly',headband:'#62dc45'},
  'Chase Clover':      {skin:'#edb597',hair:'#8c472c',cut:'swept',wristband:'#37dc66'},
  'Jett Clover':       {skin:'#ac6641',hair:'#191b29',cut:'spikes',wristband:'#37dc66'},
  'Blake Reed':        {skin:'#784333',hair:'#382425',cut:'coils',accent:'tips'},

  'Doofus Kruckbuckle':{skin:'#e2a37b',hair:'#bf5d2d',cut:'tousled',accent:'cowlick',glasses:'round'},
  'Casey Watson':      {skin:'#ffdac2',hair:'#f3cf75',cut:'flow'},
  'Milo Ryder':        {skin:'#a36346',hair:'#39232c',cut:'mullet',glasses:'sport'},
  'Axel Buckett':      {skin:'#f2bf9b',hair:'#e9b860',cut:'bowl',headband:'#448cfa'},

  'Creighton Strong':  {skin:'#efb590',hair:'#26212a',cut:'short',hat:'durag'},
  'Tim Spens':         {skin:'#ecb192',hair:'#35242a',cut:'side',beard:'full'},
  'Tim Daley':         {skin:'#ecb28c',hair:'#91432a',cut:'bald',glasses:'wire',beard:'full'},
  'John Spens':        {skin:'#e8ac8b',hair:'#987761',cut:'receding',beard:'stubble'},
  'Brett Gold':        {skin:'#de9f7d',hair:'#584037',cut:'short',hat:'cap',glasses:'black',beard:'stubble'},
  'Joey Anderson':     {skin:'#e5a47e',hair:'#84543b',cut:'swept'},
  'Jordan Nelson':     {skin:'#efba91',hair:'#cfaa68',cut:'side'},
}
export function appearance(p:Pick<Player,'name'>,team:Pick<Team,'logo'>):Look|undefined {
  const look=looks[p.name]
  return look&&ROSTER[team.logo]?.some(bio=>bio[0]===p.name)?look:undefined
}
