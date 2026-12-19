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

test('What’s New opens on v1.7.1 and keeps photos separate from the changes since 1.6',()=>{
  assert.equal(releaseLabel,'V1.7.1')
  assert.equal(newsPages,updates.length)
  assert.equal(photoClubs.length,15)
  assert.equal(updates[0][0],'Game day highlights')
  assert.doesNotMatch(updates.flat(2).join(' '),/\b(alpha|beta)\b/i)
  const text=updates.flat(2).join(' ')
  for(const item of ['Green means go','Touch size','Team play','Close finishes','Mobile controls','League clock','CPU changes','58 players','The Huntsman','Rebuilt domes'])
    assert.ok(text.includes(item),item)
  for(const retired of ['Home courts','The v1.5 rosters','Six new teams','Quarter breaks'])
    assert.ok(!text.includes(retired),retired)
})

test('the title matches the release and the update log fits a 2000-character post',()=>{
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log,/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
