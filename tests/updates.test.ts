import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { newsPages, releaseLabel, updates, updatesLabel, version } from '../src/ui/updates.ts'
import { width } from '../src/ui/pixel.ts'

test('release notes fit the native menu without clipping or squeezing',()=>{
  for(let i=0;i<newsPages;i++)assert.ok(width(updatesLabel(i),2.25)<=80,updatesLabel(i))
  for(const [heading,...stories] of updates){
    assert.ok(width(heading,2.45)<=319,heading)
    for(const [title,...lines] of stories){
      assert.ok(width(title,2)<=310,title)
      assert.ok(lines.length>=1&&lines.length<=3,title)
      for(const line of lines)assert.ok(width(line,1.58)<=321,line)
    }
  }
})

test('What’s New covers private rooms, Quick Game and the previous release',()=>{
  assert.equal(updatesLabel(0),'V2.0')
  assert.equal(updatesLabel(1),'V2.0')
  assert.equal(updatesLabel(2),'V2.0')
  const [quick,coaching,rooms,cover,careers,injuries,league,play,alley,crowd,franchise,playoffs,trades,classes,extras,...current]=updates
  for(const term of ['Alpha 3','game plans','rematch','timeout','bench'])
    assert.ok(coaching.flat().join(' ').includes(term),term)
  for(const term of ['Alpha 2','Host Game','link','room code','countdown','CPU'])
    assert.ok(rooms.flat().join(' ').includes(term),term)
  for(const term of ['Beta 1','Solo','CPU vs CPU','Hold Q','Right-click to pass','steal','block'])
    assert.ok(quick.flat().join(' ').includes(term),term)
  assert.doesNotMatch(updates.flat(2).join(' '),/Local Test|Local Versus|Player Slots|Input buffer|Manual switching|Right-click to switch/i)
  for(let i=3;i<newsPages;i++)assert.equal(updatesLabel(i),'V1.9')
  for(const term of ['David','Winterdome trophy','Christmas tree','Replay Booth','last three games','Q or E','timeline'])
    assert.ok(cover.flat().join(' ').includes(term),term)
  for(const term of ['3-5 prime years','2-4 years','Freddie Johnson','100 OVR','Retirement'])
    assert.ok(careers.flat().join(' ').includes(term),term)
  for(const term of ['Minor injuries','1 to 3 games','career','forfeit 1-0'])assert.ok(injuries.flat().join(' ').includes(term))
  for(const term of ['Trade offers','NDL News','Draft night','22 games','QTR'])assert.ok(league.flat().join(' ').includes(term))
  for(const term of ['CPU Coach','Automatic switching','Header scoring'])assert.ok(play.flat().join(' ').includes(term))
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
  assert.equal(newsPages,updates.length)
  const text=updates.slice(3).flat(2).join(' ')
  assert.doesNotMatch(text,/\b(alpha|beta|team photos|v1\.8)\b/i)
  for(const retired of ['Winter update','Ben Rule','At the goal','On the mat','After the game','Player ratings',
    'Ball skills','Season Mode','Road to the title','Home courts','The v1.5 rosters','Six new teams','Quarter breaks','Clean headers','Last Call','Press C','v1.7'])
    assert.ok(!text.includes(retired),retired)
})

test('the title matches the release and the update log fits a 2000-character post',()=>{
  assert.equal(releaseLabel,'V2.0 BETA 1')
  const manifest=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8'))
  assert.equal(version,'V'+manifest.version)
  const log=readFileSync(new URL('../docs/Update log.txt',import.meta.url),'utf8')
  assert.ok(log.includes('v'+manifest.version))
  assert.doesNotMatch(log.replace('v'+manifest.version,''),/\b(alpha|beta)\b/i)
  assert.ok(log.replace(/\r?\n/g,'\r\n').length<2000)
})
