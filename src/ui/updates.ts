export const version='V1.8.0-beta.1'
export const releaseLabel='V1.8 BETA 1'

// At native resolution each story has space for three 34-character lines.
type Story=readonly [title:string,...lines:string[]]
type Page=readonly [heading:string,first:Story,second:Story,third:Story]
export const updates:readonly Page[]=[
  ['NDL News',
    ['Sid at Courtside','Read Sid’s take after each game.','Turn NDL News off in Options','to skip the front page.'],
    ['Self headers','Press J + I or tap Bobble + Drop','with a live ball. Toss it up','and head it yourself for two.'],
    ['Clean headers','Pass to your teammate for a','hands-free header worth three.','Use K + I or Pass + Drop.'],
  ],
  ['Around the yard',
    ['Charge your jump','Off the ball, hold Jump as you','land to stop bouncing. Release','for a higher leap.'],
    ['New dome','Look for the raised crown and','towels tucked behind the bars.','The goal is the same size.'],
    ['Chair toss','Jack Baker throws a chair after','a loss. See the move in Replay','Booth under Celebrations.'],
  ],
  ['Season Mode',
    ['One league','Choose from 15 teams, including','both Murray Mice rosters. Set','quarter length and difficulty.'],
    ['Home and away','Play each opponent twice. Take','the court or simulate your next','game from the season overview.'],
    ['Save slots','Three slots keep your lineups','and results on this device.','Finished games save automatically.'],
  ],
  ['Road to the title',
    ['Standings','Track wins, losses and point','differential. The top eight earn','a spot in the playoffs.'],
    ['Playoff bracket','Win two games to advance in the','quarterfinals and semifinals.','The higher seed hosts Game 1.'],
    ['Championship','First to three wins takes the','title. Reopen a completed slot','to see the final bracket.'],
  ],
  ['Player ratings',
    ['New ratings','All 39 roster spots on the 2025','and 2026 teams have new ratings.','See them in Set Starters.'],
    ['Pop Ups','POP replaces Passing. It helps','with knee and head pop-ups. Ball','Control steadies moving passes.'],
    ['Overall','Shooting and Defense count twice.','Ball Control counts 1.5 times.','Stamina (1-3) is separate.'],
  ],
]
export const newsPages=updates.length

// The gallery opens separately so the latest changes are always first.
export const photoClubs=[
  'scooters','kruck','vatos','sharks','berries','hoppers',
  'mice25','jackracker','bobblers','titans','kings','fredholers','bdt','reapers','mice',
] as const
