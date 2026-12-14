import { Component } from 'react'

export default class AppErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error('[RUTEA] No se pudo renderizar la interfaz:', error?.name || 'Error')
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
          <h1 style={{ marginTop: 0 }}>RUTEA no pudo abrir esta pantalla</h1>
          <p>Recarga la página. Tus datos guardados en la cuenta no se borran al volver a cargarla.</p>
          <button type="button" onClick={() => window.location.reload()} style={{
            border: 0, borderRadius: 12, padding: '12px 18px', background: '#2F6E49', color: '#fff', fontWeight: 700,
          }}>Recargar RUTEA</button>
        </section>
      </main>
    )
  }
}
