import {
  BookOpen,
  Calculator,
  HandCoins,
  Wallet,
  CreditCard,
  History,
  GraduationCap,
  House,
  Package,
  Percent,
  School,
  Settings,
  UserCog,
  UserRound,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Cargo, Rol, Usuario } from './auth'
import { cargoDe } from './permisos'

export interface ItemMenu {
  texto: string
  ruta: string
  icono: LucideIcon
  listo?: boolean // true = ya migrado a React
  cargos?: Cargo[] // personal: si se indica, solo esos cargos lo ven
}

export interface GrupoMenu {
  titulo: string
  items: ItemMenu[]
}

// Mismo menú que tenías en layouts/admin, docente y estudiante de Laravel
export const MENU: Record<Rol, GrupoMenu[]> = {
  ADMINISTRADOR: [
    {
      titulo: 'Inicio',
      items: [
        { texto: 'Panel', ruta: '/', icono: House, listo: true },
        { texto: 'Estudiantes', ruta: '/estudiantes', icono: GraduationCap, listo: true },
        { texto: 'Grupos', ruta: '/grupos', icono: Users, listo: true, cargos: ['ADMINISTRADOR', 'SECRETARIA'] as Cargo[] },
        { texto: 'Docentes', ruta: '/docentes', icono: School, listo: true, cargos: ['ADMINISTRADOR', 'SECRETARIA'] as Cargo[] },
      ],
    },
    {
      titulo: 'Caja',
      items: [
        { texto: 'Cobranza', ruta: '/cobranza', icono: HandCoins, listo: true },
        { texto: 'Cierre de caja', ruta: '/caja', icono: Calculator, listo: true },
      ],
    },
    {
      titulo: 'Mantenimiento',
      items: [
        { texto: 'Cursos', ruta: '/cursos', icono: BookOpen, listo: true, cargos: ['ADMINISTRADOR', 'SECRETARIA'] as Cargo[] },
        { texto: 'Productos', ruta: '/productos', icono: Package, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
      ],
    },
    {
      titulo: 'Acceso',
      items: [
        { texto: 'Usuarios', ruta: '/usuarios', icono: UserCog, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
        { texto: 'Actividad', ruta: '/actividad', icono: History, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
      ],
    },
    {
      titulo: 'Configuración',
      items: [
        { texto: 'Ajustes', ruta: '/ajustes', icono: Settings, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
        { texto: 'Mi perfil', ruta: '/mi-perfil', icono: UserRound, listo: true },
        { texto: 'Formas de pago', ruta: '/formas-pago', icono: CreditCard, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
        { texto: 'Tipos de descuento', ruta: '/tipos-descuento', icono: Percent, listo: true, cargos: ['ADMINISTRADOR'] as Cargo[] },
      ],
    },
  ],
  DOCENTE: [
    {
      titulo: 'Inicio',
      items: [
        { texto: 'Panel', ruta: '/', icono: House, listo: true },
        { texto: 'Mis grupos', ruta: '/mis-grupos', icono: Users, listo: true },
      ],
    },
    {
      titulo: 'Configuración',
      items: [{ texto: 'Mi perfil', ruta: '/mi-perfil', icono: UserRound, listo: true }],
    },
  ],
  ESTUDIANTE: [
    {
      titulo: 'Inicio',
      items: [
        { texto: 'Panel', ruta: '/', icono: House, listo: true },
        { texto: 'Mis cursos', ruta: '/mis-cursos', icono: BookOpen, listo: true },
        { texto: 'Mis pagos', ruta: '/mis-pagos', icono: Wallet, listo: true },
      ],
    },
    {
      titulo: 'Configuración',
      items: [{ texto: 'Mi perfil', ruta: '/mi-perfil', icono: UserRound, listo: true }],
    },
  ],
}

export const NOMBRE_ROL: Record<Rol, string> = {
  ADMINISTRADOR: 'Administrador',
  DOCENTE: 'Docente',
  ESTUDIANTE: 'Estudiante',
}

// Menú de quien inició sesión, sin lo que su cargo no puede usar
export function menuDe(usuario: Usuario): GrupoMenu[] {
  const cargo = cargoDe(usuario)
  return MENU[usuario.rol]
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.cargos || (cargo !== null && i.cargos.includes(cargo))) }))
    .filter((g) => g.items.length > 0)
}
