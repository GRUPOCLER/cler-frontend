// Las zonas con desplazamiento horizontal (tablas anchas en el celular) deben poder recorrerse con teclado (WCAG 2.1.1).
// Se marca solo la que realmente desborda: foco con Tab, rol de region y nombre para el lector de pantalla.
const CANDIDATAS = '.cl-tablewrap,.panel,.an-tabla-wrap,.seg-tabla-wrap,.an-sankey-scroll,.asig-cols,.etapas,.ov-rail,.sub-tabs,.topbar-nav'
export function vigilarDesplazables() {
  let pendiente = false
  const marcar = () => {
    pendiente = false
    document.querySelectorAll(CANDIDATAS).forEach(el => {
      const desborda = el.scrollWidth > el.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)
      if (desborda && !el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); if (!el.getAttribute('role')) { el.setAttribute('role', 'region'); el.dataset.a11yRol = '1'; if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Contenido que se desplaza horizontalmente') } }
      else if (!desborda && el.dataset.a11y === '1') { el.removeAttribute('tabindex'); if (el.dataset.a11yRol) el.removeAttribute('role') }
      if (desborda) el.dataset.a11y = '1'
    })
  }
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(marcar) } }
  const mo = new MutationObserver(pedir); mo.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', pedir); pedir()
  return () => { mo.disconnect(); window.removeEventListener('resize', pedir) }
}
