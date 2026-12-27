import type { ReactNode } from 'react'
import { TOOL_IDS, type ToolId } from './lib/router'

export type Tool = { id: ToolId; name: string; short: string; blurb: string; glyph: ReactNode }
const g = (children: ReactNode) => <svg viewBox="0 0 64 64" className="glyph" aria-hidden="true">{children}</svg>

const ALL: Tool[] = [
  { id: 'calculator', name: 'Scientific Calculator', short: 'Calculator', blurb: 'Exact fractions, roots and angles, or 50 verified digits.',
    glyph: g(<><rect x="10" y="8" width="44" height="48" rx="8" /><path d="M18 20h28" className="hot scan" /><path d="M19 34h8M23 30v8M38 34h8M20 45l6 6M26 45l-6 6M38 46h8M38 50h8" /></>) },
  { id: 'graphing', name: 'Graphing Lab', short: 'Graphing', blurb: 'Plot curves and surfaces, then trace, zoom and compare them.',
    glyph: g(<><path d="M10 8v46h46" /><path d="M12 44C20 44 22 14 32 14s10 30 22 22" className="hot draw" pathLength="100" /></>) },
  { id: 'mathematics', name: 'Mathematics Lab', short: 'Mathematics', blurb: 'Algebra, calculus, matrices, statistics, primes and pattern hunting.',
    glyph: g(<><path d="M38 10c-6-3-9 1-10 8l-4 28c-1 7-4 11-10 8" className="hot draw" pathLength="100" /><path d="M38 28l14 14M52 28L38 42" /></>) },
  { id: 'physics', name: 'Physics Lab', short: 'Physics', blurb: 'Motion, waves, fields and relativity, with units throughout.',
    glyph: g(<><path d="M12 10h40M14 50a30 30 0 0 0 36 0" /><g className="swing"><path d="M32 10v28" className="hot" /><circle cx="32" cy="43" r="5" className="hot" /></g></>) },
  { id: 'engineering', name: 'Engineering Lab', short: 'Engineering', blurb: 'Circuits, beams, signals and materials.',
    glyph: g(<><path d="M6 32h8l4-12 7 24 7-24 7 24 7-24 4 12h8" className="hot draw" pathLength="100" /><circle cx="6" cy="32" r="2" /><circle cx="58" cy="32" r="2" /></>) },
  { id: 'financial', name: 'Financial Calculator', short: 'Financial', blurb: 'Loans, compound growth, and present value.',
    glyph: g(<><path d="M8 56h48" /><g className="hot"><path d="M14 56V44h8v12" className="rise" /><path d="M28 56V32h8v24" className="rise" /><path d="M42 56V14h8v42" className="rise" /></g></>) },
  { id: 'developer', name: 'Developer Toolkit', short: 'Developer', blurb: 'Number bases, bitwise logic, hashes and timestamps.',
    glyph: g(<><path d="M20 18L8 32l12 14M44 18l12 14-12 14" /><path d="M37 14L27 50" className="hot nudge" /></>) },
  { id: 'units', name: 'Unit Converter', short: 'Units', blurb: 'Length to luminance, keeping full precision.',
    glyph: g(<><path d="M6 14h52v14H6zM14 14v6M22 14v9M30 14v6M38 14v9M46 14v6" /><path d="M6 36h52v14H6zM12 50v-9M24 50v-6M36 50v-9M48 50v-6" className="hot slide" /></>) },
  { id: 'quantum', name: 'Quantum Lab', short: 'Quantum', blurb: 'Build circuits from qubits and gates, then measure them.',
    glyph: g(<><circle cx="32" cy="32" r="23" /><ellipse cx="32" cy="32" rx="23" ry="8" /><g className="precess"><path d="M32 32L45 16" className="hot" /><circle cx="45" cy="16" r="3" className="hot" /></g></>) },
]

export const TOOLS: Tool[] = TOOL_IDS.map((id) => ALL.find((t) => t.id === id)!)
export const toolFor = (id: ToolId) => TOOLS.find((t) => t.id === id)!
/** Tools in the person's own order. Ids missing from a saved order go at the end. */
export const inOrder = (order: ToolId[]): Tool[] => [...new Set([...order.filter((id) => TOOL_IDS.includes(id)), ...TOOL_IDS])].map(toolFor)
