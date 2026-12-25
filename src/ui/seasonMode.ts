import type { App } from '../app.ts'
import { teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { clubRoster, finalSeason, franchiseClubs } from '../franchise.ts'
import { availableRoster, forfeitTeam } from '../health.ts'
import { createFranchise, nextGame, seasonClubs, standings } from '../season.ts'
import { quarterLengths } from '../seasonSaves.ts'
import { FREDDIE, HZ } from '../preset.ts'
import { tradeOpen } from '../trades.ts'
import { drawTrades, openTrades, tradeNav } from './trades.ts'
import { badge } from './badges.ts'
import { homes } from './brand.ts'
import { draftNav, drawDraft, drawExtras, extrasNav, selectedBio } from './draft.ts'
import { drawDraftStage } from './draftStage.ts'
import type { Nav } from './input.ts'
import { button } from './menu.ts'
import { P, box, chevron, clockText, dim, panel, print } from './pixel.ts'
import { area } from './view.ts'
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
  if(page==='seasonStage')return drawDraftStage(v)
  if(page==='seasonDraft')return drawDraft(v)
  if(page==='seasonHub')return drawSeasonHub(v,season,slot)
  const parent=v.stack.at(-2)!
  if(note==='length'){
    drawSeasonHub({...v,layer:parent},season,slot)
    v.targets=[]
    const c=v.ctx
    dim(c,.76)
    panel(c,80,116,480,248,P.navy,P.edge)
    box(c,85,121,470,38,P.steel)
    print(c,'Quarter length',320,132,2.4,P.yellow,'center',438,true,true)
    print(c,'Applies to future games in this save.',320,175,1.78,P.white,'center',440)
    panel(c,172,204,296,52,P.night)
    print(c,clockText(v.layer.tab*HZ),320,216,3.2,P.mint,'center',170,true)
    for(const dir of [-1,1]){
      chevron(c,320+dir*121,229,dir,P.yellow,9)
      area(v,-1,dir<0?172:320,204,148,52,dir<0?'left':'right')
    }
    print(c,'Left / Right to adjust',320,268,1.5,P.ice,'center',436)
    button(v,0,'Cancel',103,300,210,43)
    button(v,1,'Save',326,300,210,43)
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
  book.start(createFranchise(d.team,Math.floor(Math.random()*0x100000000),d.quarter,d.difficulty))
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
      if(l.row===1)d.quarter=cycle(quarterLengths,d.quarter,delta)
      if(l.row===2)d.difficulty=cycle(['rookie','pro','allstar'] as const,d.difficulty,delta)
    }
    return
  }
  if(l.page==='seasonConfirm'){
    if(l.note==='length'){
      if(side||tab)l.tab=cycle(quarterLengths,l.tab,delta)
      if(vertical)l.row=1-l.row
      if(ok){
        if(l.row)book.changeQuarter(l.tab)
        app.back()
        if(l.row)app.notify(book.saved?'QUARTER LENGTH SAVED':'SESSION ONLY')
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
  if(l.row===5){app.go('seasonConfirm',1,s.quarter,'length');return}
  if(s.franchise&&s.champion!=null&&l.row===0){app.go('seasonConfirm',0,0,'year');return}
  if(l.row===3||s.champion!=null){app.back();return}
  if(l.row===1||l.row===0&&forfeit!=null){app.go('seasonConfirm',0,0,'simulate');return}
  if(short)return
  book.prepare(v.prefs)
  if(l.row===2)app.go('lineup')
  else app.newGame()
}
