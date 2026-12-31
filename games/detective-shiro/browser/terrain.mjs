import { bridgeHeight, marketSteps, stairs, westSteps } from './world.mjs'

// The orthographic camera looks down at asin(1 / 1.45). One unit on the
// walk grid projects to one pixel before zoom, with height measured separately.
export const depth = 1.45
export const vertical = 1 / Math.sqrt(1 - 1 / depth ** 2)
export const terrace = 196
export const flights = [westSteps, stairs, marketSteps]

export function rise(x, y) {
  for (const [left, top, right, bottom] of flights) {
    if (x >= left && x <= right && y >= top && y <= bottom) {
      return terrace * (bottom - y) / (bottom - top)
    }
  }
  return y <= -520 ? terrace : bridgeHeight(x, y)
}

// Invert the sloping walk surface, not the individual decorative step faces.
export function groundY(x, projected) {
  for (const [left, top, right, bottom] of flights) {
    if (x >= left && x <= right && projected >= top - terrace && projected <= bottom) {
      return bottom + (projected - bottom) * (bottom - top) / (bottom - top + terrace)
    }
  }
  if (projected <= -520 - terrace) return projected + terrace
  return projected + bridgeHeight(x, projected)
}
