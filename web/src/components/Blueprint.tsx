import { Component, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useReducedMotion } from 'motion/react'
import * as THREE from 'three'
import { MODULES, type ModuleId } from '../data/modules'
import { SOMA_CELLS, pieceDirection, validateSomaPacking } from '../data/soma'
import { createPartGeometry } from './geometry'

type Props = {
  revealedCount: number
  selectedId: ModuleId | null
  onSelect: (id: ModuleId) => void
  interactive: boolean
  finishing?: boolean
}

const IS_VALID_PACKING = validateSomaPacking()
if (!IS_VALID_PACKING) throw new Error('The seven blueprint pieces do not form a valid cube.')
const MATERIALS = ['#27323b', '#2d3740', '#303941', '#2c373f', '#26333b', '#2d353e', '#293640']

function PuzzlePart({ id, index, selected, interactive, onSelect, reducedMotion, finishing }: {
  id: ModuleId
  index: number
  selected: boolean
  interactive: boolean
  onSelect: (id: ModuleId) => void
  reducedMotion: boolean
  finishing: boolean
}) {
  const group = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const geometry = useMemo(() => createPartGeometry(SOMA_CELLS[id]), [id])
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, 34), [geometry])
  const direction = useMemo(() => pieceDirection(id), [id])
  // Enter from outside the shared cube; don't fade an arbitrary card on top.
  const start = useMemo(() => direction.map((n, axis) => n * 2.6 + (axis === 1 ? .7 : 0)) as [number, number, number], [direction])
  const [atStart] = useState(!reducedMotion)

  useEffect(() => () => { geometry.dispose(); edges.dispose(); document.body.style.cursor = '' }, [geometry, edges])

  useLayoutEffect(() => {
    if (!group.current) return
    if (atStart) group.current.position.set(...start)
  }, [atStart, start])

  useFrame((state, dt) => {
    const object = group.current
    if (!object) return
    const separation = selected ? .46 : hovered && interactive ? .045 : finishing ? .03 : 0
    const lift = selected ? .06 : 0
    const target = direction.map((n, axis) => n * separation + (axis === 1 ? lift : 0))
    const speed = reducedMotion ? 100 : selected ? 5.0 : 3.4
    object.position.set(
      THREE.MathUtils.damp(object.position.x, target[0], speed, dt),
      THREE.MathUtils.damp(object.position.y, target[1], speed, dt),
      THREE.MathUtils.damp(object.position.z, target[2], speed, dt),
    )
    // A very small ambient movement only while first assembling.
    if (!interactive && !finishing && !reducedMotion) {
      object.rotation.y = Math.sin(state.clock.elapsedTime * .4 + index * .3) * .012
    } else object.rotation.y = 0
  })

  return <group ref={group}>
    <mesh
      geometry={geometry}
      onPointerOver={(event) => { event.stopPropagation(); if (interactive) { setHovered(true); document.body.style.cursor = 'pointer' } }}
      onPointerOut={(event) => { event.stopPropagation(); setHovered(false); document.body.style.cursor = '' }}
      onClick={(event) => { event.stopPropagation(); if (interactive && event.delta < 6) onSelect(id) }}
    >
      <meshPhysicalMaterial
        color={selected ? '#39515a' : hovered && interactive ? '#39434b' : MATERIALS[index]}
        roughness={.56}
        metalness={.36}
        clearcoat={.13}
        clearcoatRoughness={.64}
        emissive={selected ? '#17424b' : '#000000'}
        emissiveIntensity={selected ? .14 : 0}
      />
    </mesh>
    <lineSegments geometry={edges} renderOrder={1}>
      <lineBasicMaterial color={selected ? '#9cdee0' : hovered && interactive ? '#c6d7d9' : '#96a6ac'} transparent opacity={selected ? .95 : hovered ? .82 : .36} depthWrite={false} />
    </lineSegments>
  </group>
}

/** Keep the puzzle fully visible on laptop, tablet, and narrow phones. */
function FitCamera() {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return
    const zoom = Math.max(24, Math.min(98, size.width / 5.3, size.height / 5.1))
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size.width, size.height, invalidate])
  return null
}

function Sculpture({ revealedCount, selectedId, onSelect, interactive, finishing, rotationStep, reducedMotion }: Props & {
  rotationStep: number
  reducedMotion: boolean
}) {
  const sculpture = useRef<THREE.Group>(null)
  const targetYaw = -.12 + rotationStep * Math.PI / 4 + (finishing ? .25 : 0)

  useFrame((state, delta) => {
    if (!sculpture.current) return
    const drift = reducedMotion || interactive || finishing ? 0 : Math.sin(state.clock.elapsedTime * .25) * .022
    sculpture.current.rotation.y = THREE.MathUtils.damp(sculpture.current.rotation.y, targetYaw + drift, reducedMotion ? 100 : 2.8, delta)
    sculpture.current.rotation.x = THREE.MathUtils.damp(sculpture.current.rotation.x, finishing ? -.07 : 0, reducedMotion ? 100 : 2.5, delta)
  })

  return <>
    <ambientLight intensity={.9} />
    <hemisphereLight args={['#e9f2f4', '#0e1820', 1.25]} />
    <directionalLight position={[6,8,9]} intensity={2.15} color="#e4edf0" />
    <directionalLight position={[-5,-3,-7]} intensity={.42} color="#839ea9" />
    <group ref={sculpture}>
      {MODULES.slice(0, revealedCount).map((module, index) =>
        <PuzzlePart key={module.id} id={module.id} index={index} selected={interactive && selectedId === module.id}
          interactive={interactive} onSelect={onSelect} reducedMotion={reducedMotion} finishing={Boolean(finishing)}/>
      )}
    </group>
    <OrbitControls
      enablePan={false}
      enableZoom={false}
      enableDamping={!reducedMotion}
      dampingFactor={.09}
      minPolarAngle={.45}
      maxPolarAngle={Math.PI - .45}
      autoRotate={!interactive && !finishing && !reducedMotion}
      autoRotateSpeed={.26}
      rotateSpeed={.75}
    />
  </>
}

class SceneErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

export default function Blueprint({ revealedCount, selectedId, onSelect, interactive, finishing = false }: Props) {
  const [rotationStep, setRotationStep] = useState(0)
  const reducedMotion = Boolean(useReducedMotion())
  const selected = MODULES.find(module => module.id === selectedId)
  const pickNext = (direction: -1 | 1) => {
    const current = Math.max(0, MODULES.findIndex(m => m.id === selectedId))
    onSelect(MODULES[(current + direction + MODULES.length) % MODULES.length].id)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!interactive || event.target !== event.currentTarget) return
    if (event.key === 'ArrowRight') { event.preventDefault(); pickNext(1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); pickNext(-1) }
    if (event.key === 'Enter') { event.preventDefault(); pickNext(1) }
  }

  return <div className="blueprint-viewport blueprint-viewport--m6">
    <div className="blueprint-head blueprint-head--m6">
      <div><span className="technical-label">YOUR BLUEPRINT</span><span className="blueprint-head-sub">{interactive ? 'Select any part to explore it.' : 'One piece at a time.'}</span></div>
      <span className="blueprint-count" aria-label={`${revealedCount} of seven pieces assembled`}>{String(revealedCount).padStart(2, '0')} / 07</span>
    </div>
    <div className="stage stage--m6" tabIndex={interactive ? 0 : -1} role="group" aria-label={interactive ? 'Interactive seven-piece blueprint. Drag to rotate. Use left and right arrow keys to explore pieces.' : 'Seven-piece blueprint assembling with your answers'} onKeyDown={onKeyDown}>
      <SceneErrorBoundary fallback={<div className="blueprint-webgl-fallback" role="note">3D isn't available right now. You can still explore your results and choose a piece below.{interactive && <div className="blueprint-fallback-pieces">{MODULES.map(item => <button key={item.id} type="button" onClick={() => onSelect(item.id)}>{item.name}</button>)}</div>}</div>}>
        <Canvas
          orthographic
          camera={{position: [6,5.2,7], zoom: 78, near: .1, far: 100}}
          dpr={[1, 1.8]}
          gl={{antialias: true, alpha: true, powerPreference: 'high-performance'}}
          fallback={<div className="blueprint-webgl-fallback" role="note">3D isn't supported in this browser. Your financial results still work.{interactive && <div className="blueprint-fallback-pieces">{MODULES.map(item => <button key={item.id} type="button" onClick={() => onSelect(item.id)}>{item.name}</button>)}</div>}</div>}
          className="blueprint-canvas"
        >
          <FitCamera />
          <Sculpture revealedCount={revealedCount} selectedId={selectedId} onSelect={onSelect} interactive={interactive} finishing={finishing} rotationStep={rotationStep} reducedMotion={reducedMotion}/>
        </Canvas>
      </SceneErrorBoundary>
      {finishing && <span className="blueprint-sealing" role="status">Bringing the pieces together<span className="blueprint-sealing-track" /></span>}
      {interactive && <span className="blueprint-selection-label" aria-live="polite">{selected?.name ?? 'Select a piece'}</span>}
    </div>
    {interactive && <div className="blueprint-rotation-control" aria-label="Blueprint rotation">
      <button type="button" onClick={() => setRotationStep(step => step - 1)} aria-label="Turn blueprint left">←</button>
      <button type="button" onClick={() => setRotationStep(step => step + 1)} aria-label="Turn blueprint right">→</button>
    </div>}
    {interactive && <label className="visually-hidden blueprint-accessible-select">
      Choose a blueprint component
      <select value={selectedId ?? ''} onChange={event => onSelect(event.target.value as ModuleId)}>
        {MODULES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
    </label>}
  </div>
}
