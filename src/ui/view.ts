import type { Guidance, Tutorial } from '../practice/tutorial.ts'
import type { Snapshot } from '../shared.ts'
import type { Game } from '../game/model.ts'
import type { Highlight, Replay } from '../game/replay.ts'
import type { GamePlayback, ReplayArchive } from '../game/archive.ts'
import type { Controls, Nav } from './input.ts'
import type { Preferences } from './settings.ts'
import type { Ctx } from './pixel.ts'
import type { SeasonBook } from '../seasonSaves.ts'
import type { SeasonSettings } from '../season.ts'
import type { TradeScreen } from './trades.ts'
import type { OnlineClient } from '../online/client.ts'

export type Page='home'|'seasonSlots'|'seasonExtras'|'seasonSetup'|'seasonHub'|'seasonDraft'|'seasonStage'|'seasonTrade'|'seasonConfirm'|'news'|'matchup'|'courts'|'tour'|'options'|'controls'|'lessons'|'game'|'interval'|'replay'|'pause'|'result'|
  'stats'|'remap'|'rename'|'lineup'|'plans'|'sub'|'benWarning'|'quit'|'chooser'|'crowd'|'hustle'|'celebrations'|'throws'|'assists'|'paper'|'online'|
  'join'|'room'|'roomSettings'|'remotePause'|'remoteResult'|'remoteSubs'|'remotePlans'|'invite'
export interface Layer {
  page:Page; row:number; tab:number; note:string
  trade?:TradeScreen
  seasonSettings?:SeasonSettings
  newsPage?:number
  paperRead?:boolean
  paperPages?:number
  confirmBen?:boolean
  elapsed?:number; paused?:boolean; opening?:number; entered?:number
}
export interface HitArea {x:number;y:number;w:number;h:number;row:number;action?:Nav}
export interface Clip {
  highlight?:Highlight
  full?:GamePlayback
  frames:Snapshot[]; tick:number; speed:number; paused:boolean; name:string
  classic:boolean; repeat:boolean; zoom:boolean
}
export interface LessonState extends Guidance {
  name:string; goal:string; keys:string; hint:string; message:string; result:'playing'|'success'|'miss'
  end?:number
}
export interface View {
  seasons:SeasonBook
  archive:ReplayArchive
  ctx:Ctx; cover:HTMLImageElement; prefs:Preferences; input:Controls; now:number; intro:number
  humans:0|1; stack:Layer[]; layer:Layer; targets:HitArea[]
  online:OnlineClient
  remoteSeat?:number
  game:Game; tape:Replay; clip:Clip|null; debug:boolean; lesson:LessonState|null
  tip:string;tipUntil:number; names:string[]; editing:string; binding:boolean
  tutorial:Tutorial
}
export function area(v:View,row:number,x:number,y:number,w:number,h:number,action:Nav='ok'){
  v.targets.push({row,x,y,w,h,action})
}
