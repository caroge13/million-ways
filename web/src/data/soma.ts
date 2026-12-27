import type { ModuleId } from './modules'

/**
 * A valid seven-part packing of the 3 × 3 × 3 Soma cube.
 * Each of the 27 unit cells belongs to exactly one connected polycube.
 * The dimensions are geometric only: financial inputs do not determine
 * cube volume, shape or colour (which would imply unsupported scoring).
 *
 * Based on the seven-piece arrangement illustrated in:
 * https://www.aswinvanwoudenberg.com/posts/soma-cube/
 */
export type Cell = readonly [number, number, number]

// Indexed [x][y][z]. Values denote complete interlocking pieces.
const layers: readonly (readonly (readonly ModuleId[])[])[] = [
  [
    ['income', 'income', 'savings'],
    ['stability', 'income', 'savings'],
    ['stability', 'stability', 'savings'],
  ],
  [
    ['income', 'horizon', 'savings'],
    ['stability', 'investing', 'investing'],
    ['investing', 'investing', 'debt'],
  ],
  [
    ['habits', 'horizon', 'horizon'],
    ['habits', 'habits', 'debt'],
    ['habits', 'debt', 'debt'],
  ],
]

export const SOMA_CELLS: Record<ModuleId, Cell[]> = {
  income: [], savings: [], investing: [], debt: [], stability: [], habits: [], horizon: [],
}

layers.forEach((plane, x) => plane.forEach((row, y) => row.forEach((id, z) => {
  SOMA_CELLS[id].push([x - 1, y - 1, z - 1])
})))

export function validateSomaPacking(): boolean {
  const occupied = new Set<string>()
  const hash = (cell: Cell) => cell.join(',')
  for (const cells of Object.values(SOMA_CELLS)) {
    if (cells.length < 3 || cells.length > 4) return false
    for (const cell of cells) {
      if (cell.some(axis => axis < -1 || axis > 1)) return false
      const key = hash(cell)
      if (occupied.has(key)) return false
      occupied.add(key)
    }
    const seen = new Set<string>([hash(cells[0])])
    const queue: Cell[] = [cells[0]]
    while (queue.length) {
      const [x, y, z] = queue.shift()!
      for (const cell of cells) {
        if (Math.abs(x - cell[0]) + Math.abs(y - cell[1]) + Math.abs(z - cell[2]) !== 1) continue
        const key = hash(cell)
        if (!seen.has(key)) { seen.add(key); queue.push(cell) }
      }
    }
    if (seen.size !== cells.length) return false
  }
  return occupied.size === 27
}

/** Direction from cube centre toward the piece's centre of mass. */
export function pieceDirection(id: ModuleId): [number, number, number] {
  const cells = SOMA_CELLS[id]
  const centroid = cells.reduce((acc, cell) => [acc[0] + cell[0], acc[1] + cell[1], acc[2] + cell[2]], [0, 0, 0])
  const n = centroid.map(v => v / cells.length)
  const magnitude = Math.hypot(...n)
  // The central piece still needs a distinct, deterministic exit direction.
  return magnitude < 0.001 ? [0, 1, 0] : [n[0] / magnitude, n[1] / magnitude, n[2] / magnitude]
}
