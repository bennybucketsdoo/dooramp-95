/** League and Classic share one court. World measurements in feet, velocities in ft/s. */
export const HZ = 120
export const DT = 1 / HZ
export const COURT = {
  black: 6.2, springs: 6.8, ring: 7, goalY: 11, top: 34 / 12,
  tip: 0.15, halfWidth: 2.35, bar: 0.075, ball: 0.31,
  domeY: 15.7, domeRadius: 4.7, domeHeight: 5.1,
  gravity: 32.174, launch: 10.4, pump: 13.5, compressionTicks: 16,
  cos: 0.7771459615, sin: 0.629320391, // camera yaw 39 degrees
}
export const PRESET = {
  edition: '2026-10-03', quarter: 120, overtime: 60, classicTarget: 7, margin: 2,
  inputBuffer: 20, reviewTolerance: 0.03, redirectDelta: 3.5, delaySeconds: 8,
  liveLineTolerance: 0.03, shotClock: 0, bricks: false, replaySeconds: 9,
  saveSeconds:1.25, openingSeconds:3, lineStaggerTicks:8, recoveryTicks:24,
  ftRearRatio:0.6, explosionTicks:42, hornSeconds:4,
}
