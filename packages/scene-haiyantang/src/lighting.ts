// Light is an independent artistic choice. It never changes the evidence layer.
export const lights = {
  rain: ['雨霁', 'After rain'],
  clear: ['晴昼', 'Daylight'],
  moon: ['月白', 'Moonlight'],
} as const;
export type Lighting = keyof typeof lights;
export const lighting = Object.keys(lights) as Lighting[];
export const defaultLight: Lighting = 'rain';
export function readLight(name: string | null): Lighting {
  return lighting.find((key) => key === name) ?? defaultLight;
}
