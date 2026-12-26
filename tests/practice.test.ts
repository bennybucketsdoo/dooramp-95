import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teams } from '../src/fixture.ts'
import { defaultSetup } from '../src/game/flow.ts'
import { bios } from '../src/game/roster.ts'
import { defaults, matchSettings } from '../src/ui/settings.ts'
import type { Game, Setup } from '../src/game/model.ts'
import { stepGame } from '../src/game/step.ts'
import { createLesson, inspectLesson, lessons, lessonText } from '../src/practice/index.ts'
import { reconcile } from '../src/rules/index.ts'
import { neutral } from '../src/shared.ts'
import type { Action, Input } from '../src/shared.ts'

// Ordinary keyboard / pad actions, no synthetic successful referee events.
function controls(g: Game, lesson: number, elapsed: number): Partial<Input> {
  switch (lesson) {
    case 0: return g.ref.status === 'live' ? {toss:true} : {redirect:true}
    case 1: return {toss:true}
    case 2: return g.players[0].grounded || g.players[0].v.z>0 ? {x:1,y:1,shoot:true} : {}
    case 3: return {pass:elapsed === 0, redirect:true}
    case 4: return {toss:g.ball.holder !== 0 || g.tick - g.agents[0].got >= 4}
    case 5: return {redirect:true}
    case 6: return {shoot:g.players[0].grounded || g.players[0].v.z>0}
    case 7: return {pass:!elapsed,mod:!elapsed,redirect:g.pass?.arrive===g.tick+8}
    case 8: return {mod:true,redirect:g.ref.clamp!==0 || g.players[0].grounded || g.players[0].v.z>0}
    case 9: return {redirect:!elapsed}
    default: throw Error('Unexpected lesson')
  }
}
function run(index: number, input = controls, setup: Setup = defaultSetup) {
  const g = createLesson(index, setup)
  const seen: Action[] = []
  let result = inspectLesson(g)
  assert.equal(g.practice, index)
  assert.equal(g.setup.humans, 1)
  assert.equal(result.result, 'playing')
  for (let t=0; t<510 && result.result === 'playing'; t++) {
    stepGame(g, [{...neutral(), ...input(g,index,t)}, neutral()])
    for (const c of g.contacts) if (c.action && c.action !== 'pump' && c.action !== 'move') seen.push(c.action)
    result = inspectLesson(g)
    assert.ok(result.hint)
  }
  assert.notEqual(result.result, 'playing')
  assert.ok(result.message)
  assert.deepEqual(reconcile(g.ref.events), {score:g.ref.score,stats:g.ref.stats})
  return {g, seen, result}
}

const required: Action[][] = [
  ['mat','pop','catch'], ['bobble','catch'], ['shot'], ['pass','header'],
  ['steal','bobble','catch'], ['save'], ['shot'],
  ['pass','kick'], ['clamp','spens'], ['bobble','header'],
]
const matchups = teams.flatMap((_,home) => teams.map((_,away) => ({home,away})))
for (const [index, lesson] of lessons.entries()) {
  test('Practice ' + (index+1) + ' · ' + lesson.name + ' works across teams, assistance and timing buffers', () => {
    for (const {home,away} of matchups) for (const assisted of [true,false]) for (const buffer of [0,20,36]) {
      const difficulty = buffer === 0 ? 'allstar' : buffer === 20 ? 'pro' : 'rookie'
      const setup: Setup = {...defaultSetup, humans:2, home, away, seed:8888+home,
        config:{...defaultSetup.config, assisted, difficulty, buffer}}
      const before = structuredClone(setup)
      const {g,seen,result} = run(index, controls, setup)
      assert.deepEqual(setup,before)
      assert.deepEqual(g.teams.map(team=>team.logo),[teams[home].logo,teams[away].logo])
      assert.equal(result.result, 'success', [home,away,assisted,buffer,result.message,seen].join(' '))
      assert.ok(required[index].every(action => seen.includes(action)))
      if (index === 0) assert.equal(g.ref.status, 'live')
      if (index === 1) assert.ok(g.players[0].landTick < g.agents[0].got)
      if (index === 2) assert.equal(g.ref.review?.shot?.forwarded, false)
      if (index === 3) {
        assert.equal(g.ref.score[0], 3)
        assert.equal(g.ref.stats[0].assists, 1)
        assert.equal(g.ref.hands[1], false)
      }
      if (index === 4) {
        assert.equal(g.ref.stats[0].blocks, 1)
        assert.equal(g.ref.mustBobble, null)
      }
      if (index === 5) assert.ok(g.recent.some(c => c.kind === 'return'))
      if (index === 6) assert.equal(g.ref.review?.shot?.free, true)
      if (index === 9) {
        assert.equal(g.ref.score[0],2)
        assert.equal(g.ref.review?.shot?.part,'head')
        assert.equal(g.ref.review?.shot?.player,0)
        assert.ok(!seen.includes('pass'))
      }
    }
  })
}

test('every roster entry can lead the ten individual drills from a saved starting lineup', () => {
  const prefs=defaults()
  for(const [home,team] of teams.entries()){
    const list=bios(team)
    prefs.home=home
    for(const [i,[name]] of list.entries()){
      const partner=(i+1)%list.length
      prefs.lineups[0][home]=[i,partner]
      for(const drill of lessons.keys()){
        const {g,result}=run(drill,controls,{...defaultSetup,...matchSettings(prefs)})
        assert.equal(g.players[0].name,name)
        assert.equal(g.players[1].name,list[partner][0])
        assert.equal(result.result,'success',name+' / '+lessons[drill].name+' / '+result.message)
      }
    }
  }
})

test('Miss reasons describe what happened. Retry restores exactly the same checkpoint', () => {
  const wrong: (Partial<Input> & {why: RegExp})[] = [
    {pass:true,why:/MAT/}, {why:/LANDED HOLDING/}, {shoot:true,why:/LINE/},
    {pass:true,why:/CAUGHT/}, {shoot:true,why:/TIPPED|PAST/}, {x:-1,why:/YARD/},
    {shoot:true,why:/LANDING/},
  ]
  for (const [i,{why,...input}] of wrong.entries()) {
    const checkpoint = createLesson(i)
    const {result} = run(i, (_g,_i,t) => i === 2 && t >= 54 ? {} : input)
    assert.equal(result.result,'miss')
    assert.match(result.message,why)
    const retry = createLesson(i)
    assert.deepEqual(retry,checkpoint)
    assert.notEqual(retry.ref,checkpoint.ref)
    assert.equal(run(i).result.result,'success')
  }
})

test('Practice key cues can use custom bindings and gamepad labels without altering prose', () => {
  assert.equal(lessonText('HOLD A FOOT ON BLACK. USE I.',key=>key === 'I'?'RB':'?'),
    'HOLD A FOOT ON BLACK. USE RB.')
  assert.equal(lessonText('K AND I',key=>key === 'K'?'B':'RB'), 'B AND RB')
})
