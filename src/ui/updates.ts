export const version='V1.7.0-beta.2'
export const releaseLabel=version.replace('.0-beta.',' BETA ')

// At native resolution each story has space for three 34-character lines.
type Story=readonly [title:string,...lines:string[]]
type Page=readonly [heading:string,first:Story,second:Story,third:Story]
export const updates:readonly Page[]=[
  ['Beta 2 • Game day',
    ['Green means go','On mobile, tap Kick or let go of','Release when it glows green. Set','Touch size in Options.'],
    ['Team play','CPU defenders cover passing lanes.','Teammates spread out to give','the ball carrier more room.'],
    ['Close finishes','Look for reactions to misses and','calls. Fans clap more in close','fourth quarters and overtime.'],
  ],
  ['Controls and clock',
    ['Mobile controls','Buttons change as you play.','Hold Drop through Pop Up. Look','for Block and Steal on defense.'],
    ['League clock','The clock starts when the ball','hits the tramp and pauses when','it hits the ground outside.'],
    ['CPU changes','CPU headers for 3 are rare.','Pick Easy at Team Select for a','more forgiving opponent.'],
  ],
  ['Player looks',
    ['58 players','All 15 rosters have new looks.','Find Ben in his propeller hat','and Casey with long blond hair.'],
    ['Team photos','Open Team Photos to turn the','lineup through eight angles or','zoom in on any team.'],
    ['On the court','Jerseys fit higher at the neck.','Look for four custom builds,','including Orion and Copper.'],
  ],
  ['Match reactions',
    ['Faces and hair','Hair swings on landing. Players','blink, grit their teeth and grin','after a score.'],
    ['The Huntsman',"Watch Eli's edge save with both",'hands down and legs out wide.','See Defense & Hustle, clip 9.'],
    ['In Replay Booth',"See Los Vatos and Frank's FNPHTW",'in Celebrations. Open Crowd Cam','to watch a wave cross the court.'],
  ],
  ['Cover and courts',
    ['Cover athlete','David Anderegg goes airborne in',"his No. 9 jersey for the BDT's.",'Catch his scissor kick at home.'],
    ['Money Down the Drain','Go to The Berry Farm, court 13.','Look below the tractor to see','where the money goes.'],
    ['Rebuilt domes','Ten feet and a full lower row of','triangles on every court. Aim and','shoot just like before.'],
  ],
]
export const newsPages=updates.length

// The gallery opens separately so the latest changes are always first.
export const photoClubs=[
  'scooters','kruck','vatos','sharks','berries','hoppers',
  'mice25','jackracker','bobblers','titans','kings','fredholers','bdt','reapers','mice',
] as const
