import { HZ } from '../preset.ts'
import { Match } from './match.ts'
import type { HostCommand, HostReply } from './protocol.ts'

const ticksPerUpdate=HZ/30

/** One room owner's simulation. The relay decides when the countdown ends
 * and identifies the sender of each command. No DOM or network access here. */
export class MatchDriver {
  private send:(reply:HostReply)=>void
  private match?:Match
  private playing=false
  private credit=0
  private steps=0

  constructor(send:(reply:HostReply)=>void){
    this.send=send
  }

  receive(msg:HostCommand):void{
    if(msg.type==='hostStart'){
      const match=new Match(msg.settings,msg.restore,msg.winterdomeUnlocked)
      this.match=match
      this.playing=false
      this.steps=this.credit=0
      this.send({type:'hostFrame',data:match.packet(true)})
      return
    }
    const match=this.match
    if(!match)return
    if(msg.type==='hostPlay'){
      this.playing=true
      return
    }
    const seats=match.game.seats!,seat=seats[msg.seat]
    if(!Number.isInteger(msg.seat)||!seat)return
    if(msg.type==='hostSeat'){
      // A new socket can replace a still-open one. Always clear stale
      // controls and sequence numbers, then give everyone the same baseline.
      match.disconnect(msg.seat)
      if(msg.connected)match.reconnect(msg.seat)
      this.send({type:'hostFrame',data:match.packet(msg.connected)})
      return
    }
    if(!this.playing)return
    if(msg.type==='hostInput'){
      match.receive(msg.seat,msg.packet)
      return
    }
    if(msg.type==='hostCoach'){
      const captain=seats.find(s=>s.team===seat.team && s.connected)
      if(captain!==seat){
        this.send({type:'hostError',seat:msg.seat,message:'Only the team captain can coach'})
        return
      }
      try{
        match.coach(seat.team,msg.action)
      }catch(error){
        this.send({type:'hostError',seat:msg.seat,message:error instanceof Error?error.message:'Invalid coaching action'})
      }
    }
  }

  advance(elapsedMs:number,coalesce=false):void{
    const match=this.match
    if(!match || !this.playing || !Number.isFinite(elapsedMs) || elapsedMs<=0)return
    this.credit+=elapsedMs*HZ
    while(this.credit>=1000){
      this.credit-=1000
      match.step()
      if(match.game.ref.phase==='final'){
        this.playing=false
        this.match=undefined
        // A guest rejoining on this exact tick may lack the previous frame.
        this.send({type:'hostFrame',data:match.packet(true),final:true})
        return
      }
      // Count room steps even when a timeout freezes the game clock. If a
      // worker woke late, create only the last due delta. Skipping after
      // packet() would break the baseline needed to apply the next patch.
      if(++this.steps%ticksPerUpdate===0 && (!coalesce || this.credit<1000*ticksPerUpdate))
        this.send({type:'hostFrame',data:match.packet()})
    }
  }
}
