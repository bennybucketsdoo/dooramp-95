import { rollInjury } from '../injury.ts'
import { FREDDIE, HZ, PRESET } from '../preset.ts'
import { injuryForfeit } from '../rules/book.ts'
import type { Contact, Player } from '../shared.ts'
import { benchValue, fatigue, limitMobility } from './conditioning.ts'
import { command } from './flow.ts'
import { distance, random, type Game } from './model.ts'

export function isLimited(g:Game,p:Player){
  return g.setup.limited?.[p.team]?.includes(p.name) ||
    g.injuries?.some(i=>i.games===0 && i.name===p.name && i.team===(p.team ? g.setup.away : g.setup.home)) || false
}

function hardImpact(g:Game,c:Contact){
  if(c.player==null)return false
  // A stolen bounce also produces a collision. Only opposing shoulders count.
  if(c.kind==='collision')return c.part==='torso' && c.other!=null &&
    g.players[c.player].team!==g.players[c.other].team && distance(c.before,c.after)>=6
  // The bed absorbs normal rebounds. Use incoming speed because landing on
  // the ground resets the player's vertical velocity immediately.
  return c.kind==='land' && (c.surface==='springs'||c.surface==='ring'||c.surface==='ground') && c.before.z<=-9
}

function bestReserve(g:Game,p:Player):Player|undefined{
  const bench=g.players.filter(b=>b.team===p.team && !b.active && !g.ref.injured?.includes(b.id))
  return bench.sort((a,b)=>Number(isLimited(g,a))-Number(isLimited(g,b)) ||
    benchValue(g,b)-benchValue(g,a))[0]
}

function replace(g:Game,p:Player,sub:Player){
  if(!command(g,{kind:'injury'}))return false
  // The usual substitution path passes on control, possession, air time and
  // pending passes without changing the clock or charging a team timeout.
  const changed=command(g,{kind:'sub',out:p.id,into:sub.id,confirmBen:true})
  command(g,{kind:'resume'})
  return changed
}

/** Check only fresh contacts after the referee has finished the live step. */
export function checkInjuries(g:Game){
  const r=g.ref
  if(!g.setup.injuries || g.practice!=null || r.config.mode!=='league' || r.phase!=='play' || r.timeout!=null ||
     r.shot || r.block || r.penalty || r.freeThrow || r.shooter!=null || g.injuries?.length===2)return
  for(const c of g.contacts){
    if(!hardImpact(g,c))continue
    const stream=g.injuryStream??={rng:Math.imul(g.setup.seed,0x9e3779b1)^0x494e4a52}
    // About twenty eligible impacts in a game with two-minute quarters.
    // Longer games increase exposure, but not in direct proportion to length.
    const roll=random(stream)
    const id=c.kind==='collision' && random(stream)<.5?c.other!:c.player!
    const p=g.players[id],team=p.team?g.setup.away:g.setup.home
    const risk=.003*Math.sqrt(PRESET.quarter/r.config.quarter)*(1+.75*fatigue(p))
    if(roll>=risk)continue
    if(!p.active || p.name===FREDDIE || isLimited(g,p) || g.injuries?.some(i=>i.team===team))continue
    const injury=rollInjury(stream,p.name,team)
    const replacement=injury.games?bestReserve(g,p):undefined
    // A referee restriction on a particular play is never a roster forfeit.
    if(replacement && !replace(g,p,replacement))continue
    g.injuries??=[]
    g.injuries.push(injury)
    if(injury.games===0)limitMobility(p)
    else{
      r.injured??=[]
      r.injured.push(p.id)
      if(!replacement){
        g.forfeit=p.team
        p.active=false
        g.controlled[p.team]=null
        g.ball.holder=null
        g.pass=null
        delete g.alley
        delete g.injuryNotice
        injuryForfeit(r,p.id)
        return
      }
    }
    g.injuryNotice={team:p.team,replacement:replacement?.name,until:g.tick+5*HZ}
    return
  }
}
