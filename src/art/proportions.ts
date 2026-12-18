import type { Look } from './appearance.ts'

// Art only. Length scales the standing skeleton. The other factors shape
// the uniform and limb radii independently, without scaling a finished sprite.
export const proportions={
  standard:  {length:1,   shoulders:1,   waist:1,    hips:1,   limbs:1},
  small:     {length:.82, shoulders:.83, waist:.82,  hips:.84, limbs:.85},
  heavy:     {length:1,   shoulders:1.2, waist:1.41, hips:1.3, limbs:1.19},
  extraHeavy:{length:1,   shoulders:1.4, waist:1.83, hips:1.6, limbs:1.42},
} satisfies Record<NonNullable<Look['build']> | 'standard',Record<string,number>>
export type Proportions=typeof proportions.standard
