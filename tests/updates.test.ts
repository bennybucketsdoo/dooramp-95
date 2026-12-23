import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { newsPages, photoClubs, releaseLabel, updates, version } from '../src/ui/updates.ts'
import { width } from '../src/ui/pixel.ts'

test('release notes fit the native menu without clipping or squeezing',()=>{
  for(const [heading,...stories] of updates){
    assert.ok(width(heading,2.45)<=319,heading)
    for(const [title,...lines] of stories){
      assert.ok(width(title,2)<=310,title)
      assert.ok(lines.length>=1&&lines.length<=3,title)
      for(const line of lines)assert.ok(width(line,1.58)<=321,line)
    }
  }
})

test('What’s New opens on NDL News and keeps team photos separate',()=>{
  assert.equal(releaseLabel,'V1.8 BETA 1')
  assert.equal(newsPages,updates.length)
  assert.equal(photoClubs.length,15)
  assert.equal(updates[0][0],'NDL News')
  assert.ok(updates.some(page=>page[0]==='Season Mode'))
  assert.doesNotMatch(updates.flat(2).join(' '),/\b(alpha|beta)\b/i)
  const text=updates.flat(2).join(' ')
  for(const item of ['One league','Home and away','Save slots','Standings','Playoff bracket','Championship','Player ratings','Pop Ups','Stamina'])
    assert.ok(text.includes(item),item)
  for(const retired of ['Home courts','The v1.5 rosters','Six new teams','Quarter breaks'])
    assert.ok(!text.includes(retired),retired)
})

test('the title matches the release and the update log fits a 2000-character post',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log.replace('v'+manifest.version,''),/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
