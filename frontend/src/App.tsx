import { Navigate, Outlet, Route, Routes } from 'react-router'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from './lib/auth'
import type { Cargo, Rol } from './lib/auth'
import { cargoDe } from './lib/permisos'
import Layout from './components/Layout'
import Login from './pages/Login'
import Inicio from './pages/Inicio'
import Cursos from './pages/Cursos'
import Docentes from './pages/Docentes'
import Estudiantes from './pages/Estudiantes'
import FichaEstudiante from './pages/FichaEstudiante'
import Grupos from './pages/Grupos'
import DetalleGrupo from './pages/DetalleGrupo'
import ModuloGrupo from './pages/ModuloGrupo'
import PagosMatricula from './pages/PagosMatricula'
import NuevoCredito from './pages/NuevoCredito'
import DetalleCredito from './pages/DetalleCredito'
import Productos from './pages/Productos'
import FormasPago from './pages/FormasPago'
import TiposDescuento from './pages/TiposDescuento'
import Usuarios from './pages/Usuarios'
import AjustesPagina from './pages/Ajustes'
import MiPerfil from './pages/MiPerfil'
import AcademicoMatricula from './pages/AcademicoMatricula'
import MisGrupos from './pages/docente/MisGrupos'
import GrupoDocente from './pages/docente/GrupoDocente'
import ModuloDocente from './pages/docente/ModuloDocente'
import TareaDocente from './pages/docente/TareaDocente'
import ExamenDocente from './pages/docente/ExamenDocente'
import MisCursos from './pages/estudiante/MisCursos'
import ModuloEstudiante from './pages/estudiante/ModuloEstudiante'
import TareaEstudiante from './pages/estudiante/TareaEstudiante'
import ExamenEstudiante from './pages/estudiante/ExamenEstudiante'
import IntentoEstudiante from './pages/estudiante/IntentoEstudiante'
import Cobranza from './pages/Cobranza'
import Caja from './pages/Caja'
import MisPagos from './pages/estudiante/MisPagos'
import Verificar from './pages/Verificar'
import CambiarClave from './pages/CambiarClave'
import OlvideClave from './pages/OlvideClave'
import Restablecer from './pages/Restablecer'
import Actividad from './pages/Actividad'
import Pendiente from './pages/Pendiente'

// Solo deja pasar si hay sesión (y, si se indica, el rol o cargo correcto)
function Protegida({ roles, cargos }: { roles?: Rol[]; cargos?: Cargo[] }) {
  const { usuario, cargando } = useAuth()

  if (cargando) {
    return (
      <div className="grid min-h-dvh place-items-center text-verde">
        <LoaderCircle className="animate-spin" size={32} />
      </div>
    )
  }
  if (!usuario) return <Navigate to="/login" replace />
  // Con contraseña provisional, primero tiene que crear la suya
  if (usuario.cambiarClave) return <Navigate to="/cambiar-clave" replace />
  if (roles && !roles.includes(usuario.rol)) return <Navigate to="/" replace />
  const cargo = cargoDe(usuario)
  if (cargos && (!cargo || !cargos.includes(cargo))) return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/verificar/:codigo" element={<Verificar />} />
      <Route path="/olvide-clave" element={<OlvideClave />} />
      <Route path="/restablecer/:token" element={<Restablecer />} />
      <Route path="/cambiar-clave" element={<CambiarClave />} />

      <Route element={<Protegida />}>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="mi-perfil" element={<MiPerfil />} />

          <Route element={<Protegida roles={['ADMINISTRADOR']} />}>
            {/* Todo el personal (Administrador, Secretaría y Caja) */}
            <Route path="estudiantes" element={<Estudiantes />} />
            <Route path="estudiantes/:id" element={<FichaEstudiante />} />
            <Route path="estudiantes/:id/matriculas/:idMatricula/pagos" element={<PagosMatricula />} />
            <Route path="estudiantes/:id/matriculas/:idMatricula/creditos/nuevo" element={<NuevoCredito />} />
            <Route path="creditos/:id" element={<DetalleCredito />} />
            <Route path="cobranza" element={<Cobranza />} />
            <Route path="caja" element={<Caja />} />

            {/* Administrador y Secretaría */}
            <Route element={<Protegida cargos={['ADMINISTRADOR', 'SECRETARIA']} />}>
              <Route path="cursos" element={<Cursos />} />
              <Route path="docentes" element={<Docentes />} />
              <Route path="estudiantes/:id/matriculas/:idMatricula/academico" element={<AcademicoMatricula />} />
              <Route path="grupos" element={<Grupos />} />
              <Route path="grupos/:id" element={<DetalleGrupo />} />
              <Route path="grupos/:id/modulos/:nro" element={<ModuloGrupo />} />
            </Route>

            {/* Solo Administrador */}
            <Route element={<Protegida cargos={['ADMINISTRADOR']} />}>
              <Route path="productos" element={<Productos />} />
              <Route path="usuarios" element={<Usuarios />} />
              <Route path="actividad" element={<Actividad />} />
              <Route path="ajustes" element={<AjustesPagina />} />
              <Route path="formas-pago" element={<FormasPago />} />
              <Route path="tipos-descuento" element={<TiposDescuento />} />
            </Route>
          </Route>

          <Route element={<Protegida roles={['DOCENTE']} />}>
            <Route path="mis-grupos" element={<MisGrupos />} />
            <Route path="mis-grupos/:id" element={<GrupoDocente />} />
            <Route path="mis-grupos/:id/modulos/:nro" element={<ModuloDocente />} />
            <Route path="mis-grupos/:id/tareas/:idTarea" element={<TareaDocente />} />
            <Route path="mis-grupos/:id/examenes/:idExamen" element={<ExamenDocente />} />
          </Route>

          <Route element={<Protegida roles={['ESTUDIANTE']} />}>
            <Route path="mis-cursos" element={<MisCursos />} />
            <Route path="mis-pagos" element={<MisPagos />} />
            <Route path="mis-cursos/:id/modulos/:nro" element={<ModuloEstudiante />} />
            <Route path="mis-cursos/:id/tareas/:idTarea" element={<TareaEstudiante />} />
            <Route path="mis-cursos/:id/examenes/:idExamen" element={<ExamenEstudiante />} />
            <Route path="mis-cursos/:id/intentos/:idIntento" element={<IntentoEstudiante />} />
          </Route>

          {/* Módulos que todavía no se migran */}
          <Route path="*" element={<Pendiente />} />
        </Route>
      </Route>
    </Routes>
  )
}
