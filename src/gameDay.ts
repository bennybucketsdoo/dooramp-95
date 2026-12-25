import { teams } from './fixture.ts'
import { clubRoster } from './franchise.ts'
import { bios, validLineup } from './game/roster.ts'
import { availableRoster } from './health.ts'
import type { Bio } from './preset.ts'
import type { Season } from './season.ts'
import type { Pair } from './shared.ts'

// Save slots refer to the full club. Reserve both healthy starters before
// filling a vacancy so a replacement never displaces the other starter.
export function projectStarters(full:Bio[],roster:Bio[],preferred:Pair<number>):Pair<number>{
  const pair=preferred.map(i=>roster.findIndex(b=>b[0]===full[i]?.[0])) as Pair<number>
  // If both starters are out, tie their replacements to roster order so
  // swapping two reserves still works after closing the lineup editor.
  if(pair[0]<0&&pair[1]<0)return preferred[0]<preferred[1]?[0,1]:[1,0]
  for(const [slot,id] of pair.entries()){
    if(id<0)pair[slot]=roster.findIndex((_,i)=>!pair.includes(i))
  }
  return pair
}

export function gameDay(s:Season,team:number,lineup:Pair<number>=[0,1]){
  const club=teams[team]
  if(!s.franchise)return {roster:bios(club),lineup:[...lineup] as Pair<number>}
  const full=clubRoster(s.franchise,team),roster=availableRoster(s,team)
  // A forfeit can leave the opponent's sheet short while the manager edits
  // their own lineup. No match will launch with this placeholder pair.
  if(roster.length<2)return {roster,lineup:[0,1] as Pair<number>}
  const preferred:Pair<number>=validLineup(club,lineup,full)?lineup:[0,1]
  return {roster,lineup:projectStarters(full,roster,preferred)}
}

// The editor also saves when only a tactic changes. Keep each absent
// starter's place whenever that still reproduces the manager's selection.
export function preferredStarters(full:Bio[],roster:Bio[],previous:Pair<number>,chosen:Pair<number>){
  const day=projectStarters(full,roster,previous)
  const selected=chosen.map(i=>full.findIndex(b=>b[0]===roster[i]?.[0])) as Pair<number>
  const preferred=chosen.map((i,slot)=>{
    const prior=day.indexOf(i)
    return prior<0?selected[slot]:previous[prior]
  }) as Pair<number>
  if(!preferred.includes(-1)&&projectStarters(full,roster,preferred).every((id,i)=>id===chosen[i]))return preferred
  return selected.includes(-1)?previous:selected
}
