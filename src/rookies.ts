import type { Look } from './art/appearance.ts'
import { random } from './game/model.ts'
import type { Specialty } from './game/specialties.ts'
import { overall } from './preset.ts'
import type { Bio } from './preset.ts'
import type { Signature } from './shared.ts'

const ranges=[
  [30,70],[40,75],[50,80],[55,85],[60,90],
  [65,95],[65,96],[65,97],[65,98],[70,100],
] as const
export function rookieRange(year:number):readonly [number,number] {
  return ranges[Math.min(year,ranges.length)-1]
}

// Only the parts are fixed. A club gets a complete new player at draft time.
const firstNames=`
  Aaron Abel Adam Adrian Aiden Alex Andre Andy Anton Archie Ari Arthur Ashton Austin Avery
  Beau Ben Blake Bo Bobby Bradley Brady Brandon Brett Brian Brody Bryce Byron
  Caleb Calvin Cam Carlos Carter Casey Cash Chad Chase Chris Cody Cole Colin Connor Corey Cruz
  Dale Damon Dan Danny Darius Dave Dean Devin Diego Dom Drew Duke Dylan
  Easton Eddie Eli Ellis Emmett Eric Evan Ezra Felix Finn Forrest Frank Fred
  Gabe Gavin George Gianni Grant Griffin Gus Hank Harry Harvey Hector Henry Holden Hugo
  Ian Isaac Isaiah Ivan Jack Jackson Jake James Jamie Jay Jett Joel Joey John Jonah Jordan Jose Jude Julian Kai
  Kellan Ken Kenny Kevin Kobe Kyle Lance Leo Levi Liam Lin Logan Luca Luis Luke
  Manny Marco Marcus Mario Mason Mathew Matt Max Micah Miguel Miles Milo Mitchell Mo
  Nate Neil Nico Noah Nolan Omar Oscar Otis Owen Pablo Parker Pat Paul Peter Phil Quinn
  Ralph Ramon Randy Ray Reed Reese Remy Rex Ricky Riley Rob Roman Ronnie Roy Ruben Ryan
  Sam Saul Scott Sean Seth Shane Simon Skyler Spencer Stefan Steve
  Tanner Tate Theo Thomas Tim Toby Todd Tommy Tony Trent Troy Tucker Tyler
  Vaughn Victor Vince Wade Walter Wes Will Wyatt Xavier Zach Zane
`.trim().split(/\s+/)
const skinColors=['#ffdac2','#f3bf9c','#efaf83','#dc9769','#cf8054','#b87348',
  '#aa6142','#914f34','#814532','#6b382a','#57322a','#492923']
const hairColors=['#191b29','#261c22','#382325','#523124','#663a28','#8c472c','#a56631',
  '#c2834b','#cc9b69','#dfb358','#f3cf75','#f2dca9','#b94420','#b3b6c6']
const cuts:Look['cut'][]=['short','tousled','crop','fringe','swept','slick','parted','curly','bangs',
  'waves','side','shag','long','coils','bushy','mullet','brush','spikes','curtains','flow','bowl','feathered','curlyFade']
const bands=['#fc6a28','#ffdb52','#a6ef4f','#21ecbc','#f3f6ff','#46bbff','#db72ee','#232338']
const signatures:Signature[]=['windmill','scissor','arch','snap','glide']
const roles:Specialty[]=['shooter','kicker','spens','anchor','playmaker','aerial']
const pick=<T>(rng:{rng:number},items:readonly T[])=>items[Math.floor(random(rng)*items.length)]

// Keep the roll on the bio instead of registering a name globally. Two saves
// can have a Randy F. with different appearances and different specialties.
export type RookieProfile={look:Look;specialty:Specialty}
export const rookieSpecialty=(seed:number)=>roles[Math.floor(seed/4294967296*roles.length)]
export function rookieProfile(bio:Bio):RookieProfile {
  const seed=bio[12]!,rng={rng:seed}
  const look:Look={skin:bio[10],hair:bio[11],cut:pick(rng,cuts)}
  if(random(rng)<.24)look.headband=pick(rng,bands)
  if(random(rng)<.36)look.wristband=look.headband??pick(rng,bands)
  if(random(rng)<.16)look.glasses=pick(rng,['wire','black','sport','round'] as const)
  if(random(rng)<.18)look.beard=pick(rng,['shadow','stubble','moustache','full'] as const)
  if(random(rng)<.35)look.smile=pick(rng,['slight','easy','wide','grin'] as const)
  if(random(rng)<.15)look.build=pick(rng,['small','heavy'] as const)
  return {look,specialty:rookieSpecialty(seed)}
}

function rollSkills(bio:Bio,target:number,rng:{rng:number}){
  const skills=[2,3,4,5,6,7] as const
  // Roll the actual weighted stats for the chosen OVR, including both
  // endpoints. Keep stamina independent and never override displayed OVR.
  for(let attempt=0;attempt<128;attempt++){
    for(const i of skills)bio[i]=Math.max(1,Math.min(10,Math.round(target/10+random(rng)*5-2.5)))
    if(overall(bio)===target)return
  }
  // Every integer OVR can also be made using the two adjacent skill levels.
  // Try their 64 combinations to keep generation bounded for every seed.
  for(let mask=0;mask<64;mask++){
    for(const i of skills)bio[i]=Math.floor(target/10)+((mask>>(i-2))&1)
    if(overall(bio)===target)return
  }
  throw new RangeError('Unreachable rookie rating')
}

export function generateRookies(year:number,count:number,seed:number,used:ReadonlySet<string>):Bio[]{
  const [min,max]=rookieRange(year),rng={rng:Math.imul(year,0x9e3779b1)^Math.imul(seed,0x85ebca6b)}
  const result:Bio[]=[],taken=new Set(used)
  // Choose first names without replacement within a class. Walking all 26
  // initials from a random start also works when most names have been used.
  while(result.length<count){
    const before=result.length,names=firstNames.slice()
    while(names.length&&result.length<count){
      const index=Math.floor(random(rng)*names.length),first=names[index]
      names[index]=names[names.length-1]
      names.pop()
      const start=Math.floor(random(rng)*26)
      for(let n=0;n<26;n++){
        const name=first+' '+String.fromCharCode(65+(start+n)%26)+'.'
        if(taken.has(name))continue
        taken.add(name)
        const target=min+Math.floor(random(rng)*(max-min+1))
        const profileSeed=(Math.floor(random(rng)*4294967296)^0x27d4eb2d)>>>0
        const bio:Bio=[name,1+Math.floor(random(rng)*99),0,0,0,0,0,0,pick(rng,[1,2,3] as const),
          pick(rng,signatures),pick(rng,skinColors),pick(rng,hairColors),profileSeed]
        rollSkills(bio,target,rng)
        result.push(bio)
        break
      }
    }
    if(result.length===before)break
  }
  return result
}

export function validRookie(bio:Bio):boolean {
  const integer=(n:unknown,min:number,max:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max
  return Array.isArray(bio)&&bio.length===13&&typeof bio[0]==='string'&&/^[A-Z][a-z]{1,11} [A-Z]\.$/.test(bio[0])&&
    integer(bio[1],1,99)&&bio.slice(2,8).every(n=>integer(n,1,10))&&integer(bio[8],1,3)&&
    signatures.includes(bio[9])&&skinColors.includes(bio[10])&&hairColors.includes(bio[11])&&
    integer(bio[12],0,0xffffffff)&&overall(bio)>=ranges[0][0]
}
