import { motion } from 'motion/react'
import { useId } from 'react'

type Props<T extends string> = { label: string; value: T; options: { id: T; name: string; title?: string }[]; onChange: (v: T, e: React.MouseEvent) => void }
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const id = useId()
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} title={o.title} onClick={(e) => onChange(o.id, e)}>
          {o.id === value && <motion.span layoutId={id} className="segmented-thumb" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
          <span>{o.name}</span>
        </button>
      ))}
    </div>
  )
}
