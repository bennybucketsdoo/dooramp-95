import type { LineScore, Pair, TeamId } from '../shared.ts'
import type { Game } from './model.ts'

/** A whistle at 0:00 can still be reviewed. Keep corrections in the
 * finished quarter until an inbound or shoot-off starts the next one.
 * The four regulation columns stay visible throughout repeated overtimes. */
export function periodScores(g:Game):Pair<number[]> {
  const rows:Pair<number[]>=[[0,0,0,0],[0,0,0,0]]
  if(g.ref.period>4)for(const row of rows)row.push(0)
  let column=0,ended=false
  for(const e of g.ref.events){
    if(e.kind==='period')ended=true
    if(ended&&(e.kind==='restart'||e.kind==='opening')){
      column=Math.min(column+1,rows[0].length-1)
      ended=false
    }
    if(e.kind!=='score'&&!(e.kind==='review'&&e.stat==='void'))continue
    const team=e.team??(e.player!=null?g.players[e.player].team:undefined)
    if(team!=null)rows[team][column]+=e.value??0
  }
  return rows
}

const support=(line:LineScore)=>line.assists+line.steals+line.blocks+line.rebounds

// Include substitutes. The scorer of an instant win takes the honors.
// Otherwise points lead, with two-way contributions breaking scoring ties.
export function teamLeader(g:Game,side:TeamId){
  const stats=g.ref.stats
  const player=g.players.filter(p=>p.team===side).reduce((a,b)=>{
    const x=stats[a.id],y=stats[b.id]
    const edge=y.specials-x.specials||y.points-x.points||support(y)-support(x)||
      Number(b.active)-Number(a.active)
    return edge>0?b:a
  })
  const line=stats[player.id]
  const extras=[
    [line.assists,'AST'],[line.steals,'STL'],[line.blocks,'BLK'],[line.rebounds,'REB'],
  ] as const
  const [count,kind]=extras.reduce((a,b)=>a[0]>=b[0]?a:b)
  const made=line.made.reduce((a,b)=>a+b),taken=line.attempts.reduce((a,b)=>a+b)
  const extra=count||!taken?count+' '+kind:made+'/'+taken+' SHOTS'
  return {player,line,extra,contributed:line.points>0||count>0}
}
