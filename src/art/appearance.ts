import { extraProfiles } from '../extras.ts'
import type { Player, Team } from '../shared.ts'
import { BRET_GOLD, FREDDIE, MYSTERY_PLAYER, ROSTER } from '../preset.ts'

export interface Look {
  skin:string
  hair:string
  cut:'short'|'tousled'|'crop'|'fringe'|'swept'|'slick'|'parted'
    |'curly'|'bangs'|'waves'|'side'|'shag'|'long'|'coils'|'bushy'|'mullet'|'brush'|'spikes'|'curtains'
    |'flow'|'bald'|'receding'|'bowl'|'feathered'|'curlyFade'
  accent?:'copper'|'zigzag'|'crown'|'fin'|'steps'|'slash'|'wick'|'tips'|'patch'|'cowlick'|'silver'|'split'
  glasses?:'wire'|'dark'|'clear'|'black'|'round'|'sport'
  beard?:'salt'|'shadow'|'full'|'stubble'|'horseshoe'|'moustache'
  brows?:'angled'
  smile?:'slight'|'easy'|'wide'|'tongue'|'grin'
  highHairline?:boolean
  headband?:string
  wristband?:string
  necklace?:boolean
  build?:'small'|'heavy'|'extraHeavy'
  hat?:'propeller'|'durag'|'cap'|'coonskin'
  wolf?:boolean
  senior?:boolean
  bloodiedHands?:boolean
  mask?:boolean
}

export const tallHead=(look?:Look)=>!!(look?.hat||look?.wolf)

// Returning players keep their artwork across seasons, lineup changes,
// team renames and substitutions. These overrides never enter the simulation.
const looks:Partial<Record<string,Look>>={
  [FREDDIE]:{skin:'#99502e',hair:'#211824',cut:'curlyFade',headband:'#ffcf3d',wristband:'#ffcf3d',smile:'grin'},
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
  'Ben Quadernos':     {skin:'#ce885e',hair:'#241923',cut:'tousled',headband:'#f6eee4',wristband:'#15dcca'},

  'Henry Richeston':   {skin:'#80462f',hair:'#2c1e24',cut:'coils',accent:'crown'},
  'Tony Johnston':     {skin:'#d99568',hair:'#38272d',cut:'swept',accent:'fin'},
  'Joseph Garig':      {skin:'#f0ba98',hair:'#743e2a',cut:'crop',glasses:'wire'},
  'Nate Clackston':    {skin:'#aa6647',hair:'#e2ae59',cut:'fringe',accent:'steps'},
  'Mack Diaz':         {skin:'#cd815c',hair:'#211d28',cut:'short',accent:'slash'},
  'Richard Long':      {skin:'#e4aa7c',hair:'#c48b4a',cut:'long'},
  'Benson Macklemore': {skin:'#dc9b70',hair:'#663a28',cut:'brush',wristband:'#58ecf5'},
  'Rodrick Hemsworth': {skin:'#96583a',hair:'#241923',cut:'curly',headband:'#fff9df'},

  'Alwick Inglewood':  {skin:'#854c39',hair:'#3a2224',cut:'brush',accent:'wick'},
  'Marcus Eubanc':     {skin:'#f4c1a3',hair:'#a64a2c',cut:'waves'},
  'Arnold Smitts':     {skin:'#b77653',hair:'#30242a',cut:'spikes',accent:'tips'},
  'Kenny Smith':       {skin:'#d79062',hair:'#643726',cut:'crop',wristband:'#f5a3d8'},
  'Thannagon Inglewood':{skin:'#713e32',hair:'#532553',cut:'curly'},
  'Carter Thompson':   {skin:'#efb47f',hair:'#a56232',cut:'swept',headband:'#f5a3d8'},
  'Tyler Thueson':     {skin:'#ca8752',hair:'#663a28',cut:'tousled',wristband:'#ffffff'},

  'Dakary Simons':     {skin:'#c5865e',hair:'#c59152',cut:'curly',headband:'#62dc45'},
  'Markus Johnson':    {skin:'#edb597',hair:'#8c472c',cut:'swept',wristband:'#37dc66'},
  'Zach Collier':      {skin:'#ac6641',hair:'#191b29',cut:'spikes',headband:'#ffffff'},
  'Max Culligan':      {skin:'#784333',hair:'#382425',cut:'coils',accent:'tips'},
  'Langston Crawford': {skin:'#efb47f',hair:'#bf813c',cut:'brush',wristband:'#ffffff'},
  'Isaac Smith':       {skin:'#c88b64',hair:'#663a28',cut:'fringe',accent:'slash'},

  'Doofus Kruckbuckles':{skin:'#e2a37b',hair:'#bf5d2d',cut:'tousled',accent:'cowlick',glasses:'round'},
  'John Spuns':        {skin:'#ffdac2',hair:'#f3cf75',cut:'flow'},
  'David Dooey':       {skin:'#a36346',hair:'#39232c',cut:'mullet',glasses:'sport'},
  [MYSTERY_PLAYER]:    {skin:'#252337',hair:'#0a0918',cut:'short',mask:true},

  'Creighton Strong':  {skin:'#efb590',hair:'#26212a',cut:'short',hat:'durag'},
  'Tim Spens':         {skin:'#ecb192',hair:'#35242a',cut:'side',beard:'full'},
  'Tim Daley':         {skin:'#ecb28c',hair:'#91432a',cut:'bald',glasses:'wire',beard:'full'},
  'John Spens':        {skin:'#e8ac8b',hair:'#987761',cut:'receding',beard:'stubble'},
  [BRET_GOLD]:         {skin:'#de9f7d',hair:'#584037',cut:'short',hat:'cap',glasses:'black',beard:'stubble'},
  'Joey Anderson':     {skin:'#e5a47e',hair:'#84543b',cut:'swept'},
  'Tyler Herd':        {skin:'#e5a58c',hair:'#332523',cut:'slick',beard:'full',build:'heavy'},

  'Markus Smith':      {skin:'#a56542',hair:'#241923',cut:'coils',headband:'#ffac38'},
  'Mack Seymour':      {skin:'#e8ab78',hair:'#a56232',cut:'swept',accent:'tips'},
  'Arthur Moore':      {skin:'#714235',hair:'#241923',cut:'waves',wristband:'#ffac38'},
  'Ricky Berg':        {skin:'#efba8e',hair:'#663a28',cut:'spikes'},
  'Thomas White':      {skin:'#d6996b',hair:'#663a28',cut:'curly',headband:'#fff6df'},
  'Thomas Black':      {skin:'#ad6d49',hair:'#241923',cut:'brush',glasses:'sport'},
  'Asher Pickins':     {skin:'#f5c198',hair:'#a56232',cut:'shag'},
  'Max Turner':        {skin:'#c58259',hair:'#663a28',cut:'crop',accent:'steps'},

  'Tony Patchouli':    {skin:'#ce855b',hair:'#241923',cut:'curly',headband:'#f68d40'},
  'Justin Barrington': {skin:'#ebae7d',hair:'#663a28',cut:'swept',accent:'copper'},
  'Arthur Barrington': {skin:'#df9a69',hair:'#663a28',cut:'crop',accent:'copper'},
  'Clint Roughwood':   {skin:'#b9714e',hair:'#a56232',cut:'mullet',beard:'stubble'},
  'John Leon':         {skin:'#834632',hair:'#241923',cut:'waves',wristband:'#f68d40'},
  'Parker Spens':      {skin:'#f0b889',hair:'#a56232',cut:'tousled',accent:'cowlick'},
  'Malaki Jackson':    {skin:'#63382e',hair:'#241923',cut:'coils',headband:'#fff4d6'},
}
for(const {bio,look} of extraProfiles.values())looks[bio[0]]??={...look,skin:bio[10],hair:bio[11]}

export function appearance(p:Pick<Player,'name'|'rookie'>,team:Pick<Team,'logo'|'draftedNames'>):Look|undefined {
  const look=p.rookie?.look??looks[p.name]
  const member=team.draftedNames?.includes(p.name)??ROSTER[team.logo]?.some(bio=>bio[0]===p.name)
  return member?look:undefined
}
