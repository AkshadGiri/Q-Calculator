import { Component, type ReactNode } from 'react'

/** Keeps a fault in one tool from taking the whole app down. */
export class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  // Saved inputs are the likeliest cause, so this offers a way past them. History and settings stay.
  reset = () => {
    const keep = ['qc:settings', 'qc:history']
    Object.keys(localStorage).filter((k) => k.startsWith('qc:') && !keep.includes(k)).forEach((k) => localStorage.removeItem(k))
    location.reload()
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="tool-page"><section className="panel" role="alert">
        <h2>This page couldn’t be shown</h2>
        <p>Reloading usually fixes it. If it doesn’t, clear what you typed in the tools. Your history and settings are kept.</p>
        <div className="row"><button type="button" className="primary" onClick={() => location.reload()}>Reload</button><button type="button" className="quiet-button" onClick={this.reset}>Clear tool inputs</button></div>
      </section></div>
    )
  }
}
