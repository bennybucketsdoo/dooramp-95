import { Pixels } from '../art/pixels.ts'
import { previewPixels } from '../art/scene.ts'
import { courts, teamCourt } from '../courts.ts'
import { teams } from '../fixture.ts'
import { teamLabel } from '../game/roster.ts'
import { nextGame, playoffSize, seasonSize, seriesPairings, standings, winnerOf } from '../season.ts'
import type { Fixture, Season, Standing } from '../season.ts'
import { badge } from './badges.ts'
import { footer, mast } from './brand.ts'
import { button, tabs } from './menu.ts'
import { P, bevel, box, chevron, panel, print, shadow, stripe } from './pixel.ts'
import type { Ctx } from './pixel.ts'
import { area } from './view.ts'
import type { View } from './view.ts'

const levels={rookie:'Easy',pro:'Normal',allstar:'Hard'}
const stages={quarter:'Quarterfinal',semi:'Semifinal',final:'Finals'}
const abbr={regular:'R',quarter:'QF',semi:'SF',final:'F'}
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
function courtPhoto(id:number){
  const court=teamCourt(teams[id])
  if(venue?.dataset.court===court)return venue
  venue??=document.createElement('canvas')
  venue.width=640;venue.height=480
  const c=venue.getContext('2d')!,image=c.createImageData(640,480)
  previewPixels(new Pixels(640,480,new Uint32Array(image.data.buffer)),court,120)
  c.putImageData(image,0,0)
  venue.dataset.court=court
  return venue
}

function gameCard(c:Ctx,s:Season,game:Fixture,rows:Standing[]){
  const court=teamCourt(teams[game.home]),regular=game.stage==='regular'
  const round=game.stage==='regular'?'Round '+game.round:stages[game.stage]+' • Game '+game.round
  const mins=Math.floor(s.quarter/60)+':'+String(s.quarter%60).padStart(2,'0')
  panel(c,26,123,588,107,P.night)
  box(c,30,127,579,22,P.steel)
  print(c,round,40,133,1.6,P.yellow,'left',190,true,true)
  print(c,courts[court].name,320,133,1.65,P.white,'center',174,true,true)
  print(c,levels[s.difficulty]+'  /  '+mins+' QTR',600,133,1.5,P.ice,'right',174)
  c.imageSmoothingEnabled=false
  c.drawImage(courtPhoto(game.home),0,0,640,400,260,151,120,74)
  for(const id of [game.away,game.home]){
    const team=teams[id],home=id===game.home,x=home?383:30,mine=id===s.team
    const side=home?'Home':'Away',row=rows.find(r=>r.team===id)!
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
    const summary=regular?record(row):'Series wins '+wins(s.games.filter(f=>f.stage===game.stage),id)
    print(c,summary,center,split?207:204,1.7,P.ice,'center',144,true)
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
  print(c,id===s.team?'You won the title!':'NDL Champions',315,139,2,P.yellow,'center',343,true,true)
  shadow(c,teamLabel(team),315,163,3.12,P.white,'center',348,true,true)
  print(c,'Beat '+teamLabel(teams[other])+'  '+wins(finals,id)+'-'+wins(finals,other),315,200,1.65,P.mint,'center',349)
}

// Keep the eight playoff places together. Nine more rows fit on the next page.
const otherRows=9
const standingsPage=(index:number)=>index<playoffSize?0:1+Math.floor((index-playoffSize)/otherRows)
const regularRounds=(s:Season)=>Math.max(...s.games.filter(f=>f.stage==='regular').map(f=>f.round))
const regularPages=(rounds:number)=>Math.ceil(rounds/10)
const playoffLog=(s:Season)=>s.games.filter(f=>f.stage!=='regular'&&involved(f,s.team))
export function hubPages(s:Season,tab:number){
  if(tab===1)return standingsPage(seasonSize(s)-1)+1
  if(tab===2)return regularPages(regularRounds(s))+(playoffLog(s).length?1:0)
  return 1
}

function pageTitle(v:View,s:Season,title:string,page:number){
  const c=v.ctx,team=teams[s.team],n=hubPages(s,v.layer.tab)
  panel(c,26,123,588,273,P.night)
  box(c,30,127,448,31,team.color)
  badge(c,team,51,142,.72)
  print(c,teamLabel(team),77,135,2,team.ink,'left',238,true,true)
  print(c,title,466,137,1.6,team.ink,'right',139)
  bevel(c,478,126,132,34)
  const glyph=v.input.device==='pad'?'X':v.input.device==='touch'?'Tap':'E'
  box(c,484,132,33,20,P.night)
  print(c,glyph,500,136,1.65,P.yellow,'center',30)
  print(c,(page+1)+' / '+n,554,136,1.7,P.white,'center')
  chevron(c,593,142,1,P.yellow)
  area(v,-1,478,125,134,35,'extra')
}

function table(c:Ctx,s:Season,rows:Standing[],start:number,compact:boolean){
  const visible=rows.slice(start,start+(compact?5:start===0?playoffSize:otherRows))
  const top=compact?238:161,first=top+22,step=compact?22:visible.length>8?20:23
  box(c,30,top,579,21,P.steel)
  print(c,compact?'Standings':'Regular season',40,top+5,1.58,P.white,'left',187,true,true)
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
    const stats=[r.wins,r.losses,r.pf,r.pa,(delta>0?'+':'')+delta,rank<=playoffSize?'#'+rank:'-']
    stats.forEach((n,j)=>print(c,n,columns[j],mid-6,1.65,j===5&&rank<=playoffSize?P.mint:ink,'center',49))
    if(rank===playoffSize)box(c,30,y+step-1,579,1,P.mint)
  })
}

function overview(c:Ctx,s:Season,game:Fixture|undefined,rows:Standing[]){
  if(game)gameCard(c,s,game,rows)
  else if(s.champion!=null)champions(c,s,s.champion)
  panel(c,26,234,588,162,P.night)
  const place=rows.findIndex(r=>r.team===s.team)
  table(c,s,rows,Math.max(0,Math.min(place-2,rows.length-5)),true)
  const last=s.games.filter(f=>f.score&&involved(f,s.team)).at(-1)
  if(last){
    const won=winnerOf(last)===s.team
    print(c,'Last game',40,377,1.5,P.ice)
    print(c,(won?'Win  ':'Loss  ')+gameScore(last,s.team),146,377,1.5,won?P.mint:'#ff9898')
    print(c,(last.home===s.team?'vs ':'at ')+teamLabel(teams[opponent(last,s.team)]),277,377,1.5,P.white,'left',204)
    print(c,last.stage==='regular'?'Round '+last.round:stages[last.stage],599,377,1.5,P.ice,'right')
  }else print(c,2*(rows.length-1)+' games   •   Home and away   •   Top '+playoffSize+' make the playoffs',320,377,1.5,P.ice,'center',556)
}

function league(v:View,s:Season,rows:Standing[]){
  const rank=rows.findIndex(r=>r.team===s.team)
  const page=(standingsPage(rank)+(v.layer.newsPage??0))%hubPages(s,1)
  pageTitle(v,s,'Rank '+(rank+1)+' of '+rows.length,page)
  table(v.ctx,s,rows,page===0?0:playoffSize+(page-1)*otherRows,false)
  print(v.ctx,'Top '+playoffSize+' advance   •   Ties go to point difference, then points for',320,375,1.5,P.ice,'center',562)
}

function schedule(v:View,s:Season,game:Fixture|undefined){
  const c=v.ctx,playoffs=playoffLog(s),rounds=regularRounds(s),regular=regularPages(rounds)
  const perPage=Math.ceil(rounds/regular)
  // Page offsets are relative to the next fixture, so a new visit starts
  // on the current round. Only missing games within the draw are byes.
  const current=game?.stage==='regular'?Math.floor((game.round-1)/perPage):regular-(playoffs.length?0:1)
  const page=(current+(v.layer.newsPage??0))%hubPages(s,2),post=page===regular
  const start=page*perPage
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
    const round=f?abbr[f.stage]+f.round:'R'+(start+i+1)
    print(c,round,41,mid-6,1.6,P.ice)
    if(!f){
      print(c,'Bye',88,mid-6,1.6,P.muted,'left',60,false,true)
      continue
    }
    const foe=teams[opponent(f,s.team)]
    print(c,f.home===s.team?'Home':'Away',88,mid-6,1.6,next?ink:P.ice)
    badge(c,foe,151,mid,Math.min(.75,(step-2)/40))
    print(c,teamLabel(foe),176,mid-6,1.7,ink,'left',177)
    print(c,courts[teamCourt(teams[f.home])].name,360,mid-5,1.48,P.ice,'left',145)
    if(f.score){
      const won=winnerOf(f)===s.team
      print(c,won?'W':'L',523,mid-6,1.7,won?P.mint:'#ff9898')
      print(c,gameScore(f,s.team),598,mid-6,1.7,P.white,'right',63)
    }else if(next)print(c,'Next',598,mid-6,1.7,P.yellow,'right',78,true,true)
  }
}

function bracket(c:Ctx,s:Season,rows:Standing[]){
  panel(c,26,123,588,273,P.night)
  box(c,30,127,579,27,P.steel)
  // The higher seed hosts first. The connector joins both teams in each
  // series, even if the lower seed advances into the next column.
  const seeds=[1,8,4,5,2,7,3,6]
  for(const [index,stage] of (['quarter','semi','final'] as const).entries()){
    const x=34+index*196,games=s.games.filter(g=>g.stage===stage)
    const pairs=seriesPairings(s,stage),needed=stage==='final'?3:2
    const label=stage==='quarter'?'QF':stage==='semi'?'SF':'Finals'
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
          const slot=stage==='quarter'?'Seed '+seeds[i*2+side]:(stage==='semi'?'QF ':'SF ')+(i*2+side+1)+' winner'
          print(c,slot,x+13,y+5,1.5,P.muted)
          continue
        }
        const team=teams[id],n=wins(games,id)
        if(n===needed)box(c,x+4,y,169,20,'#165453')
        const color=id===s.team?P.yellow:n===needed?P.mint:P.white
        const rank=rows.findIndex(r=>r.team===id)+1
        print(c,rank,x+9,y+5,1.5,P.ice)
        badge(c,team,x+30,y+10,.47)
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
  const summary=s.champion!=null?'Season complete':s.games.some(f=>f.stage!=='regular')?'Series wins shown':'Top '+playoffSize+' qualify after round '+regularRounds(s)
  print(c,summary,320,377,1.43,P.ice,'center',558)
}

export function drawSeasonHub(v:View,s:Season,slot:number){
  const {ctx:c,layer:{tab}}=v,rows=standings(s),game=nextGame(s)
  mast(c,'Season')
  stripe(c,227,22,86,28,P.blue)
  print(c,'Slot '+(slot+1),275,29,1.75,P.white,'center',75,true,true)
  const post=playoffLog(s)
  const status=!v.seasons.saved?'Session only':s.champion===s.team?'Champions':
    s.champion!=null?(post.length?'Eliminated':'Missed playoffs'):game?.stage==='regular'?'Regular season':'Playoffs'
  print(c,status,396,31,1.55,v.seasons.saved?P.ice:P.yellow,'center',143,true)
  tabs(v,['Overview','Standings','Schedule','Playoffs'])
  if(tab===0)overview(c,s,game,rows)
  if(tab===1)league(v,s,rows)
  if(tab===2)schedule(v,s,game)
  if(tab===3)bracket(c,s,rows)
  const complete=s.champion!=null
  if(complete)button(v,3,'Save Slots',188,401,264,39)
  else{
    button(v,0,'Play Game',26,401,159,39)
    button(v,1,'Sim Game',188,401,141,39)
    button(v,2,'Lineup',332,401,122,39)
    button(v,3,'Save Slots',457,401,157,39)
  }
  const page=hubPages(s,tab)>1
  const action=complete?'':'     ↑ ↓ ACTION'
  const paging=page?(v.input.device==='pad'?'     X PAGE':'     E PAGE'):''
  footer(v,v.input.device==='touch'?'Tap a tab'+(page?' or page button':'')+' to browse':'← → TAB'+paging+action+'     ENTER SELECT')
}
