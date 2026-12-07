import CatalogoSimple from '../components/CatalogoSimple'

interface FormaPago extends Record<string, unknown> {
  idFormaPago: number
  nombreFP: string
}

// Configuración → Formas de pago (efectivo, transferencia, Yape…)
export default function FormasPago() {
  return (
    <CatalogoSimple<FormaPago>
      titulo="Formas de pago"
      descripcion="Cómo pueden pagar los estudiantes. Se eligen al registrar cada pago."
      endpoint="/formas-pago"
      claveId="idFormaPago"
      nombreDe={(f) => f.nombreFP}
      singular="forma de pago"
      femenino
      buscarPlaceholder="Buscar por nombre"
      columnas={[{ titulo: 'Nombre', valor: (f) => f.nombreFP }]}
      campos={[{ id: 'nombreFP', etiqueta: 'Nombre', placeholder: 'Ej. Yape', maxLength: 60 }]}
    />
  )
}
