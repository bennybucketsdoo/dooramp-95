import type { App } from '../app.ts'
import { teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { clubs, createSeason, nextGame } from '../season.ts'
import { badge } from './badges.ts'
import { homes } from './brand.ts'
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
  if(page==='seasonSetup')return drawSeasonSetup(v,draft.team,draft.quarter,draft.difficulty)
  const season=book.current!
  if(page==='seasonHub')return drawSeasonHub(v,season,slot)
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
  print(c,sim?message:'YOUR PREVIOUS SEASON WILL BE LOST.',320,263,1.62,P.ice,'center',454)
  button(v,0,'CANCEL',94,303,218,42)
  button(v,1,sim?'SIMULATE':'REPLACE',328,303,218,42)
}
export function returnToSeason(app:App){
  const v=app.v,book=v.seasons
  book.active=undefined
  // Returning from a live match also rebuilds the menu's back path.
  app.root('home')
  v.layer.row=homes.indexOf('SEASON MODE')
  app.go('seasonSlots',book.slot)
  app.go('seasonHub',book.current!.champion!=null?3:0)
}
function startSeason(app:App){
  const book=app.v.seasons,d=book.draft
  book.start(createSeason(d.team,Math.floor(Math.random()*0x100000000),d.quarter,d.difficulty))
  returnToSeason(app)
}
function simulate(app:App){
  const book=app.v.seasons
  book.simulate(app.v.prefs.benny)
  app.back()
  const v=app.v
  v.layer.tab=0;v.layer.newsPage=0
  v.layer.row=book.current!.champion!=null?3:1
  if(v.prefs.ndlNews)app.go('paper',0,0,'simulation')
}

export function seasonNav(app:App,key:Nav){
  const v=app.v,l=v.layer,book=v.seasons,d=book.draft
  const ok=key==='ok'||key==='start',side=key==='left'||key==='right',tab=key==='next'||key==='prev'
  const vertical=key==='up'||key==='down',delta=key==='up'||key==='left'||key==='prev'?-1:1
  if(key==='back'){app.back();return}
  if(l.page==='seasonSlots'){
    if(vertical||side||tab)l.row=(l.row+delta+3)%3
    if(!ok&&key!=='extra')return
    book.slot=l.row
    if(book.current&&ok){returnToSeason(app);return}
    d.team=clubs().includes(v.prefs.home)?v.prefs.home:clubs()[0]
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
      if(l.row===0)d.team=cycle(clubs(),d.team,delta)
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
      else startSeason(app)
    }
    return
  }
  const s=book.current!
  if(side||tab){l.tab=(l.tab+delta+4)%4;l.newsPage=0}
  if(key==='extra')l.newsPage=((l.newsPage??0)+1)%hubPages(s,l.tab)
  if(vertical&&s.champion==null)l.row=(l.row+delta+4)%4
  if(!ok)return
  if(l.row===3||s.champion!=null){app.back();return}
  if(l.row===1){app.go('seasonConfirm',0,0,'simulate');return}
  book.prepare(v.prefs)
  if(l.row===2)app.go('lineup')
  else app.newGame()
}
