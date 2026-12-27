/** Random points drawn from the electron probability density |psi|^2 of hydrogen orbitals. */
type Orbital = { name: string; radial: (r: number) => number; reach: number; angular: (x: number, y: number, z: number) => number }

// radial is r^2 R(r)^2 in Bohr radii, unnormalized; angular is |Y|^2 scaled to a maximum of 1.
export const ORBITALS: Orbital[] = [
  { name: '3d z²', reach: 26, radial: (r) => r ** 6 * Math.exp((-2 * r) / 3), angular: (_x, _y, z) => ((3 * z * z - 1) / 2) ** 2 },
  { name: '2p z', reach: 16, radial: (r) => r ** 4 * Math.exp(-r), angular: (_x, _y, z) => z * z },
  { name: '4f xyz', reach: 40, radial: (r) => r ** 8 * Math.exp(-r / 2), angular: (x, y, z) => 27 * (x * y * z) ** 2 },
  { name: '2s', reach: 16, radial: (r) => r * r * (2 - r) ** 2 * Math.exp(-r), angular: () => 1 },
  { name: '3d xy', reach: 26, radial: (r) => r ** 6 * Math.exp((-2 * r) / 3), angular: (x, y) => 4 * (x * y) ** 2 },
  { name: '4f z³', reach: 40, radial: (r) => r ** 8 * Math.exp(-r / 2), angular: (_x, _y, z) => ((5 * z ** 3 - 3 * z) / 2) ** 2 },
]

export function sample({ radial, reach, angular }: Orbital, count: number): Float32Array {
  const steps = 400
  const cdf = new Float64Array(steps)
  let total = 0
  for (let i = 0; i < steps; i++) cdf[i] = total += radial(((i + 0.5) / steps) * reach)
  const at = (u: number) => { let i = 0; while (cdf[i] < u * total) i++; return ((i + Math.random()) / steps) * reach }
  const scale = 1 / at(0.93)
  const out = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    let x, y, z
    do {
      z = Math.random() * 2 - 1
      const a = Math.random() * 2 * Math.PI, s = Math.sqrt(1 - z * z)
      x = s * Math.cos(a); y = s * Math.sin(a)
    } while (Math.random() > angular(x, y, z))
    const r = Math.min(at(Math.random()) * scale, 1.35)
    out.set([x * r, y * r, z * r], i * 3)
  }
  return out
}
