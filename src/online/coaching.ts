import type { Game } from '../game/model.ts'
import type { TeamId } from '../shared.ts'

// Eligibility for the menu and room. The referee still checks the final
// request, including player identity, Ben confirmation and shooter locks.
export function timeoutAllowed(g:Game,team:TeamId):boolean{
  const r=g.ref
  return r.timeout===null && !r.penalty && r.possession===team && r.timeouts[team]>0 &&
    (r.phase==='stoppage'||r.phase==='inbound')
}

export function subsAllowed(g:Game):boolean{
  const r=g.ref
  return r.phase!=='final' && !r.penalty && (r.timeout!=null || r.phase==='period' ||
    !!r.freeThrow || r.phase==='freeThrow' && !g.attempting && !r.attempt?.released)
}
