import { COURT, TIMING } from '../preset.ts'
import type { Player } from '../shared.ts'
import type { Game } from './model.ts'

// Key by roster identity. A lineup swap, substitution, or mirror matchup
// must never change a player's specialty.
export const specialties={
  shooter:['Shooter','Steadier hand shots while moving or under pressure.'],
  kicker:['Kicker','A wider window on low passes and better drop-kick aim.'],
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
  'Dan Johnson':'anchor','Denize Rodrigez':'spens',
  'Henry Richeston':'anchor','Tony Johnston':'shooter','Joseph Garig':'playmaker',
  'Nate Clackston':'kicker','Mack Diaz':'anchor','Richard Long':'aerial',
  'Alwick Inglewood':'playmaker','Marcus Eubanc':'aerial','Wyatt Thorn':'anchor',
  'Finn Patch':'kicker','Cole Mullberry':'shooter',
  'Dakary Simmons':'aerial','Chase Clover':'kicker','Jett Clover':'spens',
  'Blake Reed':'anchor',
  'Doofus Kruckbuckle':'anchor','Casey Watson':'playmaker','Milo Ryder':'shooter',
  'Axel Buckett':'aerial',
  'Creighton Strong':'aerial','Tim Spens':'spens','Tim Daley':'playmaker',
  'John Spens':'spens','Brett Gold':'anchor','Joey Anderson':'shooter',
  'Jordan Nelson':'playmaker',
}
export const specialty=(p:Pick<Player,'name'>)=>assignments[p.name]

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
