import { Selector } from '../components/ui'
import type { Catalogos } from './tipos'

const TIPOS = [
  { valor: '00', texto: 'Ninguno (pago interno)' },
  { valor: '03', texto: 'Boleta electrónica' },
  { valor: '01', texto: 'Factura electrónica' },
]

interface Props {
  catalogos: Catalogos
  tipo: string
  idSerieDoc: string
  onCambiar: (tipo: string, idSerieDoc: string) => void
}

// Tipo de comprobante y serie (como obtenerSeries de Laravel)
export default function CamposComprobante({ catalogos, tipo, idSerieDoc, onCambiar }: Props) {
  const series = catalogos.series.filter((s) => s.idTipoDoc === tipo)

  function elegirTipo(nuevo: string) {
    const primera = catalogos.series.find((s) => s.idTipoDoc === nuevo)
    onCambiar(nuevo, primera ? String(primera.idSerieDoc) : '')
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <Selector
          id="tipoComprobante"
          etiqueta="Comprobante"
          opciones={TIPOS}
          value={tipo}
          onChange={(e) => elegirTipo(e.target.value)}
        />
        {tipo !== '00' && (
          <Selector
            id="serie"
            etiqueta="Serie"
            opciones={series.map((s) => ({ valor: String(s.idSerieDoc), texto: s.nombre ?? '' }))}
            value={idSerieDoc}
            onChange={(e) => onCambiar(tipo, e.target.value)}
            required
          />
        )}
      </div>
      {tipo !== '00' && series.length === 0 && (
        <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          No tienes series para este comprobante. Pide que te asignen una en Usuarios.
        </p>
      )}
      {tipo !== '00' && !catalogos.facturacionElectronica && (
        <p className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          La facturación electrónica aún no está configurada en el servidor. Usa "Ninguno" o configura la API de
          Rotux.
        </p>
      )}
    </div>
  )
}
