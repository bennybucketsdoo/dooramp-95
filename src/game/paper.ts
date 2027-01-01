import { chairCast } from '../art/chair.ts'
import { courts } from '../courts.ts'
import { teams } from '../fixture.ts'
import { conferenceIndex, conferenceStandings, fixtureCourt, nextGame, stageNames, winnerOf } from '../season.ts'
import type { Season } from '../season.ts'
import { other, shortPlayerName } from '../shared.ts'
import type { Team, TeamId } from '../shared.ts'
import { periodScores, teamLeader } from './broadcastStats.ts'
import type { Game } from './model.ts'
import { teamLabel } from './roster.ts'
import { leagueNews } from './leagueNews.ts'

const surname=(s:string)=>s.split(' ').at(-1)!
const shortName=(t:Team)=>surname(t.name).length<=12?surname(t.name):t.short
const column=(title:string,opinion:string)=>({title,opinion})

function playoffHeadline(s:Season,winner:number,firstRound:boolean){
  const name=shortName(teams[winner]),conf=conferenceIndex(s,winner)
  if(conf<0)return name+(firstRound?' reach the semis':' reach the final')
  return name+(firstRound?' advance':' win Conference '+(conf===0?'A':'B'))
}

// Season simulations know the score and venue, but have no play-by-play.
function scoreStory(name:string,won:number,lost:number,venue:string,road:boolean,pick:(...lines:string[])=>string){
  const gap=won-lost
  if(!lost)return column(name+' pitch a shutout',
    'I keep checking that zero. Somebody frame the scoreboard.')
  if(gap===1)return column(pick('One point. One lousy point!',name+' by a whisker','Count it again!'),
    pick('One point at '+venue+'! I want the rematch tomorrow.',
      'A one-point win. Somewhere a coach just crossed out "only" before "one point".'))
  if(gap<=3)return column(pick(name+' just hang on','One shot apart',name+' squeak by'),
    pick('A '+gap+'-point gap? I would watch these two play a best of nine.',
      'One three could cover that '+gap+'-point gap. Give me the ball and a clear bounce.'))
  if(gap>=15)return column(pick(name+' by '+gap+'!', 'Somebody ring the bell',name+' cut loose'),
    pick('Win by '+gap+' at '+venue+' and you can pick the music.',
      'A '+gap+'-point gap. I would wear out the replay button coaching the losing side.'))
  if(road)return column(pick(name+' raid the yard','The visitors take over',name+' win on the road'),
    pick('By '+gap+' on the road at '+venue+'? Put that one on the season reel.',
      'So much for home court at '+venue+'. I give the visitors full marks.'))
  if(lost>=50)return column(pick('Who needs a breather?',name+' hit '+won,'Scorekeeper earns a raise'),
    pick('Score '+lost+' and still lose? I want the rematch and a fresh pencil.',
      (won+lost)+' points between them. My kingdom for one good old-fashioned block.',
      'I would take '+lost+' points most days. Today I would still need '+gap+' to tie.'))
  return column(pick(name+' by '+gap,'All yours, '+name,name+' get it done'),
    pick('Give me a '+gap+'-point cushion any day. My editor likes close games more than I do.',
      'My scorecard says '+won+'–'+lost+'. My first practice tomorrow would be all defense.'))
}

function playerStory(g:Game,star:ReturnType<typeof teamLeader>,won:number,lost:number){
  const {line,player}=star
  const who=shortPlayerName(player.name)
  const cast=chairCast(g)
  if(cast)return column('Baker sends a seat flying',
    'My play of the day? '+cast.target.name+" ducking Jack Baker's flying chair.")
  if(line.points>lost && lost>0)return column(who+' outscores the lot',
    who+' scored '+line.points+'. The other team scored '+lost+'. I know who gets my vote.')
  if(line.made[2]>=3)return column('Three cheers for '+who,
    who+' hit '+line.made[2]+' threes. I would put a second defender on him at warmups.')
  if(line.points>=8 && line.points*3>=won*2)return column(who+' takes charge',
    who+' scored '+line.points+' of '+won+'. My first question at practice? Who guards him?')
  const teammates=g.players.filter(p=>p.team===player.team)
  for(const stat of ['blocks','steals','assists','rebounds'] as const){
    const best=teammates.reduce((a,b)=>g.ref.stats[a.id][stat]>=g.ref.stats[b.id][stat]?a:b)
    const count=g.ref.stats[best.id][stat],name=shortPlayerName(best.name)
    if(stat==='blocks'&&count>=3)return column(name+' shuts the door',
      count+' blocks for '+name+'. I would try a pump fake before the next shot.')
    if(stat==='steals'&&count>=4)return column(name+' picks off '+count,
      count+' steals for '+name+'. I would think twice before floating another pass.')
    if(stat==='assists'&&count>=5)return column(name+' sets the table',
      name+' handed out '+count+' assists. His teammates owe him lunch.')
    if(stat==='rebounds'&&count>=8)return column(name+' owns the mat',
      count+' rebounds for '+name+'. If I want a loose ball, I know who to send.')
  }
}

// Count reviewed shots exactly as the scoreboard does. A simulated score
// or an incomplete journal cannot tell us who led going into the fourth.
function comeback(g:Game,won:number,lost:number,name:string){
  const winner=g.ref.winner!
  const rows=periodScores(g),us=rows[winner],them=rows[other(winner)]
  if(us.reduce((a,b)=>a+b)!==won||them.reduce((a,b)=>a+b)!==lost)return
  const half=us[0]+us[1],rival=them[0]+them[1]
  const entering=half+us[2],otherScore=rival+them[2],down=otherScore-entering
  if(down>0 && g.ref.period===4)return {
    ...column(name+' flip the fourth',
      'Down '+down+' with one quarter left. I hope nobody headed for the gate.'),
    detail:name+' trailed '+entering+'–'+otherScore+' after three, then won the fourth '+us[3]+'–'+them[3]+'.',
  }
  if(half<rival)return {
    ...column(name+' storm back',
      'Down '+(rival-half)+' at the half. I want a seat in that locker room next time.'),
    detail:name+' trailed '+half+'–'+rival+' at halftime, then scored '+(won-half)+' to '+(lost-rival)+'.',
  }
  if(entering-otherScore>=5 && won-lost<=2 && g.ref.period===4)return {
    ...column('That was too close',
      'From '+(entering-otherScore)+' up to a '+(won-lost)+'-point win. I would keep the fourth on film.'),
    detail:name+' led '+entering+'–'+otherScore+' after three and lost the fourth '+us[3]+'–'+them[3]+'.',
  }
}

// Use the referee's winner, including when an instant win goes to the trailing club.
// A season fixture is stored home first, while the human always controls seat zero.
export function edition(game?:Game,season?:Season){
  const fixture=season?.games.filter(f=>f.score && (f.home===season.team||f.away===season.team)).at(-1)
  if(!fixture && game?.ref.winner==null)throw Error('No completed game for NDL News')
  const winner=fixture?winnerOf(fixture)!:game!.ref.winner!
  const loser=fixture?(winner===fixture.home?fixture.away:fixture.home):other(winner as TeamId)
  const [a,b]=fixture?[teams[winner],teams[loser]]:[game!.teams[winner],game!.teams[loser]]
  const first=fixture?(winner===fixture.away?1:0):game!.ref.winner!
  const score=fixture?fixture.score!:game!.ref.score
  const won=score[first],lost=score[other(first)]
  const classic=game?.ref.config.mode==='classic'
  const ot=!!game&&!classic&&game.ref.period>4
  const forfeit=fixture?.forfeit!=null
  const star=game&&!forfeit?teamLeader(game,game.ref.winner!):undefined
  const instant=!forfeit&&(!!star?.line.specials||won<=lost)
  const court=game?.setup.court??(fixture?fixtureCourt(fixture):'mice')
  const name=shortName(a),venue=courts[court].name
  const byline='SID AT COURTSIDE'
  // Reading the same issue twice must never change it or advance the game RNG.
  const seed=won*7+lost*13+(fixture?.round??0)+a.logo.charCodeAt(0)+b.logo.charCodeAt(0)
  const pick=(...lines:string[])=>lines[seed%lines.length]
  const rally=game&&!forfeit&&!instant&&!classic?comeback(game,won,lost,name):undefined
  const standout=game&&star&&!instant?playerStory(game,star,won,lost):undefined
  let story=rally??standout??scoreStory(name,won,lost,venue,court!=='winterdome' && fixture?.away===winner,pick)
  if(ot)story=column(name+' in overtime',
    'Four quarters at '+venue+' and still tied. I love free Dooramp.')
  if(instant)story=column(won<lost?'How did '+lost+' lose to '+won+'?':'Rule 4.5 strikes again',
    won<lost?'I checked twice. '+lost+' points lost to '+won+'. Keep the rear redirect forever.':
      'One rear redirect and everybody goes home. Best rule in the book.')
  const format=game?.setup.multiplayer
  let issue=classic?'Classic':format==='duos'?'2 vs 2':format==='coop'?'Co-op':format==='versus'?'Versus':'League'
  const result=won+'–'+lost+(ot?' in OT':'')
  const scoreline=teamLabel(a)+' beat '+teamLabel(b)+' '+result+'.'
  let lead=scoreline
  let detail=rally?.detail??''
  let sidebar='Box score'
  const rows:[string,string][]=[]
  if(instant){
    lead=star?.line.specials?star.player.name+' won it for '+teamLabel(a)+' with a rear redirect.':
      teamLabel(a)+' beat '+teamLabel(b)+' on a rear redirect.'
  }else if(star?.line.points){
    const tag=' '+star.player.name+' scored '+star.line.points+'.'
    lead=(scoreline.length+tag.length<=78?scoreline:a.short+' beat '+b.short+' '+result+'.')+tag
  }
  if(season && fixture){
    const regular=fixture.stage==='regular'
    issue=stageNames(season)[fixture.stage]+(regular?' ':' • Game ')+fixture.round
    const next=nextGame(season)
    if(regular){
      const table=conferenceStandings(season,season.team),rank=table.findIndex(r=>r.team===season.team)
      const conf=conferenceIndex(season,season.team)
      const record=table[rank]
      const recent=season.games.filter(f=>f.stage==='regular' && f.score && (f.home===winner||f.away===winner))
      let streak=0
      for(const f of recent.reverse()){
        if(winnerOf(f)!==winner)break
        streak++
      }
      if(!instant && !ot && !rally && !standout){
        const earlier=recent.find(f=>f!==fixture && (f.home===loser||f.away===loser))
        if(streak>=3){
          story=column(name+' win '+streak+' straight',
            pick(streak+' straight for '+name+'. Who volunteers to guard them next?',
              'A '+streak+'-game run. I want the next '+name+' game on the front page.',
              'Win '+streak+' straight and you get my attention. Win the next one and I buy a shirt.'))
        }else if(earlier && winnerOf(earlier)!==winner){
          story=column(name+' get even',
            'One win apiece this season. I want a third game, same time next week.')
        }else if(earlier && won-lost>3){
          story=column(name+' sweep the pair',
            'Home and away against '+shortName(b)+'. I think we can settle this argument.')
        }
      }
      const label=conf<0?teamLabel:shortName
      const group=conf<0?'':' in Conference '+(conf===0?'A':'B')
      detail=label(teams[season.team])+' rank No. '+(rank+1)+group+' at '+record.wins+'–'+record.losses+'.'
      if(!next){
        detail+=' They miss the playoffs.'
        if(!instant)story=column(conf<0?'Outside the top eight':'Outside the top four',
          'No. '+(rank+1)+' at the finish. I would hate to spend the playoffs in the stands.')
      }else if(next.stage==='quarter'){
        const rival=teams[next.home===season.team?next.away:next.home]
        detail+=' Next up, '+label(rival)+'.'
        if(!instant)story=column('The bracket is set',
          (conf<0?'A quarterfinal with ':'A conference semi with ')+shortName(rival)+'? Save me a spot by the mat.')
      }
    }else{
      const series=season.games.filter(f=>f.stage===fixture.stage && f.score && (f.home===winner||f.away===winner))
      const wins=series.filter(f=>winnerOf(f)===winner).length
      const losses=series.length-wins
      const done=wins===(fixture.stage==='final'?3:2)
      const tally=wins+'–'+losses
      if(done){
        story=fixture.stage==='final'?column('Crown the '+name,
          losses===0?'A sweep in the finals! I would send the whole team up for the trophy.':
            'The title goes to '+name+' in '+(wins+losses)+'. I want the rematch on opening day.'):
          column(playoffHeadline(season,winner,fixture.stage==='quarter'),
            losses===0?'A '+tally+' sweep. I would hate to draw '+name+' next.':
              'Two wins in three games. I would give '+name+' the night off.')
      }else if(wins===losses){
        story=column('Even again at '+tally,
          'Tied '+tally+'. Clear my calendar for Game '+(fixture.round+1)+'.')
      }else if(wins<losses){
        story=column(name+' stay alive',
          'Still down '+tally+', but I would hate to give '+name+' another chance.')
      }else{
        story=column(name+' take control',
          name+' lead '+tally+'. My advice for '+shortName(b)+'? Watch this one again tonight.')
      }
      if(instant)story.opinion='A rear redirect in the playoffs? I would watch that shot all summer.'
      detail=teamLabel(a)+(done?' won the series ':wins===losses?' tied the series ':wins>losses?' lead the series ':' trail in the series ')+tally+'.'
      if(next)detail+=' '+shortName(teams[next.home])+' host Game '+next.round+'.'
    }
    for(const f of season.games){
      if(f===fixture||!f.score||f.stage!==fixture.stage||f.round!==fixture.round)continue
      rows.push([teams[f.away].short+' '+f.score[1],teams[f.home].short+' '+f.score[0]])
    }
    if(rows.length)sidebar='Around the NDL'
    else{
      sidebar='Series results'
      for(const f of season.games){
        if(!f.score||f.stage!==fixture.stage||!(f.home===winner||f.away===winner))continue
        const side=f.home===winnerOf(f)?0:1
        rows.push(['Game '+f.round,teams[winnerOf(f)!].short+' '+f.score[side]+'–'+f.score[other(side)]])
      }
    }
  }else if(game){
    if(a.logo===b.logo&&!instant)story=column((winner===0?'Home':'Away')+' side wins the derby',
      'Two identical rosters at '+venue+'. I had to check the jerseys twice.')
    for(const key of ['assists','rebounds','steals','blocks','turnovers'] as const){
      const totals=[winner,loser].map(t=>game.players.reduce((n,p)=>n+(t===p.team?game.ref.stats[p.id][key]:0),0))
      rows.push([key,totals.join(' / ')])
    }
    sidebar=a.short+' / '+b.short
    const opponent=teamLeader(game,other(first))
    if(!detail && opponent.line.points)detail=opponent.player.name+' led '+teamLabel(b)+' with '+opponent.line.points+
      (opponent.line.points===1?' point.':' points.')
    else if(!detail&&!lost)detail=teamLabel(b)+' could not get on the board.'
  }
  if(forfeit){
    story=column(name+' win by forfeit',
      'A win in the books for '+name+'. I would have loved to see this one with both teams at full strength.')
    lead=teamLabel(b)+' could not field two players. The NDL awarded '+a.short+' a 1–0 win.'
  }
  const league=season&&fixture?leagueNews(season,fixture):undefined
  if(league)issue='Year '+season!.franchise!.year+' • '+league.label
  return {...story,byline,issue,lead,detail,court,sidebar,rows,league,winning:a,losing:b,won,lost,instant,forfeit,simulated:!game}
}
