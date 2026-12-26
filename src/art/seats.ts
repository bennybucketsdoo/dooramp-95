import type { Snapshot } from '../shared.ts'

export const seatColors=['#ffca36','#6bf7b4','#5fe8ff','#d5acff']
type Slots=Pick<Snapshot,'controlled'|'seats'>
export const seatPlayers=(s:Slots)=>s.seats?.map(seat=>seat.connected?seat.player:null)??s.controlled
export const markerIndex=(s:Slots,id:number)=>s.seats?.findIndex(seat=>seat.connected && seat.player===id)??s.controlled.indexOf(id)
