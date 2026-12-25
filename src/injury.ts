import { random } from './game/model.ts'

const minor=['sore ankle','bruised knee','tight calf'] as const
const moderate=['sprained ankle','strained calf','sprained wrist'] as const
const major=['torn knee ligament','torn hamstring','fractured wrist'] as const
const career=['severe knee injury','severe back injury'] as const
export type InjuryKind=(typeof minor|typeof moderate|typeof major|typeof career)[number]
// Zero denotes a knock. The player can finish the game and is limited
// for their next appearance. Positive values count full games missed.
export type MatchInjury={name:string;team:number;kind:InjuryKind;games:number|'season'|'career'}

export function validDuration(kind:InjuryKind,games:MatchInjury['games']){
  const allowed:readonly string[]=games==='career'?career:games==='season'?major:
    games===0?minor:Number.isInteger(games)&&games>=1&&games<=3?moderate:[]
  return allowed.includes(kind)
}

export function rollInjury(stream:{rng:number},name:string,team:number):MatchInjury {
  const roll=random(stream)
  // Of all injuries, 1.5% end the season and 0.25% end a career.
  const kinds=roll<.65?minor:roll<.9825?moderate:roll<.9975?major:career
  const kind=kinds[Math.floor(random(stream)*kinds.length)]
  const games=kinds===minor?0:kinds===major?'season':kinds===career?'career':1+Math.floor(random(stream)*3)
  return {name,team,kind,games}
}
