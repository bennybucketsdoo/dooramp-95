import { extraProfiles } from '../extras.ts'
import { BRET_GOLD, COURT, FREDDIE, MYSTERY_PLAYER, TIMING } from '../preset.ts'
import type { Bio } from '../preset.ts'
import { rookieSpecialty } from '../rookies.ts'
import type { Player } from '../shared.ts'
import type { Game } from './model.ts'

// Key by roster identity. A lineup swap, substitution, or mirror matchup
// must never change a player's specialty.
export const specialties={
  shooter:['Shooter','Steadier hand shots while moving or under pressure.'],
  kicker:['Kicker','More time to kick low passes and better aim on foot strikes.'],
  spens:['Spens','A quicker leg release with less timing error.'],
  anchor:['Anchor','Longer blocks and a quicker recovery between steals.'],
  playmaker:['Playmaker','Less sideways drift on the run and better passing leads.'],
  aerial:['Header','More accurate headers on the rise or on the way down.'],
} as const
export type Specialty=keyof typeof specialties
export const assignments:Record<string,Specialty>={
  'Adam Swartzfager':'shooter','Ben Martinsen':'spens','Clark Sheffield':'anchor',
  'Jaxon Gladhart':'playmaker','Frank Patrone':'anchor',
  'Finn Anderegg':'aerial','Eros Mejia':'aerial','Ben Hoag':'kicker','Jameson Bench':'anchor',
  'Ashton Anderegg':'playmaker','Eli Huntsman':'playmaker','Jack Baker':'anchor','Daniel Hassan':'shooter',
  'David Anderegg':'kicker','Devin Murray':'anchor','Zachary Armijo':'spens','Aiden Shipp':'kicker',
  'Grant Bowers':'aerial','Isaac Cameron':'playmaker','Archer Rugh':'spens','Isaac Solomon':'shooter',
  'Orion Anderegg':'aerial','Cooper Armijo':'kicker','Owen Buckwalter':'shooter',
  'Owen Simmons':'playmaker','Liam Cook':'anchor','Max Goodman':'spens',
  'Marcus Lopez':'shooter','Bernardo Lopez':'playmaker','Pedro Martinez':'aerial',
  'Dan Johnson':'anchor','Denize Rodrigez':'spens','Ben Quadernos':'kicker',
  'Henry Richeston':'anchor','Tony Johnston':'shooter','Joseph Garig':'playmaker',
  'Nate Clackston':'kicker','Mack Diaz':'anchor','Richard Long':'aerial',
  'Benson Macklemore':'shooter','Rodrick Hemsworth':'aerial',
  'Alwick Inglewood':'playmaker','Marcus Eubanc':'aerial','Arnold Smitts':'anchor',
  'Kenny Smith':'kicker','Thannagon Inglewood':'spens','Carter Thompson':'shooter',
  'Tyler Thueson':'anchor',
  'Dakary Simons':'aerial','Markus Johnson':'playmaker','Zach Collier':'shooter',
  'Max Culligan':'anchor','Langston Crawford':'kicker','Isaac Smith':'spens',
  'Doofus Kruckbuckles':'anchor','John Spuns':'playmaker','David Dooey':'shooter',
  [MYSTERY_PLAYER]:'aerial',
  'Creighton Strong':'aerial','Tim Spens':'spens','Tim Daley':'playmaker',
  'John Spens':'spens',[BRET_GOLD]:'anchor','Joey Anderson':'shooter',
  'Tyler Herd':'playmaker',
  'Markus Smith':'shooter','Mack Seymour':'aerial','Arthur Moore':'anchor',
  'Ricky Berg':'playmaker','Thomas White':'spens','Thomas Black':'anchor',
  'Asher Pickins':'playmaker','Max Turner':'kicker',
  'Tony Patchouli':'shooter','Justin Barrington':'playmaker','Arthur Barrington':'aerial',
  'Clint Roughwood':'anchor','John Leon':'kicker','Parker Spens':'spens','Malaki Jackson':'aerial',
}
export const specialty=(p:Pick<Player,'name'|'rookie'>)=>p.name===FREDDIE?'shooter':p.rookie?.specialty??assignments[p.name]??extraProfiles.get(p.name)?.specialty
export const bioSpecialty=(bio:Bio)=>bio[12]==null?specialty({name:bio[0]}):rookieSpecialty(bio[12])

export const scoopTicks=(p:Player)=>specialty(p)==='spens'?7:TIMING.scoopTicks

// Only a defender close to the shooter and between the shooter and goal
// can crowd the release. Physical blocks are still resolved independently.
export function pressure(g:Game,p:Player){
  const dx=-p.p.x,dy=COURT.goalY-p.p.y,d=Math.hypot(dx,dy)||1
  let best=0
  for(const q of g.players){
    if(!q.active || q.team===p.team || g.freeze.includes(q.id))continue
    const x=q.p.x-p.p.x,y=q.p.y-p.p.y
    const along=(x*dx+y*dy)/d,across=Math.abs(x*dy-y*dx)/d
    if(along<0 || along>3.6 || across>1.9)continue
    const height=Math.max(0,1-Math.max(0,p.p.z-q.p.z-.45)*.32)
    const close=Math.min(1,(3.6-along)/1.9)*(1-across/1.9)
    const contest=q.pose==='block'||q.pose==='steal'?1:.66
    best=Math.max(best,close*height*contest*(.7+.03*q.defense))
  }
  return best
}
