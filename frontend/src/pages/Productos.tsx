import CatalogoSimple from '../components/CatalogoSimple'
import { formatoSoles } from '../lib/dinero'

interface Producto extends Record<string, unknown> {
  idProducto: number
  nombreProducto: string
  precio: number
}

// Mantenimiento → Productos (lo que se cobra: matrícula, pensiones, libros…)
export default function Productos() {
  return (
    <CatalogoSimple<Producto>
      titulo="Productos"
      descripcion="Lo que se cobra a los estudiantes: matrícula, pensiones, libros. El precio incluye IGV."
      endpoint="/productos"
      claveId="idProducto"
      nombreDe={(p) => p.nombreProducto}
      singular="producto"
      buscarPlaceholder="Buscar por nombre"
      columnas={[
        { titulo: 'Nombre', valor: (p) => p.nombreProducto },
        { titulo: 'Precio', valor: (p) => formatoSoles(p.precio), alinear: 'derecha' },
      ]}
      campos={[
        { id: 'nombreProducto', etiqueta: 'Nombre', placeholder: 'Ej. Pensión mensual inglés', maxLength: 191 },
        { id: 'precio', etiqueta: 'Precio (S/)', tipo: 'number', min: 0, step: '0.01', placeholder: '100.00' },
      ]}
    />
  )
}
