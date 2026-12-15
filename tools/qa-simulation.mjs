// node tools/qa-simulation.mjs [first seed] [number of matches] [max ticks per match]
// Exercise mixed human inputs, the other seat, and stoppage commands. Each
// match has its own input RNG so a failing seed can be run by itself.
import assert from 'node:assert/strict'
import { teams } from '../src/fixture.ts'
import { bios } from '../src/game/roster.ts'
import { defaults, matchSettings, plans } from '../src/ui/settings.ts'
import { command, createGame, restartTeam, stopped } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { assistKeys } from '../src/game/assists.ts'
import { reconcile } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'

const first=Number(process.argv[2]??1), count=Number(process.argv[3]??24)
const limit=Number(process.argv[4]??50000)
if (!Number.isSafeInteger(limit) || limit<1) throw Error('Expected a positive tick limit')
if (!Number.isSafeInteger(first) || !Number.isSafeInteger(count) || first<0 || count<1)
  throw Error('Expected a nonnegative first seed and a positive match count')

const totals={matches:0,finished:0,frames:0,periods:0,mostPeriods:0,longestGame:0,cappedSeeds:[],commands:{},actions:{}}
const tally=(record,key)=>{ record[key]=(record[key]??0)+1 }

function run(seed) {
  let state=seed
  const chance=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  const humans=seed%2+1, home=seed%teams.length, away=Math.floor(seed/teams.length)%teams.length
  const prefs={...defaults(),home,away,benny:!!(seed&1)}
  for(const [side,team] of [home,away].entries()){
    prefs.tactics[side][team]=plans[Math.floor(seed/(side?4:1))%plans.length]
    const n=bios(teams[team]).length, first=Math.floor(chance()*n)
    prefs.lineups[side][team]=[first,(first+1+Math.floor(chance()*(n-1)))%n]
  }
  Object.assign(prefs.config,{assisted:!!((seed>>1)%2),bricks:!!(seed&1),
    assists:Object.fromEntries(assistKeys.map((key,i)=>[key,!!((seed*13) & (1<<i))])),
    quarter:7+seed%9,overtime:3+seed%17,buffer:[0,20,36][(seed>>1)%3],
    difficulty:['rookie','pro','allstar'][seed%3]})
  const g=createGame({humans,seed,...matchSettings(prefs)}), r=g.ref
  const keys=[neutral(),neutral()]
  let phaseStart=0, lastScoreStart=-1, event=0
  function send(cmd) {
    const ok=command(g,cmd)
    if (ok) tally(totals.commands,cmd.kind)
    return ok
  }
  function restart() {
    if (r.penalty && chance()<.32) return send({kind:'decline'})
    const team=restartTeam(g)
    if (r.review && chance()<.04) send({kind:chance()<.05?'computer':'challenge',team})
    if (r.freeThrow || (chance()<.23 && send({kind:'timeout',team}))) {
      const active=r.active.filter(id=>g.players[id].team===team)
      const reserves=g.players.filter(p=>!p.active && p.team===team)
      const into=reserves[Math.floor(chance()*reserves.length)].id
      send({kind:'sub',out:active[chance()<.5?0:1],into})
      if (r.timeout!==null) send({kind:'resume'})
    }
    if (r.phase!=='final') send({kind:'next'})
  }
  function input(team,t,prev) {
    if (r.attempt && r.shooter===g.controlled[team] && !r.openingRebound) {
      const age=t-g.start
      return {...neutral(),shoot:age>=2 && age<61}
    }
    if (r.phase==='inbound' && r.possession===team)
      return {...neutral(),pump:chance()<.75,pass:chance()<.1}
    if (chance()>=.069 && g.tick && prev===r.phase) return keys[team]
    const movement=chance(), x=Math.floor(3*chance())-1, y=Math.floor(3*chance())-1
    return {x:movement<.1?0:x,y:movement<.1?0:y,pump:chance()<.18,mod:chance()<.16,
      redirect:chance()<.3,toss:chance()<.33,shoot:chance()<.25,pass:chance()<.13}
  }
  try {
    // Random two-seat games can tie repeatedly. Cap the sample by frame
    // count and report the actual number of finals.
    for (let t=1;t<=limit && r.phase!=='final';t++) {
      const clock=r.clock, period=r.period, prev=r.phase
      if (stopped(g)) restart()
      if (r.phase==='final') break
      for (let team=0;team<humans;team++) keys[team]=input(team,t,prev)
      stepGame(g,keys)
      assert.equal(g.tick,t)
      assert.ok(r.clock>=0 && (period!==r.period || r.clock<=clock),'clock increased within period')
      if (prev!==r.phase) phaseStart=t
      if (r.attempt) assert.ok(t-phaseStart<3000,'opening or free throw stalled')
      for (const c of g.contacts) {
        assert.equal(c.tick,t)
        if (c.action) tally(totals.actions,c.action)
      }
      for (;event<r.events.length;event++) if (r.events[event].kind==='score') {
        assert.notEqual(g.start,lastScoreStart,'two awards on one play')
        lastScoreStart=g.start
      }
      assert.equal(r.active.length,4)
      assert.ok(r.active.every(id=>g.players[id].active))
      assert.equal(g.players.filter(p=>p.active).length,4)
      assert.ok(g.players.every(p=>p.energy>=0 && p.energy<=100),'invalid energy level')
      if(g.ball.omega)assert.ok(Number.isFinite(g.ball.omega.x+g.ball.omega.y+g.ball.omega.z),'invalid spin')
      for (const [team,id] of g.controlled.entries()) {
        if (team>=humans) assert.equal(id,null)
        else assert.ok(r.active.includes(id) && g.players[id].team===team,'inactive or wrong-side control')
      }
      if (!stopped(g)) {
        assert.equal(g.ball.holder,r.holder)
        if (r.holder!==null) {
          assert.ok(r.active.includes(r.holder))
          assert.equal(g.players[r.holder].team,r.possession)
          if (r.possession<humans) assert.equal(g.controlled[r.possession],r.holder)
        }
      }
      assert.ok(Number.isFinite(g.ball.p.x+g.ball.p.y+g.ball.p.z),'non-finite ball position')
    }
    assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
    for (const row of r.stats) assert.ok(row.made.every((n,i)=>n>=0 && n<=row.attempts[i]))
    if (r.phase==='final') {
      assert.notEqual(r.winner,null)
      totals.finished++
    } else {
      assert.ok(r.period>4,'regulation stalled')
      totals.cappedSeeds.push(seed)
    }
    totals.mostPeriods=Math.max(totals.mostPeriods,r.period)
    totals.longestGame=Math.max(totals.longestGame,g.tick)
    totals.matches++
    totals.frames+=g.tick
    totals.periods+=r.period
  } catch (error) {
    console.error({seed,tick:g.tick,period:r.period,phase:r.phase,keys,recent:r.events.slice(-5)})
    throw error
  }
}
for (let i=0;i<count;i++) run(first+i)
console.log(totals)
