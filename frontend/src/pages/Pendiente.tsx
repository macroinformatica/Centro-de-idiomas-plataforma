import { Link } from 'react-router'
import { Clock } from 'lucide-react'

export default function Pendiente() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-menta text-verde-oscuro">
        <Clock size={26} />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight">Este módulo aún se está migrando</h1>
      <p className="mt-2 text-pino-suave">
        Mientras tanto, sigue usándolo desde el sistema anterior en Laravel.
      </p>
      <Link to="/" className="mt-6 inline-block font-bold text-verde-oscuro hover:underline">
        Volver al panel
      </Link>
    </div>
  )
}
