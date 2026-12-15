import { radians, stations, verticalField } from './route.ts';
import plan from './layout.json' with { type: 'json' };

// The launch impression extends the same lens in every direction. Use
// CSS to crop it to the initial live perspective without stretching it.
export const frontispiece = { width: 1296, height: 1112, zoomSteps: 3 };
const west = stations[0]!;
const aspect = frontispiece.width / frontispiece.height;
export const pressField = west.fov * 1.19 ** frontispiece.zoomSteps;
const tangent = Math.tan((verticalField(pressField, aspect) * radians) / 2);
export function cropHeight(viewport: number) {
  return Math.max(
    1,
    viewport / aspect,
    tangent / Math.tan((verticalField(west.fov, viewport) * radians) / 2),
  );
}

// Signed vertical offset in half-frame units at unit projection scale.
const downward = Math.atan2(west.z - plan.fountainSurface, plan.fountain[1]! - west.y) + west.pitch;
export const cupOffset = Math.tan(downward) / 2;
