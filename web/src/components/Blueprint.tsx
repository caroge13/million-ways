import { useMotionValue, useReducedMotion, useSpring, motion, AnimatePresence } from 'motion/react'
import type { CSSProperties } from 'react'
import { MODULES, type ModuleId } from '../data/modules'

type Props = {
  revealedCount: number
  selectedId: ModuleId | null
  onSelect: (id: ModuleId) => void
  interactive: boolean
}

type AccentStyle = CSSProperties & { '--module-accent': string }

export default function Blueprint({ revealedCount, selectedId, onSelect, interactive }: Props) {
  const rawRotation = useMotionValue(-23)
  const springRotation = useSpring(rawRotation, { stiffness: 120, damping: 28 })
  const reducedMotion = useReducedMotion()

  const rotate = (delta: number) => {
    if (!reducedMotion) rawRotation.set(rawRotation.get() + delta)
  }

  return (
    <div className="blueprint-viewport">
      <div className="blueprint-head">
        <div>
          <span className="technical-label">FIG. 01 · YOUR FINANCIAL SYSTEM</span>
          <span className="blueprint-head-sub">A little more complete with every answer.</span>
        </div>
        <span className="axis-chip" aria-label={`${revealedCount} of seven modules revealed`}>
          <span className="live-dot" /> {String(revealedCount).padStart(2, '0')} / 07
        </span>
      </div>

      <div className="stage" aria-label="Abstract modular blueprint illustration">
        <div className="stage-grid" aria-hidden="true" />
        <div className="orbital orbital-a" aria-hidden="true" />
        <div className="orbital orbital-b" aria-hidden="true" />
        <div className="orbital orbital-c" aria-hidden="true" />
        <div className="field-halo" aria-hidden="true" />
        <div className="axis-vertical" aria-hidden="true" />
        <div className="sculpture-scale">
          <motion.div
            className="sculpture"
            style={{ rotateY: springRotation, rotateX: -12 }}
            onPan={(_event, info) => {
              if (interactive && !reducedMotion) rotate(info.delta.x * 0.55)
            }}
          >
            {MODULES.map((module, index) => {
              const position = module.position
              const displayed = index < revealedCount
              const selected = interactive && selectedId === module.id
              return (
                <div
                  className="piece-location"
                  key={module.id}
                  style={{ transform: `translate3d(${position.x}px, ${position.y}px, ${position.z}px) rotateZ(${position.twist}deg)` }}
                >
                  <AnimatePresence initial={false} mode="wait">
                    {displayed ? (
                      <motion.button
                        key="revealed"
                        type="button"
                        disabled={!interactive}
                        tabIndex={interactive ? 0 : -1}
                        className={`puzzle-piece ${selected ? 'is-selected' : ''}`}
                        style={{ '--module-accent': module.color } as AccentStyle}
                        initial={reducedMotion ? false : { opacity: 0, scale: 0.15, rotate: -35 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.2 }}
                        transition={{ type: 'spring', stiffness: 180, damping: 19, delay: reducedMotion ? 0 : 0.04 }}
                        onClick={() => onSelect(module.id)}
                        aria-label={`Explore ${module.name}`}
                        aria-pressed={selected}
                      >
                        <span className="piece-face face-front">
                          <span className="piece-number">0{index + 1}</span>
                          <span className="piece-symbol" aria-hidden="true">{module.symbol}</span>
                          <span className="piece-name">{module.shortName}</span>
                          <span className="piece-meter" aria-hidden="true"><i /></span>
                        </span>
                        <span className="piece-face face-back" aria-hidden="true">
                          <span className="piece-symbol">{module.symbol}</span>
                          <span className="piece-name">{module.shortName}</span>
                        </span>
                      </motion.button>
                    ) : (
                      <motion.div key="ghost" className="ghost-piece" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 0.7 }} exit={{ opacity: 0 }}>
                        <span>+</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </motion.div>
        </div>
        <div className="stage-caption" aria-hidden="true">STRUCTURE / {revealedCount === 7 ? 'COMPLETE' : 'IN PROGRESS'}</div>
      </div>

      <div className="stage-footer">
        <div className="rotation-actions" aria-label="Rotate blueprint">
          <button type="button" onClick={() => rotate(-45)} disabled={!interactive || Boolean(reducedMotion)} aria-label="Rotate left">↶</button>
          <span>{interactive ? 'Drag to rotate · Select a piece' : 'Your pieces are taking shape'}</span>
          <button type="button" onClick={() => rotate(45)} disabled={!interactive || Boolean(reducedMotion)} aria-label="Rotate right">↷</button>
        </div>
        <span className="technical-label">BP / M2 · VISUAL PREVIEW</span>
      </div>
    </div>
  )
}
