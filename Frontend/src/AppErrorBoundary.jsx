import { Component } from 'react'

export default class AppErrorBoundary extends Component {
  state = { failed: false, errorName: '', errorMessage: '', componentStack: '' }

  static getDerivedStateFromError(error) {
    const errorMessage = String(error?.message || '')
      .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[correo oculto]')
      .replace(/AIza[A-Za-z0-9_-]{20,}/g, '[clave oculta]')
      .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[token oculto]')
      .replace(/Bearer\s+\S+/gi, 'Bearer [oculto]')
      .slice(0, 240)
    return { failed: true, errorName: error?.name || 'Error', errorMessage }
  }

  componentDidCatch(error, info) {
    const componentStack = String(info?.componentStack || '').slice(0, 600)
    this.setState({ componentStack })
    console.error('[RUTEA] No se pudo renderizar la interfaz:', this.state.errorName, this.state.errorMessage, componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main role="alert" style={{
        minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24,
        background: 'linear-gradient(155deg, #D9EFE2, #CBE5F2 52%, #DCF0E4)',
        color: '#173F4A', fontFamily: 'Inter, system-ui, sans-serif',
      }}>
        <section style={{ maxWidth: 460, padding: 28, borderRadius: 20, background: '#fffdf9', boxShadow: '0 16px 44px #173f4a22' }}>
          <h1 style={{ marginTop: 0, fontSize: 'clamp(1.6rem, 3.5vw, 2.1rem)' }}>RUTEA no pudo abrir esta pantalla</h1>
          <p>Recarga la página. Tus datos guardados en la cuenta no se borran al volver a cargarla.</p>
          <details style={{ margin: '16px 0', fontSize: 13 }}>
            <summary>Detalle técnico para soporte</summary>
            <p><strong>{this.state.errorName}:</strong> {this.state.errorMessage || 'Sin mensaje de error'}</p>
            {this.state.componentStack && <pre style={{ maxHeight: 140, overflow: 'auto', whiteSpace: 'pre-wrap' }}>{this.state.componentStack}</pre>}
          </details>
          <button type="button" onClick={() => window.location.reload()} style={{
            border: 0, borderRadius: 12, padding: '12px 18px', background: '#2F6E49', color: '#fff', fontWeight: 700,
          }}>Recargar RUTEA</button>
        </section>
      </main>
    )
  }
}
