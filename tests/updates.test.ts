import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { newsPages, releaseLabel, updates, updatesLabel, version } from '../src/ui/updates.ts'
import { width } from '../src/ui/pixel.ts'

test('release notes fit the native menu without clipping or squeezing',()=>{
  assert.ok(width(updatesLabel,2.25)<=80,updatesLabel)
  for(const [heading,...stories] of updates){
    assert.ok(width(heading,2.45)<=319,heading)
    assert.equal(stories.length,3,heading)
    for(const [title,...lines] of stories){
      assert.ok(width(title,2.2)<=408,title)
      assert.ok(lines.length>=2&&lines.length<=3,title)
      for(const line of lines){
        assert.ok(line && line.trim(),title)
        assert.ok(width(line,2)<=408,line)
      }
    }
  }
})

// Check topics across the whole carousel so reordering a story or wrapping a
// sentence onto another bitmap line doesn't change the meaning of the test.
const notes=updates.flat(2).join(' ')
function covers(...topics:string[]){
  for(const topic of topics)assert.ok(notes.toLowerCase().includes(topic.toLowerCase()),topic)
}

test('What’s New only contains v2.0 release notes',()=>{
  assert.equal(updatesLabel,'V2.0')
  assert.equal(newsPages,updates.length)
  assert.doesNotMatch(notes,/\bv1\.\d|\balpha\b|\bbeta\b|team photos/i)
  assert.doesNotMatch(notes,/Franchise Mode|Franchise Extras|draft classes|draft night|trade offers|Freddie Johnson|Winterdome trophy|Recess Rally|Bobcat Paws|22 games/i)
})

test('online notes explain joining, coaching, local settings and reconnecting',()=>{
  covers('Versus','Co-op','2 vs 2','Host Game','Join Room','code','invite link','Ready Up',
    'Match Settings','overtime','captain','Game Plan','timeout','substitutions','My Settings',
    'ping','new host','countdown','Rejoin Game','automatic connections','rematch')
  assert.doesNotMatch(notes,/Room Service|PeerJS|optional relay/i)
  assert.match(notes,/only human players.{0,40}names|CPU.{0,18}(?:name )?tags.{0,18}(?:hidden|gone|removed)/i)
})

test('controls, shots, practice and team celebrations are covered',()=>{
  covers('Solo','CPU vs CPU','WASD','Space','right-click','left click','gamepad','touch',
    'Tap E','knee pop','steal','block','curved meter','green','free throw','rack','alley-oop',
    'Hold Q','self header','Spens','ground kick','14 lessons','Timing Help','Full Possession',
    'team celebrations','Replay Booth','towels','red tab',"New Year's cover",'fireworks')
})

test('removed options and finishes are identified as retired',()=>{
  assert.match(notes,/replaces Local Versus/i)
  assert.match(notes,/jump charging.{0,14}gone/i)
  assert.match(notes,/headers off passes.{0,60}low-pass kicks are gone/i)
  assert.match(notes,/input buffer.{0,90}removed/i)
  covers('Player 2 bindings','automatic','hand tips','rear redirects','manual bobbles',
    'quick regrabs','Shift combos','manual switching')
})

test('the title matches the release and the update log fits a 2000-character post',()=>{
  assert.equal(releaseLabel,'V2.0.0')
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log.replace('v'+manifest.version,''),/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
