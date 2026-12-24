import { MYSTERY_PLAYER } from '../preset.ts'

// Keep the live rating numeric for gameplay. Only the displayed label changes.
export const ratingLabel=(name:string,value:number|string)=>name===MYSTERY_PLAYER?'???':value
