import { inGoalArea } from '../rules/shots.ts'
import { canChallenge } from '../rules/index.ts'
import { restartTeam, stopped } from '../game/flow.ts'
import { nearest } from '../game/replay.ts'
import { teamLabel } from '../game/roster.ts'
import { specialties, specialty } from '../game/specialties.ts'
import { other } from '../shared.ts'
import type { LineScore, TeamId } from '../shared.ts'
import { projectWorld, renderScene } from '../art/scene.ts'
import type { Review } from '../rules/state.ts'
import { footer, mast } from './brand.ts'
import { P, bevel, box, clockText, dim, panel, periodText, print, shadow, stripe } from './pixel.ts'
import { chairCutaway, victoryLine } from './showcase.ts'
import { jackDelay } from '../art/chair.ts'
import { playerOfGame, quarterBreak } from './breaks.ts'
import { badge } from './badges.ts'
import { button, tabs } from './menu.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

export type Item=[action:string,label:string]
export function defaultReviewTeam(v:View):TeamId {
  const r=v.game.ref
  if(v.game.setup.humans<2) return 0
  if(r.review?.penalty)return v.game.players[r.review.penalty.player].team
  if(r.review?.disallowed)return r.review.disallowed.team
  return r.review?.shot?other(r.review.shot.team):other(r.possession)
}
export const reviewTeam=(v:View):TeamId=>v.layer.tab===1?1:0
export function choices(v:View):Item[]{
  const g=v.game,r=g.ref, page=v.layer.page
  const rows:Item[]=[]
  const replay=v.tape.available().length>2
  const review=!!r.review && r.phase!=='play'
  if(page==='interval')return [['quarter','START '+periodText(r.period+1)],['subs','SUBSTITUTIONS']]
  const season=!!v.seasons?.active
  if(page==='quit') return [['back','KEEP PLAYING'],season?['season','LEAVE MATCH']:['home','END GAME']]
  if(page==='result'){
    if(season)rows.push(['season','CONTINUE SEASON'])
    rows.push(['stats','BOX SCORE'])
    if(replay) rows.push(['replay','INSTANT REPLAY'])
    if(review) rows.push(['review','REVIEW LAST CALL'])
    return season?rows:[...rows,['rematch','REMATCH'],['home','MAIN MENU']]
  }
  if(page==='review'){
    const t=reviewTeam(v)
    if(canChallenge(r,t) && t<g.setup.humans && v.layer.note!=='done') {
      rows.push(['normal','CHALLENGE'],['computer','COMPUTER'])
    }
    rows.push(['back','RETURN'])
    return rows
  }
  if(page==='sub' || page==='throws'){
    const side=page==='sub' ? v.layer.tab as TeamId : r.freeThrow?.team??r.possession
    const reserves=page==='sub' && v.layer.note!==''
    for(const p of g.players){
      if(p.team!==side || p.active===reserves)continue
      if(page==='throws' && r.freeThrow?.player!=null && p.id!==r.freeThrow.player)continue
      rows.push(['slot'+p.id,'#'+p.number+'  '+p.name+(page==='throws'?'   '+p.ovr+' OVR':'')])
    }
    if(page==='throws'){
      rows.push(['subs','SUBSTITUTIONS'])
      if(review)rows.push(['review','REVIEW CALL'])
    }
    else if(reserves)rows.push(['cancel','CANCEL SWAP'])
    else rows.push(['back',quarterBreak(g)?'DONE':r.timeout===null?'RETURN':'END TIMEOUT'])
    return rows
  }
  rows.push(['back','RESUME'])
  if(v.lesson){
    rows.push(['retry','RESTART DRILL'],['lessons','PRACTICE MENU'])
    if(replay) rows.push(['replay','REPLAY DRILL'])
    return [...rows,['guide','CONTROLS'],['options','OPTIONS'],['home','MAIN MENU']]
  }
  if(replay) rows.push(['replay','INSTANT REPLAY'])
  if(review) rows.push(['review','REVIEW CALL'])
  rows.push(['stats','BOX SCORE'],['plans','GAME PLAN'])
  if(r.penalty && restartTeam(g)<g.setup.humans) rows.push(['accept','ACCEPT CALL'],['decline','PLAY ON'])
  else if(r.freeThrow && r.freeThrow.team<g.setup.humans)rows.push(['throws','FREE THROW'])
  else if(quarterBreak(g) || r.phase==='freeThrow' && !g.attempting) rows.push(['subs','SUBSTITUTIONS'])
  else if(!r.penalty && r.possession<g.setup.humans && r.timeouts[r.possession] && ['inbound','stoppage'].includes(r.phase)) rows.push(['timeout','TEAM TIMEOUT'])
  if(!stopped(g) && r.phase==='play') rows.push(['injury','INJURY TIMEOUT'])
  rows.push(['guide','CONTROLS'],['options','OPTIONS'])
  if(!season)rows.push(['rematch','REMATCH'])
  rows.push(['quit',season?'LEAVE MATCH':'END GAME'])
  return rows
}
export function breakMenu(v:View){
  const c=v.ctx,pad=v.input.device==='pad'
  panel(c,24,400,592,72,P.night)
  choices(v).forEach(([,label],i)=>button(v,i,label,30+i*292,405,288,37))
  const hints=v.input.device==='touch'?'TAP TO CHOOSE    •    BACK TO PAUSE':pad?'← → CHOOSE    A SELECT    X SUBS    START PAUSE':
    '← → CHOOSE    ENTER SELECT    T SUBS    '+(v.game.ref.review?'C REVIEW    ':'')+'ESC PAUSE'
  print(c,hints,320,451,1.55,P.ice,'center',570)
}
function substitutionMenu(v:View,items:Item[]){
  const {ctx:c,game:g,layer:l}=v, team=g.teams[l.tab], injury=g.ref.timeout==='injury'
  const out=l.note===''?null:g.players[Number(l.note)]
  const h=163+items.length*39, y=Math.round((480-h)/2)
  dim(c,.7)
  panel(c,71,y,498,h)
  box(c,76,y+5,487,46,team.color)
  badge(c,team,109,y+28,1.03)
  print(c,teamLabel(team),149,y+18,2.4,team.ink,'left',282,true,true)
  const side=l.tab===Number(!!g.setup.road)?'HOME':'AWAY'
  print(c,g.setup.humans===1?side:'← '+side+' →',548,y+21,1.6,team.ink,'right',95,true)
  if(g.setup.humans!==1)area(v,-1,76,y+5,487,46,'right')
  const context=quarterBreak(g)?periodText(g.ref.period+1)+' LINEUP   /   ':injury?'INJURY STOP   /   ':''
  print(c,out?'IN FOR   #'+out.number+'  '+out.name:context+'WHO COMES OUT?',
    320,y+65,1.95,P.yellow,'center',460,true)
  print(c,out?'BENCH':'ON COURT',102,y+95,1.45,P.ice)
  print(c,'OVR',319,y+95,1.4,P.mint,'center')
  for(const [i,k] of ['SHT','POP','DEF','ENERGY'].entries())print(c,k,[361,407,453,513][i],y+95,1.4,P.ice,'center')
  items.forEach(([action,label],i)=>{
    const yy=y+114+i*39
    if(!action.startsWith('slot')){button(v,i,label,87,yy,467,36);return}
    const p=g.players[Number(action.slice(4))], selected=l.row===i
    bevel(c,87,yy,467,36,selected)
    print(c,label,102,yy+4,1.75,selected?P.night:P.white,'left',193,true)
    const locked=g.ref.benRequired && g.ref.config.ben===p.id
    print(c,locked?'BEN RULE   /   INBOUNDER':specialties[specialty(p)][0],102,yy+20,1.35,
      selected?P.navy:locked?P.yellow:P.ice,'left',193)
    box(c,301,yy+5,36,23,P.night)
    print(c,p.ovr,319,yy+9,2.1,P.mint,'center',32,true)
    for(const [j,n] of [p.shooting,p.popUps,p.defense].entries())print(c,n,361+j*46,yy+10,1.8,selected?P.night:P.ice,'center',32,true)
    print(c,Math.round(p.energy)+'%',513,yy+10,1.8,selected?P.night:p.energy<45?P.yellow:P.mint,'center',51)
    area(v,i,87,yy,467,36)
  })
  const touch=v.input.device==='touch'
  const hint=(g.setup.humans===1?'':'← → TEAM    ')+(touch?'TAP TO SELECT':v.input.device==='pad'?'A SELECT   B BACK':'ENTER SELECT   ESC BACK')+
    (injury?(touch?'    FALSE INJURY':'    F2 FALSE INJURY'):'')
  print(c,hint,320,y+h-32,1.44,P.ice,'center',457)
}
export function pauseMenu(v:View) {
  const c=v.ctx,l=v.layer,g=v.game,r=g.ref,items=choices(v)
  if(l.page==='sub')return substitutionMenu(v,items)
  const ft=l.page==='throws',quit=l.page==='quit'
  const band=ft?95:75
  const spacing=Math.min(35,Math.floor((455-band-26)/items.length))
  const h=items.length*spacing+band+26
  const y=Math.round((480-h)/2)
  dim(c,.63)
  panel(c,148,y,344,h)
  box(c,152,y+4,335,37,P.steel)
  const heading=quit?'LEAVE GAME?':ft?'SELECT SHOOTER':v.lesson?'PRACTICE':'PAUSED'
  print(c,heading,319,y+13,2.6,P.yellow,'center',309,true,true)
  if(ft){
    print(c,teamLabel(g.teams[r.possession]),320,y+51,2,P.white,'center',300,true)
    print(c,r.freeThrow?.player==null?'TEAM CHOICE':'PERSONAL FOUL',320,y+74,1.5,P.ice,'center',300)
  } else if(quit) print(c,v.seasons.active?'RESTART THIS MATCH LATER':'UNFINISHED MATCH WILL END',320,y+51,1.5,P.white,'center',290)
  else {
    const mid=r.config.mode==='classic'?'CLASSIC':periodText(r.period)+'  '+clockText(r.clock)
    print(c,g.teams[0].short+' '+r.score[0]+'    '+mid+'    '+g.teams[1].short+' '+r.score[1],320,y+52,1.6,P.ice,'center',308,true)
  }
  items.forEach(([,text],i)=>button(v,i,text,164,y+band+i*spacing,312,spacing-3))
  print(c,v.input.device==='touch'?'BACK':v.input.device==='pad'?'B  BACK':'ESC  BACK',320,y+h-21,1.45,P.ice,'center')
}
export function result(v:View){
  const g=v.game,r=g.ref,c=v.ctx,winning=r.winner??0,team=g.teams[winning]
  dim(c,.8)
  panel(c,20,13,600,453,P.night)
  stripe(c,109,23,300,30,team.color)
  print(c,teamLabel(team),264,30,2.15,team.ink,'center',275,true,true)
  badge(c,team,69,53,1.66)
  const special=r.stats.some(row=>row.specials>0)
  shadow(c,special?'INSTANT WIN':'VICTORY',116,60,2.7,P.yellow,'left',258,true,true)
  if(v.prefs.broadcast){
    const finish=r.config.mode==='classic'?'CLASSIC':r.period>4?periodText(r.period):''
    print(c,'FINAL'+(finish?' / '+finish:''),514,24,1.55,P.ice,'center',162,true)
    for(const [i,t] of [winning,other(winning)].entries()){
      const x=466+96*i
      shadow(c,r.score[t],x,42,3.8,i?P.white:P.yellow,'center',78,true)
      print(c,g.teams[t].short,x,73,1.55,P.ice,'center',76,true)
    }
    box(c,509,54,11,3,P.ice)
  }else print(c,r.score[winning]+' - '+r.score[other(winning)],592,39,3.8,P.white,'right',169,true)
  const roster=g.players.filter(p=>p.team===winning)
  const tick=Math.floor(v.layer.elapsed??0),delay=jackDelay(g)
  if(tick<delay)chairCutaway(v,tick)
  else{
    victoryLine(c,roster,team,tick-delay)
    if(v.prefs.broadcast)playerOfGame(v,roster)
    else {
      const mvp=roster.reduce((a,b)=>r.stats[a.id].points>=r.stats[b.id].points?a:b)
      const stats=r.stats[mvp.id]
      print(c,'#'+mvp.number+' '+mvp.name+'    '+stats.points+' PTS    '+stats.assists+' AST    '+stats.steals+' STL',
        320,254,1.7,P.ice,'center',557)
    }
  }
  const items=choices(v)
  const y=280+(5-items.length)*17
  items.forEach(([,label],i)=>button(v,i,label,138,y+i*36,364,33))
}
const totals=(rows:LineScore[])=>{
  const t=structuredClone(rows[0])
  for(const row of rows.slice(1)){
    for(const k of ['points','assists','rebounds','blocks','steals','turnovers','fouls','specials'] as const)t[k]+=row[k]
    for(let i=0;i<3;i++){t.made[i]+=row.made[i];t.attempts[i]+=row.attempts[i]}
  }
  return t
}
export function stats(v:View) {
  const g=v.game,r=g.ref,c=v.ctx,t=v.layer.tab as TeamId,team=g.teams[t]
  mast(c,'BOX SCORE')
  tabs(v,g.teams.map((tm,i)=>teamLabel(tm)+'   '+r.score[i]))
  panel(c,16,132,608,200,P.night)
  box(c,21,137,597,32,team.color)
  const labels=['PTS','1PT','2PT','3PT','AST','REB','BLK','STL','TO','PF','SW']
  const columns=[231,271,315,359,399,434,467,500,533,565,598]
  print(c,'PLAYER / ENERGY',30,148,1.5,team.ink,'left',141,true)
  print(c,'OVR',197,148,1.4,team.ink,'center',30,true)
  labels.forEach((word,i)=>print(c,word,columns[i],148,1.4,team.ink,'center',29,true))
  const group=g.players.filter(p=>p.team===t)
  const rows=group.map(p=>r.stats[p.id])
  rows.push(totals(rows))
  rows.forEach((row,i)=>{
    const step=Math.floor(156/rows.length), y=171+step*i,p=group[i], top=y+Math.floor((step-11)/2)
    if(!p || i%2)box(c,21,y-1,596,step-1,p?P.navy:P.steel)
    const col=p?P.white:P.yellow
    if(p){
      print(c,String(p.number).padStart(2,'0'),29,top-2,1.48,p.active?P.yellow:P.ice)
      print(c,p.name,52,top-2,1.5,col,'left',122)
      box(c,52,top+11,122,2,P.steel)
      box(c,52,top+11,122*p.energy/100,2,p.energy<22?P.red:p.energy<45?P.orange:P.mint)
      print(c,p.ovr,197,top,1.55,P.mint,'center',30,true)
    }else print(c,'TOTALS',29,top,1.56,col,'left',152,true)
    const shots=row.made.map((n,i)=>n+'/'+row.attempts[i])
    const data=[row.points,...shots,row.assists,row.rebounds,row.blocks,row.steals,row.turnovers,row.fouls,row.specials]
    data.forEach((val,i)=>print(c,val,columns[i],top,1.53,i===0?P.yellow:col,'center',i>=1&&i<=3?39:31,i===0))
  })
  print(c,'GOLD #   ON COURT',34,344,1.35,P.yellow)
  print(c,'1 / 2 / 3 PT   MADE / ATTEMPTED     SW   SPECIAL WINS',606,344,1.35,P.ice,'right',420)
  panel(c,16,369,608,60)
  print(c,'TIMEOUTS  '+r.timeouts[t]+' / 1',35,380,1.5,P.white)
  print(c,'WRONG CHALLENGES  '+r.wrong[t]+' / 2',596,380,1.5,P.white,'right')
  print(c,'TEAM TECHS + NPS AGAINST  '+r.teamInfractions[t],35,401,1.45,P.ice)
  print(c,r.config.mode==='classic'?'FIRST TO 7':periodText(r.period)+'  '+clockText(r.clock),596,401,1.5,P.yellow,'right')
  footer(v,'← →  TEAM      ENTER  RETURN')
}
function evidence(v:View,a:Review) {
  const s=a.shot??a.disallowed, player=a.penalty?.player
  const who=player==null?'':v.game.players[player].name+'   /   '
  if(a.result==='overturned' && a.penalty) return 'PENALTY ERASED   •   INBOUND '+v.game.teams[v.game.ref.possession].short
  if(a.rule==='8.6')return 'SPECTATOR CONTACT AFFECTED THE PLAY.'
  if(a.rule==='9.1' && a.penalty?.kind==='grounding')return who+'DELIBERATE REDIRECT INTO THE GOAL.'
  if(a.rule==='9.1' && s) {
    const f=a.fact
    if(f && f.kind!=='land' && inGoalArea(f))return 'THE DEFENDER INTERFERED IN THE GOAL AREA.'
    const air=f?.feet?.every(foot=>foot.surface==='air')
    const feet=air?f?.launch:f?.feet
    const type=f?.kind==='land'?'LANDING':air?'TAKEOFF':'BLOCK'
    if(feet)return type+'   '+feet.map(foot=>foot.surface).join(' / ')+'   •   BOTH FEET MUST BE ON BLACK.'
  }
  if(s?.line!=null && s.launch && s.action!=='spens'){
    const front=Math.max(...s.launch.map(f=>f.y)), delta=(front-s.line)*12
    const mark=Math.abs(delta)<.005?'ON LINE':Math.abs(delta).toFixed(2)+' IN '+(delta>0?'OVER':'BEHIND')
    return v.game.players[s.player].name+'   LINE '+s.line.toFixed(3)+' FT   FOOT '+front.toFixed(3)+' FT   '+mark
  }
  if(a.rule==='10.1')return 'OPENING SHOT   •   '+v.game.teams[v.game.ref.possession].short+' INBOUND   •   NO POINTS'
  if(a.rule==='9.1') return 'BLOCKS NEED A LEGAL POSITION AND BOTH FEET ON BLACK.'
  if(a.rule==='9.3') return who+'BOBBLE OR PASS AFTER CATCHING A SHOT.'
  if(a.rule==='2.3') return 'THE LAST TAKEOFF WAS AHEAD OF THE FORWARDING LINE.'
  if(a.rule==='4.1') return 'BOTH TAKEOFF FEET MUST BE ON THE TRAMPOLINE.'
  if(s?.action==='spens')return 'LEG CLAMP RELEASE   •   FORWARDING EXCEPTION'
  if(s) {
    const reason=s.value===3?'NO HAND TOUCH':s.value===2?'AFTER HAND CONTROL':'LIVE FINISH'
    return v.game.players[s.player].name+'   /   '+s.part+'   /   '+s.value+' PT   •   '+reason
  }
  if(a.rule==='7')return 'THE SAVE MUST BE MADE FROM THE MAT OR A LEGAL LEAP.'
  if(a.rule==='6.3')return who+'THE INBOUND TIME LIMIT EXPIRED.'
  if(a.rule==='5')return 'RELEASE WHILE AIRBORNE AND LAND BEHIND THE TRAMPOLINE.'
  if(a.penalty?.kind==='grounding')return who+'TOSS BEFORE LANDING. CATCH ON THE RISE.'
  if(a.text==='PRE-POP HANDS')return who+'WAIT UNTIL LIVE BEFORE REACHING IN.'
  if(a.rule==='1.1')return who+'MAT OR SPRINGS, THEN POP THE FALLING BALL UP.'
  if(a.penalty?.kind==='screen')return who+'A MOVING SCREEN RESTRICTED THE OPPONENT.'
  if(a.penalty?.kind==='foul')return who+'ILLEGAL CONTACT LIMITED THE OPPONENT.'
  if(a.penalty?.kind==='hands')return who+'DEAD BALL   •   HAND CONTACT'
  return who+'WHISTLE AT '+clockText(a.clock)+'   •   RESTART '+v.game.teams[restartTeam(v.game)].short
}
export function review(v:View) {
  const c=v.ctx,g=v.game,r=g.ref,a=r.review
  if(!a)return
  const history=v.tape.last.length?v.tape.last:v.tape.frames
  const frame=history[nearest(history,a.tick)]
  if(frame) renderScene(c,frame,{training:true,debug:false,replay:true,showMarkers:true})
  const t=reviewTeam(v),shot=a.shot??a.disallowed
  if(shot?.launch && shot.line!=null && shot.action!=='spens' && a.rule!=='8.6' && a.rule!=='9.1'){
    const foot=shot.launch.reduce((a,b)=>a.y>=b.y?a:b)
    const p=projectWorld(foot)
    for(const d of [-1,1]){
      box(c,p.x+d*11-4,p.y,9,1,P.white)
      box(c,p.x,p.y+d*11-4,1,9,P.white)
    }
    box(c,p.x-2,p.y-2,5,5,P.black)
    box(c,p.x-1,p.y-1,3,3,foot.y>shot.line?P.red:P.mint)
  }
  panel(c,12,10,616,64,P.night)
  print(c,'REVIEW  /  '+a.rule,25,21,1.55,P.ice,'left',165)
  const verdict=a.result==='overturned'?'OVERTURNED':a.result==='upheld'?'CALL STANDS':a.text
  print(c,verdict,320,18,2.1,a.result==='overturned'?P.mint:P.yellow,'center',280,true,true)
  print(c,g.teams[0].short+' '+r.score[0]+'-'+r.score[1]+' '+g.teams[1].short,610,21,1.6,P.white,'right',143)
  print(c,evidence(v,a),25,47,1.55,P.white,'left',583)
  panel(c,12,368,616,101,P.night)
  const switchSide=g.setup.humans===2?(v.input.device==='touch'?'TAP TEAM':v.input.device==='pad'?'RB TEAM':'TAB TEAM'):''
  const why=a.result==='overturned'?a.text+'    •    '+g.teams[r.possession].short+' BALL':
    !g.setup.humans?'EXHIBITION   •   '+a.text:g.teams[t].short+'   '+(r.wrong[t]>=2?'NO CHALLENGES LEFT':
    (2-r.wrong[t])+' CHALLENGES LEFT')+'     '+(v.layer.note==='done'?a.text:switchSide)
  print(c,why,320,379,1.7,P.white,'center',590)
  const rows=choices(v),w=Math.floor(593/rows.length)
  const detail=rows.length>1?'A FAILED COMPUTER REVIEW ENDS ALL CHALLENGES.':
    'DECIDING FRAME '+a.tick+'     WHISTLE '+a.callTick
  print(c,detail,320,400,1.4,P.ice,'center',590)
  rows.forEach(([,label],i)=>button(v,i,label,24+i*w,418,w-3,37))
}
