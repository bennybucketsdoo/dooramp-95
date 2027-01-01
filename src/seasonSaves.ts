import { teams } from './fixture.ts'
import { captainBio, clubRoster, cutPlayer, draftPlayer, draftUntilTurn, pickTeam } from './franchise.ts'
import { benIndex, lineupVersion, restoreLineup, validLineup } from './game/roster.ts'
import { advance, fixtureCourt, fixtureSeed, upgradeSchedule, nextGame, nextYear, simulateNext, validSeason } from './season.ts'
import { exchange } from './trades.ts'
import { gameDay, preferredStarters } from './gameDay.ts'
import { forfeitTeam, healthReport } from './health.ts'
import type { MatchInjury } from './injury.ts'
import { BRET_GOLD, FREDDIE, LEGACY_GOLD } from './preset.ts'
import type { Season, SeasonSettings } from './season.ts'
import type { Pair, Tactic, TeamId } from './shared.ts'
import { matchSettings, plans } from './ui/settings.ts'
import type { Preferences } from './ui/settings.ts'

// One entry per slot. A damaged or unavailable slot must not prevent opening the others.
export const winterdomeKey='dooramp95.winterdome.v1'
export const slotKey=(slot:number)=>'dooramp95.season.v1.'+slot
type Save={season:Season;lineup:Pair<number>;tactic:Tactic;benBenchSlot?:0|1}
type StoragePort=Pick<Storage,'getItem'|'setItem'>
function storage(){
  try{return globalThis.localStorage}catch{return undefined}
}
export class SeasonBook {
  private disk?:StoragePort
  private titleWon=false
  get winterdomeUnlocked(){return this.titleWon}

  // Keep the reward across slots and overwrites. Older saves can prove a
  // championship either in the current bracket or in a previous year.
  private checkTitle(s:Season){
    if(this.titleWon||!s.franchise)return
    if(s.champion!==s.team&&!s.franchise.history.some(year=>year.champion===s.team))return
    this.titleWon=true
    try{this.disk?.setItem(winterdomeKey,'1')}catch{ /* Still unlocked this session. */ }
  }
  private files:(Save|null)[]=[null,null,null]
  slot=0
  saved=true
  draft={team:0,quarter:120,difficulty:'pro' as Season['difficulty']}
  // The in-progress match keeps its original fixture even on a postgame review.
  active?:{season:Season;prefs:Preferences;away:boolean}
  constructor(disk:StoragePort|undefined=storage()){
    this.disk=disk
    this.saved=!!disk
    try{this.titleWon=disk?.getItem(winterdomeKey)==='1'}catch{ /* Check readable slots below. */ }
    for(let i=0;i<this.files.length;i++){
      let raw:string|null
      try{raw=disk?.getItem(slotKey(i))??null}catch{this.saved=false;continue}
      if(!raw)continue
      try{
        // Names are both values (drafts, trades, injuries) and object keys
        // (careers). Update the exact serialized ID before validating a slot.
        const f=JSON.parse(raw.replaceAll(JSON.stringify(LEGACY_GOLD),JSON.stringify(BRET_GOLD)))
        if(validSeason(f?.season)&&plans.includes(f.tactic)){
          const {team,franchise}=f.season,club=teams[team]
          const roster=franchise?clubRoster(franchise,team):undefined
          // The second starter is reserved until the first draft pick.
          if(!validLineup(club,f.lineup,roster)&&!(roster?.length===1&&Array.isArray(f.lineup)&&
            f.lineup.length===2&&f.lineup[0]===0&&f.lineup[1]===1))continue
          if(!franchise)f.lineup=restoreLineup(club,f.lineup,f.lineupVersion)
          const ben=benIndex(club,roster)
          if((f.benBenchSlot!==0&&f.benBenchSlot!==1)||ben<0||f.lineup.includes(ben))delete f.benBenchSlot
          upgradeSchedule(f.season)
          this.files[i]=f
          this.checkTitle(f.season)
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
      this.disk.setItem(slotKey(this.slot),JSON.stringify({...f,lineupVersion}))
      this.saved=true
    }catch{this.saved=false}
    this.checkTitle(f.season)
  }
  start(season:Season){
    this.write({season,lineup:[0,1],tactic:'balanced'})
  }
  startNextYear(){
    const save=this.files[this.slot]!
    const season=nextYear(save.season),team=season.team
    const before=clubRoster(save.season.franchise!,team),after=clubRoster(season.franchise!,team)
    const lineup=save.lineup.map(i=>after.findIndex(b=>b[0]===before[i][0])) as Pair<number>
    for(const [slot,index] of lineup.entries())if(index<0)lineup[slot]=after.findIndex((_,i)=>!lineup.includes(i))
    // The default pair is the captain and first teammate. Start Freddie
    // there when he arrives, while preserving custom starters by name.
    if(after[1][0]===FREDDIE&&save.lineup[0]===0&&save.lineup[1]===1){
      lineup[0]=0
      lineup[1]=1
    }
    const ben=benIndex(teams[team],after)
    this.write({...save,season,lineup,benBenchSlot:ben<0||lineup.includes(ben)?undefined:save.benBenchSlot})
  }
  changeSettings({difficulty,quarter,overtime}:SeasonSettings){
    const save=this.files[this.slot]
    if(!save||!['rookie','pro','allstar'].includes(difficulty) ||
        ![quarter,overtime].every(t=>Number.isInteger(t)&&t>=5&&t<=600))return
    this.write({...save,season:{...save.season,difficulty,quarter,overtime}})
  }
  declineOffer(){
    const save=this.files[this.slot]
    if(!save?.season.franchise?.offer)return
    const season=structuredClone(save.season)
    delete season.franchise!.offer
    this.write({...save,season})
  }
  pick(name:string|null){
    const save=this.files[this.slot]!,season=structuredClone(save.season),f=season.franchise!
    if(pickTeam(f)!==season.team)throw Error('Wait for your pick')
    draftPlayer(f,name)
    draftUntilTurn(f,season.team,season.seed)
    this.write({...save,season})
  }
  cut(name:string){
    const save=this.files[this.slot]!,season=structuredClone(save.season),f=season.franchise!
    const team=season.team,before=clubRoster(f,team)
    cutPlayer(f,team,name)
    const after=clubRoster(f,team)
    const lineup=save.lineup.map(i=>after.findIndex(b=>b[0]===before[i][0])) as Pair<number>
    const missing=lineup.indexOf(-1)
    if(missing!==-1)lineup[missing]=after.findIndex((_,i)=>!lineup.includes(i))
    const ben=benIndex(teams[team],after)
    this.write({...save,season,lineup,benBenchSlot:ben<0||lineup.includes(ben)?undefined:save.benBenchSlot})
  }
  trade(other:number,give:string[],receive:string[]){
    const save=this.files[this.slot]!,season=structuredClone(save.season)
    const before=clubRoster(season.franchise!,season.team)
    exchange(season,other,give,receive)
    const roster=clubRoster(season.franchise!,season.team)
    const lineup=save.lineup.map(i=>roster.findIndex(b=>b[0]===before[i]?.[0])) as Pair<number>
    for(const [slot,id] of lineup.entries())if(id<0){
      const replacement=roster.findIndex(([n],i)=>receive.includes(n)&&!lineup.includes(i))
      const spare=roster.findIndex((_,i)=>!lineup.includes(i))
      lineup[slot]=replacement>=0?replacement:spare>=0?spare:1
    }
    const ben=benIndex(teams[season.team],roster)
    this.write({...save,season,lineup,benBenchSlot:ben<0||lineup.includes(ben)?undefined:save.benBenchSlot})
  }
  simulate(benny=false){
    const f=this.files[this.slot]!
    if(nextGame(f.season))this.write({...f,season:simulateNext(f.season,f.lineup,benny,f.benBenchSlot!=null)})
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
    const user=gameDay(season,prefs.home,lineup),cpu=gameDay(season,prefs.away)
    if(season.franchise){
      prefs.rosters=[user.roster,cpu.roster]
      prefs.captains=[captainBio(prefs.home,season.franchise)[0],captainBio(prefs.away,season.franchise)[0]]
    }
    prefs.labels=[]
    prefs.benBench=[{},{}]
    if(benBenchSlot!=null)prefs.benBench[0][prefs.home]=benBenchSlot
    prefs.lineups[0][prefs.home]=user.lineup
    prefs.lineups[1][prefs.away]=cpu.lineup
    prefs.tactics[0][prefs.home]=tactic
    prefs.tactics[1][prefs.away]='balanced'
    prefs.config={...prefs.config,mode:'league',quarter:season.quarter,
      overtime:season.overtime??prefs.config.overtime,difficulty:season.difficulty}
    this.active={season,prefs,away}
  }
  saveTeam(){
    const {prefs}=this.active!
    const save=this.files[this.slot]!,{franchise}=save.season,team=prefs.home
    let lineup:Pair<number>=[...prefs.lineups[0][team]]
    let benBenchSlot:0|1|undefined=prefs.benBench[0][team]
    if(franchise&&prefs.rosters){
      const full=clubRoster(franchise,team),roster=prefs.rosters[0]
      lineup=preferredStarters(full,roster,save.lineup,lineup)
      if(benIndex(teams[team],roster)<0)benBenchSlot=save.benBenchSlot
      else if(lineup.includes(benIndex(teams[team],full)))benBenchSlot=undefined
    }
    this.write({...save,lineup,tactic:prefs.tactics[0][team],benBenchSlot})
  }
  setup(){
    const {season,prefs,away}=this.active!
    const game=nextGame(season)!
    if(forfeitTeam(season,game)!=null)throw new RangeError('A team cannot field two players')
    const seed=fixtureSeed(season,game)
    const limited=[prefs.home,prefs.away].map(id=>healthReport(season,id).filter(i=>!i.games).map(i=>i.name))
    return {...matchSettings(prefs),humans:1 as const,seed,court:fixtureCourt(game),road:away,
      injuries:!!season.franchise,limited}
  }
  // Record from the match checkpoint so reopening the result cannot advance twice.
  record(score:Pair<number>,winner:TeamId|null,playedInjuries?:MatchInjury[],forfeit?:TeamId){
    const {season,prefs,away}=this.active!
    const playedForfeit=forfeit==null?undefined:forfeit===0?prefs.home:prefs.away
    const next=winner==null?season:advance(season,away?[score[1],score[0]]:[...score],
      winner===0?prefs.home:prefs.away,{benny:prefs.benny,playedInjuries,playedForfeit})
    this.write({...this.files[this.slot]!,season:next})
  }
}
