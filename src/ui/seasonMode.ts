import type { App } from '../app.ts'
import { teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { franchiseClubs } from '../franchise.ts'
import { createFranchise, nextGame, seasonClubs } from '../season.ts'
import { tradeOpen } from '../trades.ts'
import { drawTrades, openTrades, tradeNav } from './trades.ts'
import { badge } from './badges.ts'
import { homes } from './brand.ts'
import { draftNav, drawDraft, drawExtras, extrasNav, selectedBio } from './draft.ts'
import type { Nav } from './input.ts'
import { button } from './menu.ts'
import { P, box, dim, panel, print } from './pixel.ts'
import { drawSeasonHub, hubPages } from './seasonHub.ts'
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
  if(page==='seasonDraft')return drawDraft(v)
  if(page==='seasonHub')return drawSeasonHub(v,season,slot)
  const parent=v.stack.at(-2)!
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
    const message=year?'Keep your roster and bring in a new draft class.':
      pass?'Give up this pick and leave all players available.':
      cut?'This player will leave the league.':'The CPU will draft until your next turn.'
    print(c,message,320,264,1.58,P.ice,'center',448)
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
  print(c,sim?'SIMULATE GAME?':'REPLACE SLOT 0'+(slot+1)+'?',320,127,2.5,P.yellow,'center',454,true,true)
  const game=nextGame(season)
  const pair=sim&&game?[game.away,game.home]:[season.team,draft.team]
  for(const [i,id] of pair.entries()){
    const x=199+242*i
    badge(c,teams[id],x,199,1.15)
    print(c,teamLabel(teams[id]),x,233,1.85,P.white,'center',210,true)
  }
  print(c,sim?'AT':'→',320,191,2.1,P.ice,'center',50,true)
  const message=book.saved?'THE RESULT WILL COUNT AND AUTO-SAVE.':'THE RESULT COUNTS FOR THIS SESSION.'
  print(c,sim?message:'THE PREVIOUS SAVE IN THIS SLOT WILL BE LOST.',320,263,1.62,P.ice,'center',454)
  button(v,0,'CANCEL',94,303,218,42)
  button(v,1,sim?'SIMULATE':'REPLACE',328,303,218,42)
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
  book.start(createFranchise(d.team,Math.floor(Math.random()*0x100000000),d.quarter,d.difficulty))
  returnToSeason(app)
}
function resolveDraft(app:App,note:string){
  const v=app.v,book=v.seasons
  if(note==='year')book.startNextYear()
  else if(note==='pass')book.pick(null)
  else{
    const name=selectedBio(v,v.stack.at(-2)!)[0]
    if(note==='cut')book.cut(name)
    else book.pick(name)
  }
  returnToSeason(app)
  if(!book.saved)app.notify('STORAGE UNAVAILABLE • SESSION ONLY')
}
function simulate(app:App){
  const book=app.v.seasons
  book.simulate(app.v.prefs.benny)
  app.back()
  const v=app.v
  v.layer.tab=0;v.layer.newsPage=0
  v.layer.row=book.current!.champion!=null?(book.current!.franchise?0:3):1
  if(v.prefs.ndlNews)app.go('paper',0,0,'simulation')
}

export function seasonNav(app:App,key:Nav){
  const v=app.v,l=v.layer,book=v.seasons,d=book.draft
  const ok=key==='ok'||key==='start',side=key==='left'||key==='right',tab=key==='next'||key==='prev'
  const vertical=key==='up'||key==='down',delta=key==='up'||key==='left'||key==='prev'?-1:1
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
      if(l.row===1)d.quarter=cycle([15,30,60,90,120,180,240,300],d.quarter,delta)
      if(l.row===2)d.difficulty=cycle(['rookie','pro','allstar'] as const,d.difficulty,delta)
    }
    return
  }
  if(l.page==='seasonConfirm'){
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
  if(vertical){
    const actions=s.champion!=null?s.franchise?[0,4,3]:[3]:tradeOpen(s)?[0,1,2,4,3]:[0,1,2,3]
    l.row=cycle(actions,l.row,delta)
  }
  if(!ok)return
  if(s.franchise&&s.champion!=null&&l.row===0){app.go('seasonConfirm',0,0,'year');return}
  if(l.row===3||s.champion!=null){app.back();return}
  if(l.row===1){app.go('seasonConfirm',0,0,'simulate');return}
  book.prepare(v.prefs)
  if(l.row===2)app.go('lineup')
  else app.newGame()
}
