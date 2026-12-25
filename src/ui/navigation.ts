import type { App } from '../app.ts'
import { command, preparePeriodSubs, queueBenRule, requiresBenWarning } from '../game/flow.ts'
import { setGamePlan } from '../game/coach.ts'
import { assistKeys, preset, setAll, toggleAssist } from '../game/assists.ts'
import { benIndex } from '../game/roster.ts'
import type { TeamId } from '../shared.ts'
import { previewId } from './courtPicker.ts'
import { newsPages } from './updates.ts'
import { courtChoices, courtIds } from '../courts.ts'
import { teams } from '../fixture.ts'
import { rallyIndex } from '../practice/rally.ts'
import { actions, defaultKeys, reserved } from './input.ts'
import type { Nav } from './input.ts'
import { bennyTeam, cycle, lineupMembers, plans, starters, touchSizes } from './settings.ts'
import { cameras, moments } from './crowdCam.ts'
import { hustlePlays, stepHustle } from '../game/hustleReels.ts'
import { showcase } from './showcase.ts'
import { homes } from './brand.ts'
import { options, selectedTeam, teamName, teamPrefs } from './menu.ts'
import { returnToSeason, seasonNav } from './seasonMode.ts'
import { choices } from './overlay.ts'
import { guideDevice } from './guide.ts'

export function bind(app:App,key:string|number) {
  const v=app.v,{tab,row}=v.layer,b=v.prefs.bindings
  if(key==='Escape' || key===9){v.binding=false;return}
  function swap<T>(table:T[],k:T){
    const dup=table.indexOf(k)
    if(dup!==-1) table[dup]=table[row]
    table[row]=k
  }
  if(tab===2){
    if(typeof key!=='number' || key<0 || key===8 || key===16){app.notify('PRESS A GAMEPAD BUTTON');return}
    swap(b.pad,key)
  } else if(typeof key==='string' && (key==='Delete' || /^Mouse[0-4]$/.test(key))){
    const button=key==='Delete'?-1:Number(key.slice(5))
    if(button>=0)for(const buttons of b.mouse){
      const previous=buttons.indexOf(button)
      if(previous>=0)buttons[previous]=-1
    }
    b.mouse[tab][row]=button
  } else {
    if(typeof key!=='string' || reserved.includes(key)){app.notify('RESERVED    CHOOSE ANOTHER KEY');return}
    if(b.keys[tab===0?1:0].includes(key)){app.notify('IN USE BY THE OTHER PLAYER');return}
    swap(b.keys[tab],key)
  }
  v.binding=false;v.input.clear();v.tipUntil=0;app.persist();app.sound.cue('confirm')
}
function adjust(app:App,d:number) {
  const v=app.v,l=v.layer,p=v.prefs,c=p.config
  if(l.page==='matchup'){
    switch(l.row){
      case 0: p.home=cycle(teams.map((_,i)=>i),p.home,d);break
      case 1: p.away=cycle(teams.map((_,i)=>i),p.away,d);break
      case 2: c.mode=c.mode==='league'?'classic':'league';break
      case 3: c.difficulty=cycle(['rookie','pro','allstar'] as const,c.difficulty,d);break
      case 4: v.humans=cycle([1,2,0] as const,v.humans,d);break
    }
  }else if(l.page==='assists'){
    if(l.row===0)setAll(c,preset(c)!=='ASSISTED')
    else toggleAssist(c,assistKeys[l.row-1])
  }else{
    switch(l.row){
      case 0: c.quarter=cycle([15,30,60,90,120,180,240,300],c.quarter,d);break
      case 1: c.overtime=cycle([10,15,30,45,60,90,120,180],c.overtime,d);break
      case 2: setAll(c,preset(c)!=='ASSISTED');break
      case 3: c.buffer=cycle([6,12,20,24,30,36],c.buffer,d);break
      case 4: p.training=!p.training;break
      case 5:
        p.benny=!p.benny
        if(!v.lesson && v.stack.some(item=>item.page==='game')){
          queueBenRule(v.game,p.benny)
          if(v.seasons.active)v.seasons.active.prefs.benny=p.benny
        }
        break
      case 6: case 7: case 8: {
        const key=l.row===6?'ambience':l.row===7?'music':'effects'
        p[key]=Math.max(0,Math.min(1,Math.round((p[key]+d*.1)*10)/10))
        break
      }
      case 9: p.mute=!p.mute;break
      case 10: app.go('remap');return
      case 11: p.broadcast=!p.broadcast;break
      case 12: p.highlights=!p.highlights;break
      case 13: p.landing=!p.landing;break
      case 14: p.meter=!p.meter;break
      case 15: p.nameplates=!p.nameplates;break
      case 16: p.ndlNews=!p.ndlNews;break
      case 17:
        p.manualSwitch=!p.manualSwitch
        if(v.game.practice==null)v.game.setup.manualSwitch=p.manualSwitch
        if(v.seasons.active)v.seasons.active.prefs.manualSwitch=p.manualSwitch
        break
      case 18: p.touchSize=cycle([...touchSizes],p.touchSize,d);break
    }
    app.sound.set(p.music,p.effects,p.mute)
  }
  if(l.page!=='matchup' && v.game.practice!==rallyIndex){
    Object.assign(v.game.ref.config,{assisted:c.assisted,assists:c.assists,buffer:c.buffer})
  }
  app.persist()
}
function chooseStarter(app:App,confirmed=false) {
  const v=app.v, l=v.layer, p=teamPrefs(v), side=l.tab as TeamId
  const index=selectedTeam(v,side), members=lineupMembers(p,side), count=members.length
  if(l.row===count+1){app.openPlans(side);return}
  if(l.row===count+2){
    app.back()
    if(v.layer.page==='matchup')v.layer.row=5
    return
  }
  if(l.row===count){
    p.lineups[side][index]=[0,1]
    delete p.benBench[side][index]
    l.note='';app.saveTeam();return
  }
  if(l.note===''){l.note=String(l.row);return}
  const from=Number(l.note), to=l.row
  if(from===to){l.note='';return}
  const pair=starters(p,side)
  if(!pair.includes(from) && !pair.includes(to)){
    app.notify('CHOOSE A STARTER TO SWAP');return
  }
  const ben=benIndex(teams[index],members),slot=pair.indexOf(ben)
  for(const n of [0,1])pair[n]=pair[n]===from?to:pair[n]===to?from:pair[n]
  if(bennyTeam(p)!==side||pair.includes(ben))delete p.benBench[side][index]
  else if(slot===0||slot===1){
    if(!confirmed){app.go('benWarning');return}
    p.benBench[side][index]=slot
  }
  p.lineups[side][index]=pair
  l.note='';v.tipUntil=0;app.saveTeam()
}
function dialogAction(app:App,name:string){
  const v=app.v, l=v.layer,g=v.game,r=g.ref
  if(l.page==='result' && ['season','home','rematch'].includes(name) && app.openPaper(name))return
  switch(name){
    case 'back':app.back();break
    case 'cancel':l.note='';l.row=0;l.confirmBen=false;break
    case 'home':v.lesson=null;app.root('home');break
    case 'season':returnToSeason(app);break
    case 'rematch':app.newGame(g.setup.court);break
    case 'replay':app.manualReplay();break
    case 'guide':app.openGuide();break
    case 'stats':app.go('stats');break
    case 'plans':app.openPlans();break
    case 'options':app.go('options');break
    case 'quit':app.go('quit');break
    case 'timeout':app.timeout();break
    case 'throws':app.go('throws');break
    case 'quarter':
      if(command(g,{kind:'next'}))app.back()
      break
    case 'subs':
      if(r.phase==='period'){
        preparePeriodSubs(g)
        if(l.page==='interval')l.row=0
        app.go('sub')
      }else app.go('sub',0,g.setup.humans===1?0:r.possession)
      break
    case 'injury':
      if(command(g,{kind:'injury'})) app.go('sub')
      break
    case 'accept':case 'decline':
      if(command(g,{kind:name==='accept'?'next':'decline'}))app.root('game')
      break
    case 'retry':app.practice(g.practice!);break
    case 'lessons':app.root('home');app.go('lessons',g.practice??0);break
    default:
      if(name.startsWith('slot')){
        const id=Number(name.slice(4))
        if(l.page==='throws'){
          if(command(g,{kind:'shooter',player:id}))app.root('game')
        }else if(l.note===''){
          if(requiresBenWarning(g,id)){app.go('benWarning');return}
          l.note=String(id);l.row=0
        }else{
          const changed=command(g,{kind:'sub',out:Number(l.note),into:id,confirmBen:l.confirmBen})
          l.note='';l.row=changed?2:0;l.confirmBen=false
          if(changed)app.notify(g.players[id].name+' CHECKS IN',1300)
          else app.notify('PLAYER REQUIRED FOR CURRENT PLAY')
        }
      }
  }
}
function goHomeItem(app:App,row:number){
  const v=app.v
  if(row<2){v.humans=row===0?1:2;app.go('matchup',5)}
  if(row===2)app.go('lessons')
  if(row===3)app.go('chooser')
  if(row===4)app.go('seasonSlots',v.seasons.slot)
  if(row===5)app.go('controls')
  if(row===6)app.go('options')
}
export function navigate(app:App,key:Nav){
  const v=app.v,l=v.layer, page=l.page,g=v.game
  const delta=key==='left'||key==='prev'||key==='up'?-1:1
  const ok=key==='ok'||key==='start',side=key==='left'||key==='right'
  const tab=key==='next'||key==='prev'
  if(page==='benWarning'){
    if(side||tab||key==='up'||key==='down')l.row=1-l.row
    else if(ok||key==='back'){
      const confirm=ok&&l.row===1
      app.back()
      const parent=v.layer
      if(!confirm)parent.note=''
      else if(parent.page==='lineup')chooseStarter(app,true)
      else if(parent.page==='sub'){
        parent.note=choices(v)[parent.row][0].slice(4)
        parent.confirmBen=true;parent.row=0
      }
    }
    return
  }
  if(page==='paper'){
    if((side||tab||key==='extra')&&l.paperPages){
      l.newsPage=((l.newsPage??0)+l.paperPages+(key==='prev'||key==='left'?-1:1))%l.paperPages
      return
    }
    if(ok||key==='back'){
      app.back()
      if(l.note!=='simulation' && l.note!=='result')dialogAction(app,l.note)
    }
    return
  }
  if(page==='seasonSlots'||page==='seasonExtras'||page==='seasonSetup'||page==='seasonHub'||page==='seasonDraft'||page==='seasonStage'||page==='seasonTrade'||page==='seasonConfirm'){
    seasonNav(app,key);return
  }
  if(page==='interval'){
    if(key==='back'||key==='start'){app.go('pause');return}
    if(key==='view'){app.manualReplay();return}
    if(key==='extra'){dialogAction(app,'subs');return}
  }
  if(key==='back'){
    if((page==='sub'||page==='lineup') && l.note!==''){
      l.note='';v.tipUntil=0
      if(page==='sub'){l.row=0;l.confirmBen=false}
      return
    }
    if(page==='result'){
      dialogAction(app,v.seasons?.active?'season':'home')
      return
    }
    if(page==='throws' && v.stack.at(-2)?.page==='game') {
      v.stack.pop()
      app.go('pause')
      return
    }
    if(page!=='home') app.back()
    return
  }
  if(page==='rename'){
    if(ok){
      const label=v.editing.trim().slice(0,18)
      v.prefs.labels[l.tab]=label
      app.persist();app.back()
    }
    return
  }
  if(page==='home'&&key==='view'){app.go('news');return}
  if(page==='news'){
    const turn=tab||key==='up'||key==='down'
    if(ok||key==='view')l.tab=1-l.tab
    else if(!l.tab&&turn)l.newsPage=((l.newsPage??0)+delta+newsPages)%newsPages
    else if(side||turn)l.row=(l.row+delta+courtIds.length)%courtIds.length
    return
  }
  if(page==='crowd'){
    if(ok)l.paused=!l.paused
    else if(side||tab||key==='up'||key==='down'){
      if(side||tab)l.row=(l.row+delta+cameras.length)%cameras.length
      else l.tab=(l.tab+delta+moments.length)%moments.length
      l.elapsed=0;l.paused=false
    }
    return
  }
  if(page==='hustle'){
    if(ok)l.paused=!l.paused
    else if(side||tab){
      l.row=(l.row+delta+hustlePlays.length)%hustlePlays.length
      l.elapsed=0;l.paused=false
    }else if(key==='up'||key==='down'){
      l.elapsed=stepHustle(l.row,l.elapsed??0,delta);l.paused=true
    }
    return
  }
  if(page==='celebrations'){
    if(ok)l.paused=!l.paused
    else if(side||tab||key==='up'||key==='down'){
      l.row=(l.row+delta+showcase.length)%showcase.length
      l.elapsed=0;l.paused=false
    }
    return
  }
  if(page==='stats'){
    if(ok)app.back()
    else if(side||tab) l.tab=1-l.tab
    return
  }
  if(page==='plans'){
    if(ok){
      const t=l.tab as TeamId, choice=plans[l.row]
      teamPrefs(v).tactics[t][selectedTeam(v,t)]=choice
      if(v.stack.some(item=>item.page==='game'))setGamePlan(g,t,choice)
      app.back();app.saveTeam()
    }else if((side||tab)&&!v.seasons?.active){
      l.tab=1-l.tab
      l.row=plans.indexOf(v.prefs.tactics[l.tab][selectedTeam(v,l.tab)])
    }else if(key==='up'||key==='down')l.row=(l.row+delta+plans.length)%plans.length
    return
  }
  if(page==='controls'){
    const device=guideDevice(v)
    if(ok)app.go('remap',0,device===3?0:device)
    if(key==='prev'||key==='extra'){
      const devices=v.input.device==='touch'?['p1','p2','pad','']:['p1','p2','pad']
      l.note=devices[(device+1)%devices.length]
    }
    if(side||key==='next'||key==='up'||key==='down')l.tab=(l.tab+delta+5)%5
    return
  }
  if(page==='remap' && (tab||side)){l.tab=(l.tab+delta+3)%3;return}
  if(page==='sub' && (tab||side)){
    if(g.setup.humans===2 || g.setup.humans===0){l.tab=1-l.tab;l.note='';l.row=0;l.confirmBen=false}
    else app.notify('OPPONENT IS CPU CONTROLLED')
    return
  }
  if(page==='lineup'){
    const count=lineupMembers(teamPrefs(v),l.tab as TeamId).length+3
    if(ok)chooseStarter(app)
    else if(key==='up'||key==='down'||tab||side)l.row=(l.row+delta+count)%count
    return
  }
  if(page==='courts'||page==='tour'){
    if(key==='view'){
      if(page==='tour')app.back()
      else app.go('tour',courtChoices.indexOf(previewId(v)))
    }else if(ok){
      v.prefs.court=courtChoices[l.row]
      if(page==='tour')app.back()
      app.back()
      v.layer.row=5
      app.persist()
    }else if(side || tab || key==='up'||key==='down'){
      if(page==='tour'){
        l.row=courtChoices.indexOf(cycle([...courtIds],previewId(v),delta))
      }else l.row=(l.row+delta+courtChoices.length)%courtChoices.length
    }
    return
  }
  if(page==='matchup'){
    if(key==='courts' || (l.row===5 && (key==='extra' || side))){
      app.go('courts',courtChoices.indexOf(v.prefs.court))
      return
    }
    if(key==='view'){app.openPlans(l.row===1?1:0);return}
    if((key==='extra') && l.row<2){
      const index=selectedTeam(v,l.row)
      v.editing=teamName(v,index);app.go('rename',0,index,'replace')
      return
    }
    if(side||ok) {
      if(l.row===5 && ok)app.newGame()
      else if(l.row<2 && ok)app.go('lineup',0,l.row)
      else if(l.row!==5)adjust(app,delta)
      return
    }
  }
  if(page==='options' && l.row===2 && ok){app.go('assists',1);return}
  if(page==='assists'){
    if(side||ok)adjust(app,delta)
    else if(key==='up'||key==='down'||tab)l.row=(l.row+delta+assistKeys.length+1)%(assistKeys.length+1)
    return
  }
  if(page==='options' && (side||ok)){
    adjust(app,delta);return
  }
  if(page==='pause' && (key==='start'||key==='view')){
    if(key==='start')app.back()
    else app.manualReplay()
    return
  }
  const items=choices(v)
  const count=page==='home'?homes.length:page==='matchup'?6:page==='options'?options(v).length:
    page==='remap'?actions.length+1:page==='lessons'?v.lessonNames.length:page==='chooser'?6:items.length
  if(key==='up'||key==='down'||tab||side) l.row=(l.row+delta+count)%count
  if(!ok)return
  if(page==='home')goHomeItem(app,l.row)
  else if(page==='lessons')app.practice(l.row)
  else if(page==='chooser'){
    if(l.row===3)app.go('crowd')
    else if(l.row===4)app.go('hustle')
    else if(l.row===5)app.go('celebrations')
    else app.showFeature(l.row)
  }
  else if(page==='remap') {
    if(l.row===actions.length){
      v.prefs.bindings=structuredClone(defaultKeys);v.input.bindings=v.prefs.bindings
      app.persist();app.notify('DEFAULTS RESTORED')
    }else v.binding=true
  }else if(items[l.row])dialogAction(app,items[l.row][0])
}
