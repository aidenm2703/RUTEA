(() => {
  window.setTimeout(() => {
    const root = document.getElementById('root')
    if (!root) return
    const appRoot = document.getElementById('rutea-app-root')
    if (appRoot?.childElementCount > 0) return

    const screen = document.createElement('main')
    screen.setAttribute('role', 'alert')
    screen.style.cssText = 'min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(155deg,#D9EFE2,#CBE5F2 52%,#DCF0E4);color:#173F4A;font:16px Inter,system-ui,sans-serif'

    const card = document.createElement('section')
    card.style.cssText = 'max-width:460px;padding:28px;border-radius:20px;background:#fffdf9;box-shadow:0 16px 44px #173f4a22'
    const title = document.createElement('h1')
    title.textContent = 'RUTEA está tardando en iniciar'
    const message = document.createElement('p')
    message.textContent = 'Comprueba tu conexión y vuelve a cargar. Recargar la página no elimina tus datos guardados.'
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = 'Reintentar'
    button.style.cssText = 'border:0;border-radius:12px;padding:12px 18px;background:#2F6E49;color:#fff;font-weight:700;cursor:pointer'
    button.addEventListener('click', () => window.location.reload())
    card.append(title, message, button)
    screen.append(card)
    root.replaceChildren(screen)
  }, 12_000)
})()
