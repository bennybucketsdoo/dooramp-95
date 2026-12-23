import { teamCourt } from './courts.ts'
import { teams } from './fixture.ts'
import { benIndex, startingPair, validLineup } from './game/roster.ts'
import { advance, nextGame, simulateNext, validSeason } from './season.ts'
import type { Season } from './season.ts'
import type { Pair, Tactic, TeamId } from './shared.ts'
import { matchSettings, plans } from './ui/settings.ts'
import type { Preferences } from './ui/settings.ts'

// One entry per slot. A damaged or unavailable slot must not prevent opening the others.
export const slotKey=(slot:number)=>'dooramp95.season.v1.'+slot
type Save={season:Season;lineup:Pair<number>;tactic:Tactic;benBenchSlot?:0|1}
type StoragePort=Pick<Storage,'getItem'|'setItem'>
function storage(){
  try{return globalThis.localStorage}catch{return undefined}
}
export class SeasonBook {
  private disk?:StoragePort
  private files:(Save|null)[]=[null,null,null]
  slot=0
  saved=true
  draft={team:0,quarter:120,difficulty:'pro' as Season['difficulty']}
  // The in-progress match keeps its original fixture even on a postgame review.
  active?:{season:Season;prefs:Preferences;away:boolean}
  constructor(disk:StoragePort|undefined=storage()){
    this.disk=disk
    this.saved=!!disk
    for(let i=0;i<this.files.length;i++){
      let raw:string|null
      try{raw=disk?.getItem(slotKey(i))??null}catch{this.saved=false;continue}
      if(!raw)continue
      try{
        const f=JSON.parse(raw)
        if(validSeason(f?.season)&&validLineup(teams[f.season.team],f.lineup)&&plans.includes(f.tactic)){
          const ben=benIndex(teams[f.season.team])
          if((f.benBenchSlot!==0&&f.benBenchSlot!==1)||ben<0||f.lineup.includes(ben))delete f.benBenchSlot
          this.files[i]=f
        }
      }catch{ /* Ignore invalid data until this slot is explicitly reused. */ }
    }
  }
  get slots(){return this.files.map(f=>f?.season??null)}
  get current(){return this.files[this.slot]?.season}
  private write(f:Save){
    this.files[this.slot]=f
    try{
      if(!this.disk)throw Error('No storage')
      this.disk.setItem(slotKey(this.slot),JSON.stringify(f))
      this.saved=true
    }catch{this.saved=false}
  }
  start(season:Season){
    this.write({season,lineup:[0,1],tactic:'balanced'})
  }
  simulate(benny=false){
    const f=this.files[this.slot]!
    const lineup=startingPair(teams[f.season.team],f.lineup,benny&&f.benBenchSlot==null)
    if(nextGame(f.season))this.write({...f,season:simulateNext(f.season,lineup)})
  }
  prepare(base:Preferences){
    const {season,lineup,tactic,benBenchSlot}=this.files[this.slot]!
    const game=nextGame(season)!
    const away=game.away===season.team
    // Input, subs and CPU logic use seat 0 for P1. The venue and the saved
    // score use the schedule's home/away order, even on a road trip.
    const prefs=structuredClone(base)
    prefs.home=season.team
    prefs.away=away?game.home:game.away
    prefs.labels=[]
    prefs.benBench=[{},{}]
    if(benBenchSlot!=null)prefs.benBench[0][prefs.home]=benBenchSlot
    prefs.lineups[0][prefs.home]=[...lineup]
    prefs.lineups[1][prefs.away]=[0,1]
    prefs.tactics[0][prefs.home]=tactic
    prefs.tactics[1][prefs.away]='balanced'
    prefs.config={...prefs.config,mode:'league',quarter:season.quarter,difficulty:season.difficulty}
    this.active={season,prefs,away}
  }
  saveTeam(){
    const {prefs}=this.active!
    this.write({season:this.current!,lineup:[...prefs.lineups[0][prefs.home]],tactic:prefs.tactics[0][prefs.home],
      benBenchSlot:prefs.benBench[0][prefs.home]})
  }
  setup(){
    const {season,prefs,away}=this.active!
    const game=nextGame(season)!
    const seed=(season.seed+Math.imul(season.games.indexOf(game)+1,2654435761))>>>0
    return {...matchSettings(prefs),humans:1 as const,seed,court:teamCourt(teams[game.home]),road:away}
  }
  // Record from the match checkpoint so reopening the result cannot advance twice.
  record(score:Pair<number>,winner:TeamId|null){
    const {season,prefs,away}=this.active!
    const next=winner==null?season:advance(season,away?[score[1],score[0]]:[...score],winner===0?prefs.home:prefs.away)
    this.write({...this.files[this.slot]!,season:next})
  }
}
