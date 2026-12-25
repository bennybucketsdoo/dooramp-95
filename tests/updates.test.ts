import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { newsPages, releaseLabel, updates, updatesLabel, version } from '../src/ui/updates.ts'
import { width } from '../src/ui/pixel.ts'

test('release notes fit the native menu without clipping or squeezing',()=>{
  for(const [page,[heading,...stories]] of updates.entries()){
    assert.ok(width(updatesLabel(page),2.25)<=80,updatesLabel(page))
    assert.ok(width(heading,2.45)<=319,heading)
    for(const [title,...lines] of stories){
      assert.ok(width(title,2)<=310,title)
      assert.ok(lines.length>=1&&lines.length<=3,title)
      for(const line of lines)assert.ok(width(line,1.58)<=321,line)
    }
  }
})

test('What’s New covers the revamped teams and keeps the previous pages labeled v1.8',()=>{
  const [injuries,league,play,alley,crowd,franchise,playoffs,trades,classes,extras,...current]=updates.filter((_,i)=>updatesLabel(i)==='V1.9')
  for(const term of ['Minor injuries','1 to 3 games','career','forfeit 1-0'])assert.ok(injuries.flat().join(' ').includes(term))
  for(const term of ['Trade offers','NDL News','Draft night','22 games','QTR'])assert.ok(league.flat().join(' ').includes(term))
  for(const term of ['CPU Coach','Manual switching','Header scoring'])assert.ok(play.flat().join(' ').includes(term))
  for(const term of ['Alley Oop','Catch the return','self header','Spens','Dome shots'])
    assert.ok(alley.flat().join(' ').includes(term),term)
  for(const term of ['Crowd Cam','Recess Rally','Bobcat Paws','16 team courts','Home Court'])
    assert.ok(crowd.flat().join(' ').includes(term),term)
  assert.equal(franchise[0],'Franchise Mode')
  for(const term of ['Finn Anderegg','first pick','Three rounds','Year 2','Cut back to eight'])
    assert.ok(franchise.flat().join(' ').includes(term))
  for(const term of ['16 teams','Four spots per conference','Sim Game','starters'])
    assert.ok(playoffs.flat().join(' ').includes(term))
  assert.equal(extras[0],'Franchise Extras')
  for(const term of ['next two drafts','counteroffer','playoffs'])assert.ok(trades.flat().join(' ').includes(term))
  for(const term of ['30, 20, 15, 15, 10, then 10','Randy F.','Year 10'])assert.ok(classes.flat().join(' ').includes(term))
  for(const term of ['100 draftable players','33 more players','Evan Kuhnke','Q and E','Baby Oil','Daniel McCullough'])
    assert.ok(extras.flat().join(' ').includes(term),term)
  assert.deepEqual(current.map(page=>page[0]),['Scooter Cutters','Centerville Sharks','Grasshoppers','Midwood Berry Pickers','KruckBuckles','Vatos','Midville Stallions','Sleepy Hills Bobcats'])
  assert.ok(current[0].flat().join(' ').includes('Tyler Herd'))
  for(const player of ['Benson Macklemore','Rodrick Hemsworth'])
    assert.ok(current[1].flat().join(' ').includes(player))
  for(const player of ['Dakary Simons','Markus Johnson','Zach Collier','Max Culligan','Langston Crawford','Isaac Smith'])
    assert.ok(current[2].flat().join(' ').includes(player))
  for(const player of ['Alwick Inglewood','Marcus Eubanc','Arnold Smitts','Kenny Smith','Thannagon Inglewood','Carter Thompson','Tyler Thueson'])
    assert.ok(current[3].flat().join(' ').includes(player))
  for(const term of ['Doofus Kruckbuckles','John Spuns','David Dooey','Mickey Houston','???','shadow'])
    assert.ok(current[4].flat().join(' ').includes(term))
  for(const player of ['Marcus Lopez','Bernardo Lopez','Ben Quadernos','Denize Rodrigez','Pedro Martinez','Dan Johnson'])
    assert.ok(current[5].flat().join(' ').includes(player))
  for(const term of ['Midville Elementary','Markus Smith','Mack Seymour','Arthur Moore','Ricky Berg'])
    assert.ok(current[6].flat().join(' ').includes(term))
  for(const term of ['Pine Hollow','Tony Patchouli','Justin Barrington','22 games','Older saves'])
    assert.ok(current[7].flat().join(' ').includes(term))
  for(let page=current.length+10;page<newsPages;page++)assert.equal(updatesLabel(page),'V1.8')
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
  assert.equal(releaseLabel,'V1.9 BETA 2')
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log.replace('v'+manifest.version,''),/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
