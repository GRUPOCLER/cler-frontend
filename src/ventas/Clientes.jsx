import { useState } from 'react'
import { Segmentos } from './ui.jsx'
import ClientesZona from './ClientesZona.jsx'
import YaNoAsignados from './YaNoAsignados.jsx'

export default function Clientes() {
  const [vista, setVista] = useState('zona')
  return (
    <div className="vt-stack">
      <Segmentos etiqueta="Reporte de clientes" valor={vista} onChange={setVista} opciones={[['zona', 'Por zona'], ['ya', 'Ya no asignados']]} />
      {vista === 'zona' ? <ClientesZona /> : <YaNoAsignados />}
    </div>
  )
}
