// Paqueteria y guias de envio (vienen de la hoja de captura de guias; solo lectura).
// Una OV puede tener varias guias. No va en etiquetas: solo en pantallas y lista de empaque.
export function textoGuia(g) {
  return [g.paqueteria, g.guia && 'Guía ' + g.guia, g.bultos ? g.bultos + ' bulto(s)' : ''].filter(Boolean).join(' | ')
}

export default function BloqueGuias({ guias, titulo = 'Paquetería y guía' }) {
  if (!guias || !guias.length) {
    return <div className="gu-bloque gu-vacio"><span className="gu-tit">{titulo}</span><span className="an-nota">Aún no hay guía capturada para esta orden.</span></div>
  }
  return (
    <div className="gu-bloque">
      <span className="gu-tit">{titulo}</span>
      <ul className="gu-lista">
        {guias.map((g, i) => (
          <li key={g.guia + i} className="gu-it">
            <b>{g.paqueteria || 'Paquetería sin dato'}</b>
            <span className="gu-num">{g.guia}</span>
            {g.bultos ? <span className="an-nota">{g.bultos} bulto(s)</span> : null}
            {(g.municipio || g.estado) ? <span className="an-nota">{[g.municipio, g.estado].filter(Boolean).join(', ')}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
