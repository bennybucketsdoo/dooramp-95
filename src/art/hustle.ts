import type { Pair, Vec } from '../shared.ts'
export type { Hustle } from '../shared.ts'

// Torso adjustments are offsets from the normal stride or jump. Hand
// and leg targets use absolute player-local feet before the IK solve.
export interface Gesture {
  lean:number; tilt:number; twist:number; shift:number; drop:number
  hands:Pair<Vec>; handWeight:number
  legs?:Pair<Vec>; legWeight?:Pair<number>; pitch?:Pair<number>
  kneePoles?:Pair<Vec>
  poles?:Pair<Vec>; open?:Pair<number>; curl?:Pair<number>
  head?:Vec; headWeight?:number; knee?:Vec; kneeWeight?:number
}
