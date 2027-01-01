import type { App } from '../app.ts'
import { teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { clubRoster, finalSeason, franchiseClubs } from '../franchise.ts'
import { availableRoster, forfeitTeam } from '../health.ts'
import { createFranchise, nextGame, seasonClubs, standings } from '../season.ts'
import { quarters, overtimes } from '../online/protocol.ts'
import { FREDDIE, HZ } from '../preset.ts'
import { tradeOpen } from '../trades.ts'
import { drawTrades, openTrades, tradeNav } from './trades.ts'
import { badge } from './badges.ts'
import { homes } from './brand.ts'
import { draftNav, drawDraft, drawExtras, extrasNav, selectedBio } from './draft.ts'
import { drawDraftStage } from './draftStage.ts'
import type { Nav } from './input.ts'
import { button, row } from './menu.ts'
import { P, box, clockText, dim, panel, print } from './pixel.ts'
import { drawSeasonHub, hubPages, levels } from './seasonHub.ts'
import { drawSeasonSetup, drawSeasonSlots } from './seasonStart.ts'
import { cycle } from './settings.ts'
import type { View } from './view.ts'

export function drawSeasonMode(v:View){
  const book=v.seasons,{draft,slot}=book
  const {page,note}=v.layer
  if(page==='seasonSlots')return drawSeasonSlots(v,book.slots,book.saved)
  if(page==='seasonExtras')return drawExtras(v)
  if(page==='seasonSetup')return drawSeasonSetup(v,draft.team,draft.quarter,draft.difficulty)
  const season=book.current!
  if(page==='seasonTrade')return drawTrades(v)
  if(page==='seasonStage')return drawDraftStage(v)
  if(page==='seasonDraft')return drawDraft(v)
  if(page==='seasonHub')return drawSeasonHub(v,season,slot)
  const parent=v.stack.at(-2)!
  if(note==='settings'){
    drawSeasonHub({...v,layer:parent},season,slot)
    v.targets=[]
    const c=v.ctx,settings=v.layer.seasonSettings!
    dim(c,.76)
    panel(c,72,79,496,322,P.navy,P.edge)
    box(c,77,84,486,42,P.steel)
    print(c,'Franchise settings',96,96,2.45,P.yellow,'left',334,true,true)
    print(c,'Slot 0'+(slot+1),544,99,1.85,P.white,'right',100,true)
    print(c,'Changes apply to future games in this save.',320,138,1.62,P.ice,'center',448)
    row(v,0,'CPU difficulty',levels[settings.difficulty],90,163,460,43)
    row(v,1,'Quarter length',clockText(settings.quarter*HZ),90,206,460,43)
    row(v,2,'Overtime length',clockText(settings.overtime*HZ),90,249,460,43)
    const hint=v.input.device==='touch'?'Tap the arrows to adjust':'↑ ↓  MOVE      ← →  CHANGE'
    print(c,hint,320,307,1.55,P.ice,'center',444)
    button(v,4,'Cancel',90,337,224,46)
    button(v,3,'Save',326,337,224,46)
    return
  }
  if(note==='draft'||note==='cut'||note==='pass'||note==='year'){
    const f=season.franchise!,year=note==='year',pass=note==='pass',cut=note==='cut'
    if(year)drawSeasonHub({...v,layer:parent},season,slot)
    else drawDraft(v,parent)
    v.targets=[]
    const c=v.ctx
    dim(c,.76)
    panel(c,72,111,496,256,P.navy,P.edge)
    box(c,77,116,486,40,P.steel)
    const title=year?'Start Year '+(f.year+1)+'?':pass?'Pass on pick '+(f.picks.length+1)+'?':
      cut?'Release player?':'Confirm draft pick'
    print(c,title,320,127,2.55,P.yellow,'center',451,true,true)
    badge(c,teams[season.team],320,194,1.16)
    const name=year||pass?teamLabel(teams[season.team]):selectedBio(v,parent)[0]
    print(c,name,320,230,2.32,P.white,'center',430,true,true)
    const message=year?'Freddie Johnson joins '+teamLabel(teams[standings(season).at(-1)!.team])+' for one year.':
      pass?'Give up this pick and leave all players available.':
      cut&&name===FREDDIE?'Freddie leaves now and returns to last place next year.':
      cut?'This player will leave the league.':'The CPU will draft until your next turn.'
    print(c,message,320,year?254:264,1.58,P.ice,'center',448)
    if(year){
      const leaving=clubRoster(f,season.team).filter(([n])=>finalSeason(f,n,season.team)||
        season.injuries?.some(i=>i.team===season.team&&i.name===n&&i.games==='career'))
      print(c,leaving.length?'Retiring   '+leaving.map(([n])=>n).join(', '):'Your returning players age one year.',
        320,277,1.53,leaving.length?P.yellow:P.ice,'center',447,true)
    }
    button(v,0,'Cancel',94,303,218,42)
    button(v,1,year?'Start Year':pass?'Pass':cut?'Release':'Draft',328,303,218,42)
    return
  }
  const sim=note==='simulate'
  if(sim)drawSeasonHub(v,season,slot)
  else drawSeasonSetup(v,draft.team,draft.quarter,draft.difficulty)
  v.targets=[]
  const c=v.ctx
  dim(c,.76)
  panel(c,72,111,496,256,P.navy,P.edge)
  box(c,77,116,486,40,P.steel)
  const game=nextGame(season)
  const forfeit=sim&&game&&season.franchise?forfeitTeam(season,game):undefined
  const title=forfeit!=null?(forfeit===season.team?'Forfeit this game?':'Accept forfeit win?'):
    sim?'SIMULATE GAME?':'REPLACE SLOT 0'+(slot+1)+'?'
  print(c,title,320,127,2.5,P.yellow,'center',454,true,true)
  const pair=sim&&game?[game.away,game.home]:[season.team,draft.team]
  const counts=forfeit!=null?pair.map(id=>availableRoster(season,id).length):undefined
  for(const [i,id] of pair.entries()){
    const x=199+242*i
    badge(c,teams[id],x,forfeit==null?199:187,forfeit==null?1.15:1.05)
    print(c,teamLabel(teams[id]),x,forfeit==null?233:215,1.85,P.white,'center',210,true)
    if(counts){
      const count=counts[i]
      print(c,count+' available',x,236,1.52,count<2?P.orange:P.mint,'center',210)
    }
  }
  print(c,sim?'AT':'→',320,191,2.1,P.ice,'center',50,true)
  const message=book.saved?'THE RESULT WILL COUNT AND AUTO-SAVE.':'THE RESULT COUNTS FOR THIS SESSION.'
  if(counts){
    const winner=pair.find(id=>id!==forfeit)!
    const reason=Math.max(...counts)>=2?'Two players required':counts[0]!==counts[1]?'More players available':
      game?.stage==='regular'?'Home team wins the tie':'Higher seed wins the tie'
    print(c,reason+'. '+teams[winner].short+' win 1-0 by forfeit.',320,260,1.62,P.white,'center',454)
    print(c,message,320,279,1.42,P.ice,'center',454)
  }else print(c,sim?message:'THE PREVIOUS SAVE IN THIS SLOT WILL BE LOST.',320,263,1.62,P.ice,'center',454)
  button(v,0,'CANCEL',94,303,218,42)
  button(v,1,forfeit!=null?'Confirm':sim?'SIMULATE':'REPLACE',328,303,218,42)
}
export function returnToSeason(app:App){
  const v=app.v,book=v.seasons
  book.active=undefined
  // Returning from a live match also rebuilds the menu's back path.
  app.root('home')
  v.layer.row=homes.indexOf('FRANCHISE MODE')
  app.go('seasonSlots',book.slot)
  const s=book.current!
  if(s.franchise&&s.franchise.phase!=='season')app.go('seasonDraft')
  else app.go('seasonHub',s.champion!=null&&!s.franchise?3:0)
}
function startSeason(app:App){
  const book=app.v.seasons,d=book.draft
  const season=createFranchise(d.team,Math.floor(Math.random()*0x100000000),d.quarter,d.difficulty)
  season.overtime=app.v.prefs.config.overtime
  book.start(season)
  returnToSeason(app)
}
function resolveDraft(app:App,note:string){
  const v=app.v,book=v.seasons
  const pick=book.current!.franchise!.picks.length
  if(note==='year')book.startNextYear()
  else if(note==='pass')book.pick(null)
  else{
    const name=selectedBio(v,v.stack.at(-2)!)[0]
    if(note==='cut')book.cut(name)
    else book.pick(name)
  }
  returnToSeason(app)
  if(note==='draft')app.go('seasonStage',0,0,String(pick))
  if(!book.saved)app.notify('STORAGE UNAVAILABLE • SESSION ONLY')
}
function simulate(app:App){
  const book=app.v.seasons
  book.simulate(app.v.prefs.benny)
  app.back()
  const v=app.v
  v.layer.tab=0;v.layer.newsPage=0
  const s=book.current!,next=nextGame(s)
  v.layer.row=s.champion!=null?(s.franchise?0:3):next&&forfeitTeam(s,next)!=null?0:1
  if(v.prefs.ndlNews)app.go('paper',0,0,'simulation')
}

export function seasonNav(app:App,key:Nav){
  const v=app.v,l=v.layer,book=v.seasons,d=book.draft
  const ok=key==='ok'||key==='start',side=key==='left'||key==='right',tab=key==='next'||key==='prev'
  const vertical=key==='up'||key==='down',delta=key==='up'||key==='left'||key==='prev'?-1:1
  if(l.page==='seasonStage'){
    if(ok||key==='back')app.back()
    return
  }
  if(l.page==='seasonTrade'){tradeNav(app,key);return}
  if((l.page==='seasonDraft'||l.page==='seasonHub')&&(key==='trade'||
      (l.page==='seasonDraft'?key==='prev'&&v.input.device==='pad':key==='view'||ok&&l.row===4))){
    const season=book.current!
    if(!season.franchise)return
    if(!tradeOpen(season)){app.notify('TRADES CLOSED DURING PLAYOFFS');return}
    const ids=seasonClubs(season),offset=l.page==='seasonHub'&&l.tab===5?l.newsPage??0:0
    const other=offset?ids[(ids.indexOf(season.team)+offset)%ids.length]:undefined
    if(l.page==='seasonDraft'&&l.tab===2)l.row=0
    openTrades(app,other)
    return
  }
  if(l.page==='seasonDraft'){draftNav(app,key);return}
  if(l.page==='seasonExtras'){extrasNav(app,key);return}
  if(key==='back'){app.back();return}
  if(l.page==='seasonSlots'){
    const extras=book.slots.length
    if(vertical||side||tab)l.row=(l.row+delta+extras+1)%(extras+1)
    if(l.row===extras){
      if(ok)app.go('seasonExtras')
      return
    }
    if(!ok&&key!=='extra')return
    book.slot=l.row
    if(book.current&&ok){returnToSeason(app);return}
    d.team=franchiseClubs().includes(v.prefs.home)?v.prefs.home:franchiseClubs()[0]
    d.quarter=v.prefs.config.quarter
    d.difficulty=v.prefs.config.difficulty
    app.go('seasonSetup')
    return
  }
  if(l.page==='seasonSetup'){
    if(vertical||tab)l.row=(l.row+delta+4)%4
    else if(l.row===3&&ok){
      if(book.current)app.go('seasonConfirm',0,0,'replace')
      else startSeason(app)
    }else if(side||ok){
      if(l.row===0)d.team=cycle(franchiseClubs(),d.team,delta)
      if(l.row===1)d.quarter=cycle(quarters,d.quarter,delta)
      if(l.row===2)d.difficulty=cycle(['rookie','pro','allstar'] as const,d.difficulty,delta)
    }
    return
  }
  if(l.page==='seasonConfirm'){
    if(l.note==='settings'){
      const settings=l.seasonSettings!
      if(vertical)l.row=(l.row+delta+5)%5
      else if(l.row>=3){
        if(side||tab)l.row=7-l.row
        else if(ok){
          if(l.row===3)book.changeSettings(settings)
          app.back()
          if(l.row===3)app.notify(book.saved?'SETTINGS SAVED':'SESSION ONLY')
        }
      }else if(side||tab||ok){
        if(l.row===0)settings.difficulty=cycle(['rookie','pro','allstar'] as const,settings.difficulty,delta)
        if(l.row===1)settings.quarter=cycle(quarters,settings.quarter,delta)
        if(l.row===2)settings.overtime=cycle(overtimes,settings.overtime,delta)
      }
      return
    }
    if(vertical||side||tab)l.row=1-l.row
    if(ok){
      if(!l.row)app.back()
      else if(l.note==='simulate')simulate(app)
      else if(l.note==='replace')startSeason(app)
      else resolveDraft(app,l.note)
    }
    return
  }
  const s=book.current!
  const tabs=s.franchise?6:4
  // Q and the bumpers browse rosters here. Arrow keys and the D-pad
  // still change tabs, and the original E / X shortcut still advances.
  if(l.tab===5&&(key==='prev'||(key==='next'&&v.input.device==='pad')||key==='extra')){
    const count=hubPages(s,l.tab)
    l.newsPage=((l.newsPage??0)+count+(key==='prev'?-1:1))%count
    return
  }
  if(side||tab){l.tab=(l.tab+delta+tabs)%tabs;l.newsPage=0}
  if(key==='extra')l.newsPage=((l.newsPage??0)+1)%hubPages(s,l.tab)
  const game=nextGame(s),forfeit=game&&forfeitTeam(s,game)
  const short=forfeit!=null&&availableRoster(s,s.team).length<2
  if(vertical){
    const actions=s.champion!=null?s.franchise?[0,4,5,3]:[3]:tradeOpen(s)?[0,1,2,4,5,3]:[0,1,2,5,3]
    l.row=cycle(actions.filter(id=>!(id===1&&forfeit!=null||id===2&&short)),l.row,delta)
  }
  if(!ok)return
  if(l.row===5){
    app.go('seasonConfirm',0,0,'settings')
    v.layer.seasonSettings={difficulty:s.difficulty,quarter:s.quarter,overtime:s.overtime??v.prefs.config.overtime}
    return
  }
  if(s.franchise&&s.champion!=null&&l.row===0){app.go('seasonConfirm',0,0,'year');return}
  if(l.row===3||s.champion!=null){app.back();return}
  if(l.row===1||l.row===0&&forfeit!=null){app.go('seasonConfirm',0,0,'simulate');return}
  if(short)return
  book.prepare(v.prefs)
  if(l.row===2)app.go('lineup')
  else app.newGame()
}
