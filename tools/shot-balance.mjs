// One full League exhibition per ordered pairing. Count actual contacts and
// scoring events, including goals awarded on defensive violations.
import { createGame } from '../src/game/flow.ts'
import { stepGame } from '../src/game/step.ts'
import { teams } from '../src/fixture.ts'
import { reconcile } from '../src/rules/index.ts'
import assert from 'node:assert/strict'

const totals={games:0,goals:0,attempts:[0,0,0],makes:[0,0,0],steals:0,blocks:0,drops:0,footContacts:0,dropMakes:0}
for(let home=0;home<teams.length;home++)for(let away=0;away<teams.length;away++){
  if(home===away)continue
  const g=createGame({home,away,humans:0,seed:1400+home*teams.length+away})
  for(;g.ref.phase!=='final'&&g.tick<240000;){
    stepGame(g)
    if(g.ref.review?.shot?.action==='dropkick' && g.ref.events.at(-1)?.tick===g.tick &&
      g.ref.events.slice(-6).some(e=>e.tick===g.tick&&e.kind==='score'))totals.dropMakes++
    for(const c of g.contacts){
      if(c.action==='dropkick')totals.footContacts++
      if(c.action==='bobble'&&c.kind==='release'&&g.agents[c.player].drop==='dropkick')totals.drops++
    }
  }
  const r=g.ref
  assert.equal(r.phase,'final')
  assert.deepEqual(reconcile(r.events),{score:r.score,stats:r.stats})
  totals.games++
  for(const p of r.stats){
    totals.steals+=p.steals
    totals.blocks+=p.blocks
    for(let i=0;i<3;i++){
      totals.attempts[i]+=p.attempts[i]
      totals.makes[i]+=p.made[i]
      totals.goals+=p.made[i]
    }
  }
}
console.log(JSON.stringify(totals))
