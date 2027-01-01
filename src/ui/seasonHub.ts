import { Pixels } from '../art/pixels.ts'
import { previewPixels } from '../art/scene.ts'
import { courts, type Court } from '../courts.ts'
import { teams } from '../fixture.ts'
import { careerLabel, clubRoster, finalSeason, totalPicks } from '../franchise.ts'
import { availableRoster, forfeitTeam, healthReport } from '../health.ts'
import { teamLabel } from '../game/roster.ts'
import { bioSpecialty, specialties } from '../game/specialties.ts'
import { FREDDIE, HZ, overall } from '../preset.ts'
import { tradeOpen } from '../trades.ts'
import { conferenceIndex, conferenceStandings, fixtureCourt, nextGame, playoffSize, qualifiersPerConference,
  regularGames, seasonClubs, seasonSize, seriesPairings, stageNames, standings, winnerOf } from '../season.ts'
import type { Fixture, Season, Stage, Standing } from '../season.ts'
import { badge, rosterName } from './badges.ts'
import { footer, mast } from './brand.ts'
import { button, tabs } from './menu.ts'
import { ratingLabel } from './ratings.ts'
import { P, bevel, box, chevron, clockText, panel, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

export const levels={rookie:'Easy',pro:'Normal',allstar:'Hard'}
const abbr={regular:'R',quarter:'QF',semi:'SF',final:'F'}
const conferenceAbbr={...abbr,quarter:'CS',semi:'CF'}
const involved=(game:Fixture,id:number)=>game.home===id||game.away===id
const opponent=(game:Fixture,id:number)=>game.home===id?game.away:game.home
const wins=(games:Fixture[],id:number)=>games.filter(g=>winnerOf(g)===id).length
const record=(r:Standing)=>r.wins+'-'+r.losses
const gameScore=(game:Fixture,id:number)=>{
  const [home,away]=game.score!
  return id===game.home?home+'-'+away:away+'-'+home
}

// Keep only the current court in memory. Sampling a still leaves the
// simulation and its random sequence untouched while browsing the season.
let venue:HTMLCanvasElement|undefined
function courtPhoto(court:Court){
  if(venue?.dataset.court===court)return venue
  venue??=document.createElement('canvas')
  venue.width=640;venue.height=480
  const c=venue.getContext('2d')!,image=c.createImageData(640,480)
  previewPixels(new Pixels(640,480,new Uint32Array(image.data.buffer)),court,120)
  c.putImageData(image,0,0)
  venue.dataset.court=court
  return venue
}

function gameCard(v:View,s:Season,game:Fixture,rows:Standing[],forfeit?:number){
  const c=v.ctx
  const court=fixtureCourt(game),regular=game.stage==='regular'
  const round=game.stage==='regular'?'Week '+game.round+' / '+regularRounds(s):stageNames(s)[game.stage]+' • Game '+game.round
  const quarter=clockText(s.quarter*HZ),overtime=clockText((s.overtime??v.prefs.config.overtime)*HZ)
  panel(c,26,123,588,107,P.night)
  box(c,30,127,579,22,P.steel)
  print(c,round,40,133,1.6,P.yellow,'left',190,true,true)
  if(forfeit!=null)print(c,teams[forfeit].short+' to forfeit',320,133,1.65,P.orange,'center',174,true,true)
  else print(c,courts[court].name,320,133,1.65,P.white,'center',174,true,true)
  print(c,levels[s.difficulty]+' Q '+quarter+' OT '+overtime,601,133,1.5,P.ice,'right',187)
  c.imageSmoothingEnabled=false
  c.drawImage(courtPhoto(court),0,0,640,400,260,151,120,74)
  for(const id of [game.away,game.home]){
    const team=teams[id],home=id===game.home,x=home?383:30,mine=id===s.team
    const side=game.stage==='final'?'Finalist':home?'Home':'Away',row=rows.find(r=>r.team===id)!
    const center=home?464:175
    c.save()
    c.globalAlpha=.2
    for(let j=0;j<8;j++)stripe(c,x+25*j,151,15,74,team.color,.45)
    c.restore()
    box(c,x,151,226,3,team.color)
    badge(c,team,home?573:65,190,1.35)
    const split=team.name.length>14
    const label=side+(mine?' • You':'')+(team.year?'  '+team.year:'')
    print(c,label,center,split?158:162,1.5,mine?P.yellow:P.ice,'center',145,true)
    if(split){
      const at=team.logo==='berries'?team.name.indexOf(' '):team.name.lastIndexOf(' ')
      shadow(c,team.name.slice(0,at),center,172,1.75,P.ice,'center',139,false,true)
      shadow(c,team.name.slice(at+1),center,188,1.95,P.white,'center',139,true,true)
    }else shadow(c,team.name,center,180,2.05,P.white,'center',139,true,true)
    const report=s.franchise?healthReport(s,id):[]
    const out=report.filter(i=>i.games).length,limited=report.length-out
    const summary=regular?record(row):(report.length?'Wins ':'Series wins ')+wins(s.games.filter(f=>f.stage===game.stage),id)
    const status=(out?' • '+out+' OUT':'')+(limited?' • '+limited+(out?' LIM':' LIMITED'):'')
    print(c,summary+status,center,split?207:204,1.7,report.length?P.orange:P.ice,'center',144,true)
  }
}

// A 21 x 20 pixel trophy, including the highlights on the handles.
function trophy(c:Ctx,x:number,y:number,scale:number){
  const colors=[P.black,'#ad4819',P.orange,P.yellow,'#ffed94',P.white,P.steel]
  const rows=[
    '    0000000000000    ',
    '    0555544444330    ',
    ' 0000322222222210000 ',
    '054405443333322034420',
    '040005433333322000320',
    '030 054333433220  320',
    ' 040054334543220 320 ',
    '  03044333433220320  ',
    '   033443333322210   ',
    '    0044333322100    ',
    '      044332210      ',
    '       0332210       ',
    '        04210        ',
    '        04210        ',
    '       0543310       ',
    '      044322210      ',
    '    0000000000000    ',
    '    0664444433360    ',
    '   066632222211660   ',
    '   000000000000000   ',
  ]
  rows.forEach((row,i)=>{
    for(let j=0;j<row.length;j++)if(row[j]!==' ')box(c,x+j*scale,y+i*scale,scale,scale,colors[+row[j]])
  })
}

function champions(c:Ctx,s:Season,id:number){
  const team=teams[id],finals=s.games.filter(g=>g.stage==='final')
  const other=opponent(finals[0],id)
  panel(c,26,123,588,107,P.night,P.yellow)
  c.save()
  c.globalAlpha=.22
  for(let j=0;j<15;j++)stripe(c,31+j*36,128,23,96,team.color)
  c.restore()
  trophy(c,47,137,4)
  badge(c,team,550,176,2)
  const title=id===s.team&&!!s.franchise
  print(c,id===s.team?'You won the title!':'NDL Champions',315,title?132:139,2,P.yellow,'center',343,true,true)
  shadow(c,teamLabel(team),315,title?151:163,3.12,P.white,'center',348,true,true)
  print(c,'Beat '+teamLabel(teams[other])+'  '+wins(finals,id)+'-'+wins(finals,other),315,title?181:200,1.65,P.mint,'center',349)
  if(title){
    stripe(c,154,199,321,22,P.yellow)
    print(c,'Quick Game • Winterdome unlocked',315,205,1.56,P.night,'center',299,true,true)
  }
}

const conferenceLetter=(index:number)=>index===0?'A':'B'
const cutoff=(s:Season)=>s.franchise?.conferences?qualifiersPerConference:playoffSize
// Older leagues keep all eight playoff places together on the first page.
const otherRows=9
const standingsPage=(index:number)=>index<playoffSize?0:1+Math.floor((index-playoffSize)/otherRows)
const regularRounds=(s:Season)=>Math.max(...s.games.filter(f=>f.stage==='regular').map(f=>f.round))
const regularPages=(rounds:number)=>Math.ceil(rounds/10)
const playoffLog=(s:Season)=>s.games.filter(f=>f.stage!=='regular'&&involved(f,s.team))
const yearsPerPage=5
export function hubPages(s:Season,tab:number){
  if(tab===1)return s.franchise?.conferences?.length??standingsPage(seasonSize(s)-1)+1
  if(tab===2)return regularPages(regularRounds(s))+(playoffLog(s).length?1:0)
  if(s.franchise&&tab===4)return Math.max(1,Math.ceil((s.franchise.history.length+Number(s.champion!=null))/yearsPerPage))
  if(s.franchise&&tab===5)return seasonSize(s)
  return 1
}

function pageTitle(v:View,s:Season,title:string,page:number,id=s.team){
  const c=v.ctx,team=teams[id],n=hubPages(s,v.layer.tab)
  const browse=v.layer.tab===5,device=v.input.device
  panel(c,26,123,588,273,P.night)
  box(c,30,127,n===1?579:browse?390:448,31,team.color)
  badge(c,team,51,142,.72)
  print(c,teamLabel(team),77,135,2,team.ink,'left',browse?226:238,true,true)
  print(c,title,n===1?597:browse?411:466,137,1.6,team.ink,'right',n===1?266:browse?90:139)
  if(n===1)return
  if(browse){
    print(c,(page+1)+' / '+n,515,136,1.7,P.white,'center',67,true)
    for(const dir of [-1,1]){
      const x=dir<0?420:550
      bevel(c,x,126,60,34)
      chevron(c,x+30+(device==='touch'?0:dir*16),142,dir,P.yellow,7)
      if(device!=='touch'){
        const label=device==='pad'?(dir<0?'LB':'RB'):(dir<0?'Q':'E')
        box(c,x+15-dir*9,132,30,20,P.night)
        print(c,label,x+30-dir*9,136,1.65,P.yellow,'center',27,true)
      }
      area(v,-1,x,124,60,37,dir<0?'prev':'extra')
    }
    return
  }
  bevel(c,478,126,132,34)
  const glyph=v.input.device==='pad'?'X':v.input.device==='touch'?'Tap':'E'
  box(c,484,132,33,20,P.night)
  print(c,glyph,500,136,1.65,P.yellow,'center',30)
  print(c,(page+1)+' / '+n,554,136,1.7,P.white,'center',70)
  chevron(c,593,142,1,P.yellow)
  area(v,-1,478,125,134,35,'extra')
}

function table(c:Ctx,s:Season,rows:Standing[],start:number,compact:boolean){
  const conf=conferenceIndex(s,rows[0].team),limit=cutoff(s)
  const title=conf>=0?'Conference '+conferenceLetter(conf):compact?'Standings':'Regular season'
  const visible=compact?rows.slice(start,start+5):conf>=0?rows:rows.slice(start,start+(start===0?playoffSize:otherRows))
  const top=compact?238:161,first=top+22,step=compact?22:visible.length>8?20:23
  box(c,30,top,579,21,P.steel)
  print(c,title,40,top+5,1.58,P.white,'left',187,true,true)
  const columns=[306,350,407,464,523,581]
  for(const [i,name] of ['W','L','PF','PA','+/-','Seed'].entries()){
    print(c,name,columns[i],top+5,1.5,P.ice,'center')
  }
  visible.forEach((r,i)=>{
    const y=first+step*i,mid=y+Math.floor(step/2),rank=start+i+1
    const team=teams[r.team],mine=r.team===s.team
    box(c,30,y,579,step-1,mine?'#244d82':i%2?P.navy:'#112c57')
    if(mine)box(c,30,y,4,step-1,P.yellow)
    const ink=mine?P.yellow:P.white,delta=r.pf-r.pa
    print(c,rank,47,mid-6,1.65,ink,'center')
    badge(c,team,74,mid,Math.min(.51,(step-1)/40))
    print(c,teamLabel(team),94,mid-6,1.7,ink,'left',184)
    const stats=[r.wins,r.losses,r.pf,r.pa,(delta>0?'+':'')+delta,rank<=limit?'#'+rank:'-']
    stats.forEach((n,j)=>print(c,n,columns[j],mid-6,1.65,j===5&&rank<=limit?P.mint:ink,'center',49))
    if(rank===limit)box(c,30,y+step-1,579,1,P.mint)
  })
}

function overview(v:View,s:Season,game:Fixture|undefined,rows:Standing[],forfeit?:number){
  const c=v.ctx
  if(game)gameCard(v,s,game,rows,forfeit)
  else if(s.champion!=null)champions(c,s,s.champion)
  panel(c,26,234,588,162,P.night)
  const local=conferenceStandings(s,s.team,rows),place=local.findIndex(r=>r.team===s.team)
  table(c,s,local,Math.max(0,Math.min(place-2,local.length-5)),true)
  const last=s.games.filter(f=>f.score&&involved(f,s.team)).at(-1)
  const offer=s.franchise?.offer
  if(offer){
    box(c,30,371,579,20,P.steel)
    print(c,'Offer from '+teamLabel(teams[offer.other]),40,375,1.62,P.yellow,'left',288,true)
    print(c,'Review before next game',590,375,1.48,P.white,'right',242)
    chevron(c,600,381,1,P.yellow,5)
    area(v,4,30,371,579,20,'trade')
  }else if(s.franchise&&s.champion!=null){
    print(c,'Next year   •   Freddie Johnson joins '+teamLabel(teams[rows.at(-1)!.team]),320,377,1.54,P.yellow,'center',554,true)
  }else if(last){
    const won=winnerOf(last)===s.team
    print(c,last.forfeit!=null?'Forfeit':'Last game',40,377,1.5,last.forfeit!=null?P.orange:P.ice)
    print(c,(won?'Win  ':'Loss  ')+gameScore(last,s.team),146,377,1.5,won?P.mint:'#ff9898')
    print(c,(last.stage==='final'||last.home===s.team?'vs ':'at ')+teamLabel(teams[opponent(last,s.team)]),277,377,1.5,P.white,'left',204)
    print(c,last.stage==='regular'?'Round '+last.round:stageNames(s)[last.stage],599,377,1.5,P.ice,'right')
  }else if(s.franchise){
    const f=s.franchise,skipped=totalPicks(f)-f.picks.length
    const draft=skipped?'Pool empty  •  '+skipped+' picks skipped':'Draft complete'
    print(c,draft+'   •   '+(f.members[s.team].length+1)+' on roster   •   '+regularGames(s)+' games',320,377,1.5,P.ice,'center',556)
  }else print(c,2*(rows.length-1)+' games   •   Home and away   •   Top '+playoffSize+' make the playoffs',320,377,1.5,P.ice,'center',556)
}

function league(v:View,s:Season,rows:Standing[]){
  const groups=s.franchise?.conferences,conf=conferenceIndex(s,s.team)
  const local=conferenceStandings(s,s.team,rows),rank=local.findIndex(r=>r.team===s.team)
  const page=((groups?0:standingsPage(rank))+(v.layer.newsPage??0))%hubPages(s,1)
  if(groups){
    pageTitle(v,s,'Conf '+conferenceLetter(conf)+' rank '+(rank+1),page)
    const shown=page===0?local:conferenceStandings(s,groups[1-conf][0],rows)
    table(v.ctx,s,shown,0,false)
  }else{
    pageTitle(v,s,'Rank '+(rank+1)+' of '+rows.length,page)
    table(v.ctx,s,rows,page===0?0:playoffSize+(page-1)*otherRows,false)
  }
  const rule=groups?'Top '+qualifiersPerConference+' per conference':'Top '+playoffSize+' advance'
  print(v.ctx,rule+'   •   Ties by point difference, then points for',320,375,1.5,P.ice,'center',562)
}

function schedule(v:View,s:Season,game:Fixture|undefined){
  const c=v.ctx,playoffs=playoffLog(s),rounds=regularRounds(s),regular=regularPages(rounds)
  const perPage=Math.ceil(rounds/regular)
  // Page offsets are relative to the next fixture, so a new visit starts
  // on the current round. Only missing games within the draw are byes.
  const current=game?.stage==='regular'?Math.floor((game.round-1)/perPage):regular-(playoffs.length?0:1)
  const page=(current+(v.layer.newsPage??0))%hubPages(s,2),post=page===regular
  const start=page*perPage,names=s.franchise?.conferences?conferenceAbbr:abbr
  const games=post?playoffs:Array.from({length:Math.min(perPage,rounds-start)},(_,i)=>s.games.find(f=>
    f.stage==='regular'&&f.round===start+i+1&&involved(f,s.team)))
  const step=230/Math.max(games.length,7)
  pageTitle(v,s,post?'Playoffs':'Regular season',page)
  for(const [i,f] of games.entries()){
    const y=Math.round(160+step*i),mid=Math.round(160+step*(i+.5))
    const next=f!=null&&f===game
    const ink=next?P.yellow:P.white
    box(c,30,y,579,Math.round(160+step*(i+1))-y-1,next?'#244d82':i%2?P.navy:'#112c57')
    if(next)box(c,30,y,4,Math.floor(step)-1,P.yellow)
    const round=f?names[f.stage]+f.round:'R'+(start+i+1)
    print(c,round,41,mid-6,1.6,P.ice)
    if(!f){
      print(c,'Bye',88,mid-6,1.6,P.muted,'left',60,false,true)
      continue
    }
    const foe=teams[opponent(f,s.team)]
    print(c,f.stage==='final'?'Final':f.home===s.team?'Home':'Away',88,mid-6,1.6,next?ink:P.ice)
    badge(c,foe,151,mid,Math.min(.75,(step-2)/40))
    print(c,teamLabel(foe),176,mid-6,1.7,ink,'left',177)
    const forfeit=next?forfeitTeam(s,f):f.forfeit
    if(forfeit!=null)print(c,teams[forfeit].short+' forfeit',360,mid-5,1.48,P.orange,'left',145)
    else print(c,courts[fixtureCourt(f)].name,360,mid-5,1.48,P.ice,'left',145)
    if(f.score){
      const won=winnerOf(f)===s.team
      print(c,won?'W':'L',523,mid-6,1.7,won?P.mint:'#ff9898')
      print(c,gameScore(f,s.team),598,mid-6,1.7,P.white,'right',63)
    }else if(next)print(c,'Next',598,mid-6,1.7,P.yellow,'right',78,true,true)
  }
}

function bracketSlot(conferences:boolean,stage:Exclude<Stage,'regular'>,n:number){
  if(!conferences){
    if(stage==='quarter')return 'Seed '+[1,8,4,5,2,7,3,6][n]
    return (stage==='semi'?'QF ':'SF ')+(n+1)+' winner'
  }
  if(stage==='quarter')return 'Conf '+conferenceLetter(Math.floor(n/4))+'  •  Seed '+[1,4,2,3][n%4]
  if(stage==='semi'){
    const letter=conferenceLetter(Math.floor(n/2))
    return letter+(n%2+1)+' / '+letter+(4-n%2)+' winner'
  }
  return 'Conference '+conferenceLetter(n)+' champ'
}

function bracket(c:Ctx,s:Season,rows:Standing[]){
  panel(c,26,123,588,273,P.night)
  box(c,30,127,579,27,P.steel)
  // The higher seed hosts first. The connector joins both teams in each
  // series, even if the lower seed advances into the next column.
  const groups=s.franchise?.conferences
  const ranks=new Map<number,string>()
  if(groups){
    groups.forEach((group,i)=>conferenceStandings(s,group[0],rows).forEach((row,rank)=>{
      ranks.set(row.team,conferenceLetter(i)+(rank+1))
    }))
  }else rows.forEach((row,rank)=>ranks.set(row.team,String(rank+1)))
  for(const [index,stage] of (['quarter','semi','final'] as const).entries()){
    const x=34+index*196,games=s.games.filter(g=>g.stage===stage)
    const pairs=seriesPairings(s,stage),needed=stage==='final'?3:2
    const label=groups||stage==='final'?stageNames(s)[stage]:abbr[stage]
    print(c,label+' / Best of '+(needed*2-1),x+89,135,1.52,P.white,'center',178,true,true)
    const gap=55*2**index
    for(let i=0;i<4/(2**index);i++){
      const center=Math.round(156+gap*(i+.5)),pair=pairs[i]
      if(index<2){
        const dy=Math.round(gap/2)*(i%2?-1:1)
        box(c,x+178,center,10,2,P.edge)
        box(c,x+186,center+Math.min(0,dy),2,Math.abs(dy)+2,P.edge)
        box(c,x+186,center+dy,10,2,P.edge)
      }
      panel(c,x,center-24,178,49,P.navy,pair?.includes(s.team)?P.yellow:P.edge)
      for(const side of [0,1]){
        const y=center-20+side*21,id=pair?.[side]
        if(id==null){
          const slot=bracketSlot(!!groups,stage,i*2+side)
          print(c,slot,x+13,y+5,1.5,P.muted)
          continue
        }
        const team=teams[id],n=wins(games,id)
        if(n===needed)box(c,x+4,y,169,20,'#165453')
        const color=id===s.team?P.yellow:n===needed?P.mint:P.white
        print(c,ranks.get(id)!,x+13,y+5,1.5,P.ice,'center',16)
        badge(c,team,x+33,y+10,.47)
        // The two Mice teams share a badge silhouette. Keep the year legible.
        const label=team.name.length<=13?teamLabel(team):team.logo==='berries'?'Berry Pickers':team.name.split(' ').at(-1)!
        print(c,label,x+45,y+5,1.5,color,'left',105)
        print(c,n,x+164,y+4,1.7,color,'center')
      }
    }
  }
  trophy(c,481,165,3)
  if(s.champion!=null){
    badge(c,teams[s.champion],514,324,1.1)
    print(c,teamLabel(teams[s.champion]),514,352,1.7,P.yellow,'center',176,true)
  }else print(c,'NDL title',514,311,1.7,P.yellow,'center',166,true,true)
  const field=groups?'Top '+qualifiersPerConference+' per conference':'Top '+playoffSize
  const summary=s.champion!=null?'Season complete':s.games.some(f=>f.stage!=='regular')?'Series wins shown':field+' qualify after round '+regularRounds(s)
  print(c,summary,320,377,1.43,P.ice,'center',558)
}

function history(v:View,s:Season,rows:Standing[]){
  const c=v.ctx,f=s.franchise!,rank=rows.findIndex(r=>r.team===s.team),mine=rows[rank]
  // The archive is written when the next year starts. Include a freshly
  // decided title immediately, even before the player advances.
  const years=f.history.slice().reverse()
  if(s.champion!=null)years.unshift({year:f.year,champion:s.champion,wins:mine.wins,losses:mine.losses,
    rank:rank+1,qualified:playoffLog(s).length>0})
  const qualified=(year:typeof years[number])=>year.qualified??year.rank<=playoffSize
  const page=(v.layer.newsPage??0)%hubPages(s,4)
  const titles=years.filter(y=>y.champion===s.team).length
  pageTitle(v,s,titles+' title'+(titles===1?'':'s'),page)
  if(!years.length){
    trophy(c,278,181,4)
    print(c,'Year 1 is underway',320,281,2.3,P.yellow,'center',530,true,true)
    print(c,'Your record   '+record(mine)+'   •   NDL rank '+(rank+1)+' of '+rows.length,320,316,1.76,P.white,'center')
    print(c,'The first champion will appear here after the finals.',320,355,1.55,P.ice,'center',543)
    return
  }
  const visible=years.slice(page*yearsPerPage,(page+1)*yearsPerPage)
  const top=visible[0],champ=teams[top.champion]
  box(c,30,161,579,64,P.navy)
  c.save()
  c.globalAlpha=.25
  for(let j=0;j<16;j++)stripe(c,35+j*33,161,19,64,champ.color)
  c.restore()
  trophy(c,51,163,3)
  badge(c,champ,544,193,1.46)
  print(c,'Year '+top.year+'   •   NDL Champions',309,170,1.6,P.yellow,'center',356,true,true)
  shadow(c,teamLabel(champ),309,191,2.77,P.white,'center',356,true,true)
  box(c,30,228,579,21,P.steel)
  print(c,'Year',62,233,1.55,P.ice,'center')
  print(c,'NDL champion',137,233,1.55,P.white,'left',230,true,true)
  print(c,'Your W-L',438,233,1.55,P.ice,'center')
  print(c,'NDL rank',553,233,1.55,P.ice,'center')
  const step=Math.min(38,Math.floor(115/visible.length))
  for(const [i,h] of visible.entries()){
    const y=250+step*i,mid=y+Math.floor(step/2),won=h.champion===s.team
    box(c,30,y,579,step-1,won?'#165453':i%2?P.navy:'#112c57')
    if(won)box(c,30,y,4,step-1,P.yellow)
    print(c,h.year,62,mid-6,1.7,P.ice,'center',52)
    badge(c,teams[h.champion],110,mid,Math.min(.88,(step-2)/40))
    print(c,teamLabel(teams[h.champion]),137,mid-6,1.75,won?P.yellow:P.white,'left',244,true)
    print(c,h.wins+'-'+h.losses,438,mid-6,1.7,P.white,'center',84)
    print(c,'#'+h.rank,553,mid-6,1.7,qualified(h)?P.mint:P.ice,'center')
  }
  const won=years.reduce((n,h)=>n+h.wins,0),lost=years.reduce((n,h)=>n+h.losses,0)
  const berths=years.filter(qualified).length
  box(c,30,368,579,22,P.steel)
  print(c,'Regular season   '+won+'-'+lost,40,374,1.48,P.white,'left',277)
  print(c,'Playoff trips   '+berths+' of '+years.length,599,374,1.48,P.mint,'right',277)
}

function squads(v:View,s:Season,rows:Standing[]){
  const c=v.ctx,ids=seasonClubs(s),page=(v.layer.newsPage??0)%ids.length,id=ids[(ids.indexOf(s.team)+page)%ids.length]
  const roster=clubRoster(s.franchise!,id),team={...teams[id],captainNumber:roster[0][1]}
  const report=healthReport(s,id),limited=report.some(i=>!i.games)
  // Keep the full roster and show game-day skills for limited players.
  if(report.length)for(const bio of availableRoster(s,id)){
    const index=roster.findIndex(b=>b[0]===bio[0])
    if(index>=0)roster[index]=bio
  }
  const local=conferenceStandings(s,id,rows),rank=local.findIndex(r=>r.team===id)
  const prefix=s.franchise?.conferences?conferenceLetter(conferenceIndex(s,id)):'#'
  pageTitle(v,s,prefix+(rank+1)+'  •  '+record(local[rank]),page,id)
  box(c,30,161,579,22,P.steel)
  print(c,'#',52,167,1.55,P.ice,'center')
  print(c,limited?'Limited • SPD JMP -1':id===s.team?'Your roster':'Roster',80,167,1.55,limited?P.orange:P.white,'left',165,true,true)
  print(c,'OVR',277,167,1.55,P.mint,'center')
  const labels=['SPD','JMP','SHT','POP','DEF','CTL','STA']
  labels.forEach((label,i)=>print(c,label,323+i*44,167,1.5,P.ice,'center'))
  const step=Math.floor(206/roster.length),compact=step<39
  for(const [j,bio] of roster.entries()){
    const [name,no]=bio,y=184+step*j,mid=y+Math.floor(step/2)
    box(c,30,y,579,step-1,j===0?'#244d82':j%2?P.navy:'#112c57')
    if(j===0)box(c,30,y,4,step-1,P.yellow)
    print(c,String(no).padStart(2,'0'),52,mid-6,1.7,j===0?P.yellow:P.ice,'center')
    const injury=report.find(i=>i.name===name)
    const knock=injury&&!injury.games
    const color=injury?P.orange:P.white
    rosterName(c,team,no,name,80,mid-(compact?11:14),compact?1.55:1.77,172,color)
    const stage=careerLabel(s.franchise!,name,id)
    const highlight=name===FREDDIE||finalSeason(s.franchise!,name,id)
    const role=ratingLabel(name,specialties[bioSpecialty(bio)][0])
    const sub=knock?injury.kind+' • 1 game':highlight?stage:role+' • '+stage
    print(c,sub,80,mid+(compact?2:5),compact?1.25:1.4,knock?color:highlight?P.yellow:P.ice,'left',172)
    box(c,257,mid-10,40,20,P.night)
    print(c,ratingLabel(name,overall(bio)),277,mid-7,1.95,P.mint,'center',36,true)
    if(injury?.games){
      const duration=injury.games==='career'?'Career over':injury.games==='season'?'Out for year':
        'Out '+injury.remaining+(injury.remaining===1?' game':' games')
      box(c,304,mid-10,112,20,injury.games==='career'?'#a01e2c':'#822439')
      print(c,duration,360,mid-5,1.5,P.white,'center',105,true)
      print(c,injury.kind,429,mid-6,1.62,P.orange,'left',173)
      continue
    }
    for(const [i,label] of labels.entries()){
      const stat=bio[i+2] as number
      print(c,ratingLabel(name,label==='STA'?stat+'/3':stat),323+i*44,mid-6,1.7,injury&&i<2?P.orange:P.white,'center',37)
    }
  }
}

export function drawSeasonHub(v:View,s:Season,slot:number){
  const {ctx:c,layer:{tab}}=v,rows=standings(s),game=nextGame(s),f=s.franchise
  const forfeit=game&&f?forfeitTeam(s,game):undefined
  mast(c,f?'Franchise':'Season')
  const post=playoffLog(s)
  const status=!v.seasons.saved?'Session only':s.champion===s.team?'Champions':
    s.champion!=null?(post.length?'Eliminated':'Missed playoffs'):game?.stage==='regular'?'Regular season':'Playoffs'
  if(f){
    stripe(c,238,11,121,25,P.blue)
    print(c,'Year '+f.year,304,17,1.92,P.white,'center',108,true,true)
    print(c,status,304,43,1.55,v.seasons.saved?P.ice:P.yellow,'center',166,true)
  }else{
    stripe(c,227,22,86,28,P.blue)
    print(c,'Slot '+(slot+1),275,29,1.75,P.white,'center',75,true,true)
    print(c,status,396,31,1.55,v.seasons.saved?P.ice:P.yellow,'center',143,true)
  }
  const labels=['Overview','Standings','Schedule','Playoffs']
  if(f)labels.push('History','Teams')
  tabs(v,labels)
  if(tab===0)overview(v,s,game,rows,forfeit)
  if(tab===1)league(v,s,rows)
  if(tab===2)schedule(v,s,game)
  if(tab===3)bracket(c,s,rows)
  if(f&&tab===4)history(v,s,rows)
  if(f&&tab===5)squads(v,s,rows)
  const complete=s.champion!=null
  const trade=(v.input.device==='pad'?'Y ':v.input.device==='touch'?'':'T ')+(f?.offer?'Offer':'Trade')
  const short=forfeit!=null&&availableRoster(s,s.team).length<2
  const award=forfeit===s.team?'Forfeit 0-1':'Win by forfeit'
  const noLineup=(x:number,w:number)=>{
    panel(c,x,401,w,39,P.navy,P.steel)
    print(c,'Lineup',x+(w>>1),414,1.74,P.muted,'center',w-23,true)
  }
  if(complete&&f){
    button(v,0,'Start Year '+(f.year+1),26,401,176,39)
    button(v,4,trade,205,401,127,39)
    button(v,5,'Settings',335,401,138,39)
    button(v,3,'Save Slots',476,401,138,39)
  }else if(complete)button(v,3,'Save Slots',188,401,264,39)
  else if(tradeOpen(s)){
    const opening=forfeit==null?[[0,'Play Game',105],[1,'Sim Game',118]] as const:[[0,award,226]] as const
    const items=[...opening,[2,'Lineup',89],[4,trade,99],[5,'Settings',92],[3,'Slots',70]] as const
    let x=26
    for(const [id,text,w] of items){
      if(short&&id===2){noLineup(x,w);x+=w+3;continue}
      const active=v.layer.row===id
      bevel(c,x,401,w,39,active)
      if(active)chevron(c,x+10,420,1,P.night,4)
      print(c,text,x+(w>>1)+(active?4:0),414,1.74,active?P.night:id===4&&f?.offer?P.yellow:P.white,'center',w-23,true,true)
      area(v,id,x,401,w,39)
      x+=w+3
    }
  }
  else{
    if(forfeit==null){
      button(v,0,'Play Game',26,401,122,39)
      button(v,1,'Sim Game',151,401,117,39)
    }else button(v,0,award,26,401,242,39)
    if(short)noLineup(271,98)
    else button(v,2,'Lineup',271,401,98,39)
    button(v,5,'Settings',372,401,116,39)
    button(v,3,'Save Slots',491,401,123,39)
  }
  const page=hubPages(s,tab)>1
  if(tab===5){
    const pad=v.input.device==='pad'
    footer(v,v.input.device==='touch'?'Tap the arrows to switch teams':
      (pad?'← → SECTION    LB/RB TEAM':'← → TAB    Q/E TEAM')+'    ↑ ↓ ACTION    ENTER SELECT')
    return
  }
  const action=complete&&!f?'':'     ↑ ↓ ACTION'
  const paging=page?(v.input.device==='pad'?'     X PAGE':'     E PAGE'):''
  footer(v,v.input.device==='touch'?'Tap a tab'+(page?' or page button':'')+' to browse':'← → TAB'+paging+action+'     ENTER SELECT')
}
