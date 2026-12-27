import * as THREE from 'three'
import type { Cell } from '../data/soma'

type Vector = readonly [number, number, number]
type Face = { normal: Vector; corners: readonly Vector[] }

/**
 * All seven pieces use the SAME continuous deformation. That is important:
 * matching faces still meet when assembled, instead of looking like seven
 * independently rounded toys. The 3×3×3 Soma packing stays untouched.
 *
 * A subtle taper, twist and eased corners give the object its more fluid,
 * engineered silhouette. These parameters are visual only; they never encode
 * financial scores or the user's answers.
 */
export function warpBlueprintPoint(x: number, y: number, z: number): [number, number, number] {
  const nx = x / 1.5
  const ny = y / 1.5
  const nz = z / 1.5
  const fourth = (n: number) => n * n * n * n

  // Rounded-cube silhouette: ease the outer corners inward without breaking seams.
  const sx = 1 - 0.17 * (fourth(ny) + fourth(nz)) / 2
  const sy = 1 - 0.15 * (fourth(nx) + fourth(nz)) / 2
  const sz = 1 - 0.17 * (fourth(nx) + fourth(ny)) / 2

  // An asymmetric but smooth manufactured-looking taper and twist.
  const taper = 1 - 0.055 * ny
  const theta = 0.16 * ny + 0.025 * Math.sin(1.4 * nx)
  const a = x * sx * taper
  const b = z * sz * taper
  const ct = Math.cos(theta)
  const st = Math.sin(theta)

  return [
    a * ct - b * st + 0.065 * Math.sin(1.1 * y),
    y * sy + 0.055 * Math.sin(0.8 * x + 0.45 * z),
    a * st + b * ct + 0.045 * Math.sin(0.9 * x),
  ]
}

/** The original face corners are counter-clockwise viewed from outside. */
const FACES: readonly Face[] = [
  { normal: [1, 0, 0], corners: [[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]] },
  { normal: [-1,0, 0], corners: [[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]] },
  { normal: [0, 1, 0], corners: [[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]] },
  { normal: [0,-1, 0], corners: [[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]] },
  { normal: [0, 0, 1], corners: [[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]] },
  { normal: [0, 0,-1], corners: [[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]] },
]

function lerp(a: Vector, b: Vector, t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Smooth normals, calculated from the continuous deformation's tangent plane. */
function warpedNormal(p: Vector, edgeU: THREE.Vector3, edgeV: THREE.Vector3): Vector {
  const epsilon = 0.002
  const center = new THREE.Vector3(...warpBlueprintPoint(...p))
  const u = new THREE.Vector3(...warpBlueprintPoint(p[0] + edgeU.x * epsilon, p[1] + edgeU.y * epsilon, p[2] + edgeU.z * epsilon)).sub(center)
  const v = new THREE.Vector3(...warpBlueprintPoint(p[0] + edgeV.x * epsilon, p[1] + edgeV.y * epsilon, p[2] + edgeV.z * epsilon)).sub(center)
  const normal = u.cross(v).normalize()
  return [normal.x, normal.y, normal.z]
}

/**
 * One continuous mesh per module. Tessellated *exposed* faces let the complete
 * seven-piece assembly bend as a single sculptural object, while internal
 * same-part faces remain removed. No overlap, card geometry or fake shell.
 */
export function createPartGeometry(cells: readonly Cell[], subdivisions = 7): THREE.BufferGeometry {
  const own = new Set(cells.map(cell => cell.join(',')))
  const positions: number[] = []
  const normals: number[] = []

  function vertex(p: Vector, du: THREE.Vector3, dv: THREE.Vector3) {
    positions.push(...warpBlueprintPoint(...p))
    normals.push(...warpedNormal(p, du, dv))
  }

  for (const [x, y, z] of cells) {
    for (const face of FACES) {
      const [dx, dy, dz] = face.normal
      if (own.has([x + dx, y + dy, z + dz].join(','))) continue

      const corners = face.corners.map(([vx, vy, vz]) => [x + vx, y + vy, z + vz] as Vector)
      const du = new THREE.Vector3(...corners[1]).sub(new THREE.Vector3(...corners[0]))
      const dv = new THREE.Vector3(...corners[3]).sub(new THREE.Vector3(...corners[0]))
      const at = (u: number, v: number): Vector => lerp(lerp(corners[0], corners[3], v), lerp(corners[1], corners[2], v), u)

      for (let i = 0; i < subdivisions; i++) {
        for (let j = 0; j < subdivisions; j++) {
          const u0 = i / subdivisions, u1 = (i + 1) / subdivisions
          const v0 = j / subdivisions, v1 = (j + 1) / subdivisions
          // Winding matches the original outward-facing cell mesh.
          vertex(at(u0, v0), du, dv)
          vertex(at(u1, v0), du, dv)
          vertex(at(u1, v1), du, dv)
          vertex(at(u0, v0), du, dv)
          vertex(at(u1, v1), du, dv)
          vertex(at(u0, v1), du, dv)
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.computeBoundingSphere()
  return geometry
}
