import type { CourtChoice } from '../courts.ts'
import { PRESET } from '../preset.ts'
import type { Input, Multiplayer, Pair, TeamId, Tactic } from '../shared.ts'
import type { Game } from '../game/model.ts'
import type { FramePacket } from './match.ts'

// The room build suffix separates incompatible clients between game releases.
// The relay package checks the complete protocol identifier in its bundle.
export const protocol='2.1.0-alpha.1'
export const gameVersion=protocol.replace(/-room\d+$/,'')
export const codeAlphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const quarters=[15,30,60,90,120,180,240,300]
export const overtimes=[10,15,30,45,60,90,120,180]
export const socketPath='/rooms'
export const defaultPort=9595

export interface Settings {
  mode:Multiplayer
  home:number;away:number
  lineups:Pair<Pair<number>>
  court:CourtChoice
  rules:'league'|'classic'
  quarter:number;overtime:number
  difficulty:'rookie'|'pro'|'allstar'
  benny:boolean
}
export interface Member {id:string;seat:number;ready:boolean;rematch?:boolean;proof?:string;winterdomeUnlocked?:boolean}
export interface Room {
  code:string;host:string;settings:Settings;members:Member[]
  migrating?:boolean
  phase:'lobby'|'countdown'|'playing'|'final'
}
export type LobbyAction =
  | {type:'create';version:string;mode:Multiplayer;winterdomeUnlocked?:boolean}
  | {type:'join';version:string;code:string;winterdomeUnlocked?:boolean}
  | {type:'settings';patch:Partial<Settings>}
  | {type:'seat';seat:number}
  | {type:'ready';ready:boolean}
  | {type:'rematch';yes:boolean}
  | {type:'start'} | {type:'leave'}
export type CoachAction=
  | {kind:'timeout'} | {kind:'resume'}
  | {kind:'sub';out:number;into:number;confirmBen?:boolean}
  | {kind:'plan';tactic:Tactic}
export type InputPacket={type:'input';seq:number;input:Input}
export interface Restore {game:Game;connected:number[]}
export interface BrowserBackup {room:Room;id:string;game?:Game}
export type HostCommand=
  | {type:'hostStart';settings:Settings;restore?:Restore;winterdomeUnlocked?:boolean}
  | {type:'hostPlay'}
  | {type:'hostInput';seat:number;packet:InputPacket}
  | {type:'hostCoach';seat:number;action:CoachAction}
  | {type:'hostSeat';seat:number;connected:boolean}
export type HostReply=
  | {type:'hostFrame';data:FramePacket;final?:boolean}
  | {type:'hostError';seat:number;message:string}
  | {type:'hostFailed'}
export type ClientMessage={type:'pong';seq:number}|LobbyAction|InputPacket|HostReply|{type:'coach';action:CoachAction}|{type:'reopen'}|{type:'resume';version:string;code:string;ticket:string;winterdomeUnlocked?:boolean}
export type ServerMessage=HostCommand
  | {type:'ping';seq:number}
  | {type:'latency';ms:(number|null)[]}
  | {type:'handoff'}
  | {type:'room';room:Room;id:string;notice?:string}
  | {type:'error';message:string;fatal?:boolean}
  | {type:'count';seconds:number}
  | {type:'ticket';ticket:string}
  | {type:'frame';data:FramePacket}

export function initialSettings(mode:Multiplayer):Settings{
  return {mode,home:0,away:1,lineups:[[0,1],[0,1]],court:'home',rules:'league',quarter:PRESET.quarter,overtime:PRESET.overtime,
    difficulty:'pro',benny:false}
}
export const capacity=(mode:Multiplayer)=>mode==='duos'?4:2
export const teamFor=(mode:Multiplayer,seat:number):TeamId=>seat<(mode==='versus'?1:2)?0:1
/** A disconnected captain keeps their seat. Their teammate can coach until they return. */
export function canCoach(room:Room,id:string,g:Game){
  const member=room.members.find(m=>m.id===id)
  const seat=member && g.seats?.[member.seat]
  return !!seat?.connected && g.seats!.findIndex(s=>s.team===seat.team && s.connected)===member!.seat
}
export function canPick(room:Room,id:string,side:TeamId){
  if(room.settings.mode==='coop' && side===1)return id===room.host
  const team=room.members.filter(m=>teamFor(room.settings.mode,m.seat)===side)
  return team.sort((a,b)=>a.seat-b.seat)[0]?.id===id
}
export function hostHasTitle(room:Room){
  return room.members.find(m=>m.id===room.host)?.winterdomeUnlocked===true
}
export function canStart(room:Room){
  return room.phase==='lobby' && room.members.length===capacity(room.settings.mode) && room.members.every(m=>m.ready)
}
