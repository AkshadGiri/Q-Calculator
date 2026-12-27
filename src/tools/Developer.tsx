import { useEffect, useMemo, useState } from 'react'
import * as D from '../formulas/dev'
import { Segmented } from '../shell/Segmented'
import { Answer, attempt, Field, Panel, Problem, readNumber, Select, ToolPage, useSaved } from './ui'

export default function Developer() {
  const [tab, setTab] = useSaved<'bases' | 'float' | 'text' | 'time'>('dev-tab', 'bases')
  return <ToolPage id="developer" tabs={[{ id: 'bases', name: 'Bases and bits' }, { id: 'float', name: 'Floats' }, { id: 'text', name: 'Hash and encode' }, { id: 'time', name: 'Timestamps' }]} tab={tab} onTab={setTab}>{{ bases: <Bases />, float: <Floats />, text: <Text />, time: <Time /> }[tab]}</ToolPage>
}
const OPS = ['AND', 'OR', 'XOR', 'NOT A', 'A << B', 'A >> B', 'Rotate left']
function Bases() {
  const [s, set] = useSaved('bases', { text: '202', base: 10, bits: 8, signed: false, b: '15', op: 'AND' })
  const a = useMemo(() => attempt(() => D.wrapBits(D.readInt(s.text, s.base), s.bits, s.signed)), [s])
  const raw = attempt(() => D.readInt(s.text, s.base))
  const b = attempt(() => D.readInt(s.b, s.base))
  const v = a.value
  const put = (n: bigint) => set({ ...s, text: D.showInt(n, s.base, s.bits) })
  return (
    <>
      <Panel><div className="inputs"><Field label="Number A" math value={s.text} onChange={(text) => set({ ...s, text })} error={a.error} /><Select label="Typed in" value={String(s.base)} options={D.BASES.map((x) => ({ id: String(x.id), name: x.name }))} onChange={(x) => set({ ...s, base: Number(x), text: v === undefined ? s.text : D.showInt(v, Number(x), s.bits), b: b.value === undefined ? s.b : D.showInt(b.value, Number(x), s.bits) })} /></div>
        <div className="row"><Segmented label="Width" value={String(s.bits)} options={['8', '16', '32', '64'].map((x) => ({ id: x, name: `${x} bits` }))} onChange={(x) => set({ ...s, bits: Number(x) })} /><Segmented label="Sign" value={s.signed ? 's' : 'u'} options={[{ id: 'u', name: 'Unsigned' }, { id: 's', name: 'Signed' }]} onChange={(x) => set({ ...s, signed: x === 's' })} /></div>
        {v !== undefined && raw.value !== undefined && v !== raw.value && !(s.base !== 10 && BigInt.asUintN(s.bits, v) === raw.value) && <p className="field-hint">That number doesn’t fit in {s.bits} {s.signed ? 'signed' : 'unsigned'} bits, so it wraps around</p>}
      </Panel>
      {v !== undefined && <Panel title="In every base">{D.BASES.map((x) => <Answer key={x.id} label={x.name} text={x.id === 10 ? String(v) : D.grouped(D.showInt(v, x.id, s.bits), x.id === 8 ? 3 : 4)} />)}
        <div className="bits" role="group" aria-label="Bits. Press one to flip it">{Array.from({ length: s.bits }, (_, k) => s.bits - 1 - k).map((k) => { const on = !!((BigInt.asUintN(s.bits, v) >> BigInt(k)) & 1n); return <button key={k} type="button" aria-pressed={on} aria-label={`Bit ${k}`} onClick={() => put(D.wrapBits(v ^ (1n << BigInt(k)), s.bits, s.signed))}>{on ? 1 : 0}{k % 8 === 0 && <small>{k}</small>}</button> })}</div></Panel>}
      {v !== undefined && <Panel title="Combine with B"><div className="inputs"><Field label="Number B" math value={s.b} onChange={(x) => set({ ...s, b: x })} error={b.error} /></div><div className="chips" role="group" aria-label="Operation">{OPS.map((o) => <button key={o} type="button" aria-pressed={o === s.op} onClick={() => set({ ...s, op: o })}>{o}</button>)}</div>
        {b.value !== undefined && (() => { const r = D.bitwise(s.op, v, b.value, s.bits, s.signed); return <><Answer big label="Decimal" text={String(r)} /><Answer label="Hex" text={D.showInt(r, 16, s.bits)} /><Answer label="Binary" text={D.grouped(D.showInt(r, 2, s.bits).padStart(s.bits, '0'), 4)} /></> })()}</Panel>}
    </>
  )
}
function Floats() {
  const [s, set] = useSaved('float', { x: '0.1', bits: '64' as '32' | '64' })
  const out = useMemo(() => attempt(() => { const t = s.x.trim().toLowerCase(); return D.floatBits(t === 'nan' ? NaN : /^-?inf(inity)?$/.test(t) ? (t[0] === '-' ? -Infinity : Infinity) : t === '-0' ? -0 : readNumber(s.x, true), s.bits === '32' ? 32 : 64) }), [s])
  const v = out.value
  return (
    <Panel><p className="lede">See exactly what a computer stores when you type a decimal.</p><div className="inputs"><Field label="Number" math value={s.x} onChange={(x) => set({ ...s, x })} error={out.error} /></div><Segmented label="Precision" value={s.bits} options={[{ id: '32', name: 'Single, 32 bits' }, { id: '64', name: 'Double, 64 bits' }]} onChange={(bits) => set({ ...s, bits })} />
      {v && <><Answer big label="Stored value" text={v.exact} /><Answer label="Hex" text={v.hex} /><div className="float-bits mono" aria-label={`Sign ${v.sign}, exponent ${v.exponent}, fraction ${v.fraction}`}><span><small>Sign</small>{v.sign}</span><span><small>Exponent{v.exponent.includes('1') && v.exponent.includes('0') && <>, 2<sup>{v.power}</sup></>}</small>{v.exponent}</span><span><small>Fraction</small>{v.fraction}</span></div></>}
    </Panel>
  )
}
function Text() {
  const [text, setText] = useSaved('dev-text', 'Hello, quantum world')
  const [hashes, setHashes] = useState<[string, string][] | null>(null)
  const [uuid, setUuid] = useState('')
  useEffect(() => {
    if (!crypto.subtle) return
    let live = true
    const data = new TextEncoder().encode(text)
    Promise.all(['SHA-256', 'SHA-512', 'SHA-384', 'SHA-1'].map(async (a): Promise<[string, string]> => [a, [...new Uint8Array(await crypto.subtle.digest(a, data))].map((b) => b.toString(16).padStart(2, '0')).join('')])).then((h) => live && setHashes(h))
    return () => { live = false }
  }, [text])
  const back = attempt(() => D.fromBase64(text))
  const url = attempt(() => { try { return decodeURIComponent(text) } catch { return text } })
  return (
    <>
      <Panel><Field label="Text" multiline value={text} onChange={setText} hint={`${[...text].length} characters, ${new TextEncoder().encode(text).length} bytes in UTF-8. Nothing leaves your browser`} /></Panel>
      <Panel title="Hashes">{crypto.subtle ? hashes?.map(([a, h]) => <Answer key={a} label={a} text={h} />) : <Problem>Hashing needs a secure page. Open this over https</Problem>}<p className="field-hint">SHA-1 is broken for security. Use it only to match older systems</p></Panel>
      <Panel title="Encodings"><Answer label="To Base64" text={D.toBase64(text)} />{back.value && <Answer label="From Base64" text={back.value} />}<Answer label="To URL-safe text" text={attempt(() => { try { return encodeURIComponent(text) } catch { return 'This text has an incomplete character' } }).value!} />{url.value !== text && <Answer label="From URL-safe text" text={url.value!} />}</Panel>
      {typeof crypto.randomUUID === 'function' && <Panel title="Random ID"><button type="button" className="quiet-button" onClick={() => setUuid(crypto.randomUUID())}>Make a UUID</button>{uuid && <Answer label="Version 4" text={uuid} />}</Panel>}
    </>
  )
}
function Time() {
  const [s, setS] = useSaved('dev-time', '1700000000')
  const out = useMemo(() => attempt(() => D.readTime(s)), [s])
  const d = out.value
  const ago = (t: Date) => { const x = (t.getTime() - Date.now()) / 1000, a = Math.abs(x); const [u, k] = ([['year', 31557600], ['month', 2629800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]] as const).find(([, n]) => a >= n) ?? ['second', 1]; return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(x / k), u) }
  return (
    <Panel><Field label="Timestamp or date" math value={s} onChange={setS} error={out.error} hint="Seconds, milliseconds, microseconds and nanoseconds are recognised by size" /><button type="button" className="quiet-button" onClick={() => setS(String(Math.floor(Date.now() / 1000)))}>Use the current time</button>
      {d && <><Answer label="Your time zone" text={d.toLocaleString(undefined, { dateStyle: 'full', timeStyle: 'long' })} /><Answer label="UTC (ISO 8601)" text={d.toISOString()} /><Answer label="Unix seconds" text={String(Math.floor(d.getTime() / 1000))} /><Answer label="Unix milliseconds" text={String(d.getTime())} /><Answer label="From now" text={ago(d)} /></>}
    </Panel>
  )
}
