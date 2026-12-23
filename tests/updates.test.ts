import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { newsPages, releaseLabel, updates, updatesLabel, version } from '../src/ui/updates.ts'
import { width } from '../src/ui/pixel.ts'

test('release notes fit the native menu without clipping or squeezing',()=>{
  assert.ok(width(updatesLabel,2.25)<=80,updatesLabel)
  for(const [heading,...stories] of updates){
    assert.ok(width(heading,2.45)<=319,heading)
    for(const [title,...lines] of stories){
      assert.ok(width(title,2)<=310,title)
      assert.ok(lines.length>=1&&lines.length<=3,title)
      for(const line of lines)assert.ok(width(line,1.58)<=321,line)
    }
  }
})

test('What’s New groups all v1.8 changes under one version label',()=>{
  assert.equal(updatesLabel,'V1.8')
  assert.equal(newsPages,updates.length)
  const text=updates.flat(2).join(' ')
  assert.doesNotMatch(text,/\b(alpha|beta|team photos)\b/i)
  const additions=[
    'Winter cover','RAMP thank-you','Christmas Court','Upper goal','Bench Ben','Next quarter',
    'NDL News','Charged jumps','Self headers','Chair Toss','Rebuilt dome',
    'Player ratings','Ball Control','Pop Ups','Stamina','Catch timing',
    'Season Mode','One league','Home and away','Save slots','Standings','Playoff bracket','Championship',
  ]
  for(const item of additions)assert.ok(text.includes(item),item)
  for(const retired of ['Home courts','The v1.5 rosters','Six new teams','Quarter breaks','Clean headers','Last Call','Press C','v1.7'])
    assert.ok(!text.includes(retired),retired)
})

test('the title matches the release and the update log fits a 2000-character post',()=>{
  assert.equal(releaseLabel,'V1.8.0')
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log.replace('v'+manifest.version,''),/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
