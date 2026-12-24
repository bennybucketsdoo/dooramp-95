import { draftClass, openingDraft } from '../src/franchise.ts'

// Keep the Alpha 3 board format for migration tests. All named noncaptains
// were available together and the save had no generated players.
export function legacyDraft(){
  const f=openingDraft()
  delete f.development
  f.pool=draftClass.map(([name])=>name)
  return f
}

// Find a repeatable first-year board for a specific player's gameplay test.
export function openingDraftWith(name:string){
  for(let seed=1;seed<=100;seed++){
    const f=openingDraft(seed)
    if(f.pool.includes(name))return f
  }
  throw Error(name+' missing from 100 opening drafts')
}
