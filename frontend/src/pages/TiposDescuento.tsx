import CatalogoSimple from '../components/CatalogoSimple'

interface TipoDescuento extends Record<string, unknown> {
  idTipoDescuento: number
  nombreTP: string
  valorPorcentaje: number
}

// Configuración → Tipos de descuento (becas, convenios…)
export default function TiposDescuento() {
  return (
    <CatalogoSimple<TipoDescuento>
      titulo="Tipos de descuento"
      descripcion="Becas y convenios que se pueden aplicar a cada producto al cobrar."
      endpoint="/tipos-descuento"
      claveId="idTipoDescuento"
      nombreDe={(d) => d.nombreTP}
      singular="descuento"
      buscarPlaceholder="Buscar por nombre"
      columnas={[
        { titulo: 'Nombre', valor: (d) => d.nombreTP },
        { titulo: 'Porcentaje', valor: (d) => `${d.valorPorcentaje} %`, alinear: 'derecha' },
      ]}
      campos={[
        { id: 'nombreTP', etiqueta: 'Nombre', placeholder: 'Ej. Beca hermanos', maxLength: 60 },
        {
          id: 'valorPorcentaje',
          etiqueta: 'Porcentaje',
          tipo: 'number',
          min: 0,
          max: 100,
          step: '1',
          placeholder: '20',
          ayuda: 'Un número de 0 a 100. Cambiarlo no afecta los cobros ya registrados.',
        },
      ]}
    />
  )
}
