import { memo, useEffect, useState } from 'react'

type Render = (tex: string) => string
let render: Render | null = null
const loading = () => Promise.all([import('katex'), import('katex/dist/katex.min.css')]).then(([k]) => (render = (tex) => k.default.renderToString(tex, { throwOnError: false, output: 'htmlAndMathml' })))

/** Typeset mathematics. KaTeX is fetched the first time it is needed; until then the plain text shows. */
export const Notation = memo(function Notation({ tex, plain }: { tex: string; plain: string }) {
  const [, ready] = useState(!!render)
  useEffect(() => { if (!render) void loading().then(() => ready(true)) }, [])
  // The markup comes from KaTeX, which escapes its input.
  return render ? <span className="notation" dangerouslySetInnerHTML={{ __html: render(tex) }} /> : <span className="notation">{plain}</span>
})
