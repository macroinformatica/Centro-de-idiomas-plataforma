import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { mensajeDeError, recordarSesion, sesionRecordada } from '../lib/api'
import { urlLogo, useEmpresa } from '../lib/empresa'
import IlustracionLogin from '../components/IlustracionLogin'

export default function Login() {
  const { usuario, iniciarSesion } = useAuth()
  const empresa = useEmpresa()
  const [nroDoc, setNroDoc] = useState('')
  const [password, setPassword] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [recordar, setRecordar] = useState(sesionRecordada)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [sinLogo, setSinLogo] = useState(false)

  useEffect(() => {
    document.title = `Iniciar sesión · ${empresa.nombre}`
  }, [empresa.nombre])

  if (usuario) return <Navigate to="/" replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      recordarSesion(recordar)
      await iniciarSesion(nroDoc.trim(), password)
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setEnviando(false)
    }
  }

  const campo =
    'w-full rounded-lg border border-[#d9d9e3] bg-white px-4 py-3.5 text-[15px] text-[#1d1d2b] transition placeholder:text-[#9a9aae] focus:border-[#6d3be0] focus:ring-4 focus:ring-[#6d3be0]/15 focus:outline-none'

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#e4e4e7] p-3 sm:p-8">
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[28px] bg-white p-2.5 shadow-[0_30px_80px_-30px_rgba(29,29,43,0.35)] lg:min-h-[640px] lg:grid-cols-2">
        {/* ───── Formulario ───── */}
        <div className="flex flex-col px-6 py-8 sm:px-14 lg:px-16 lg:py-12">
          <p className="flex items-center gap-2 text-[15px] font-extrabold text-[#1d1d2b]">
            {empresa.logo && !sinLogo ? (
              <img src={urlLogo(empresa.logo)} alt="" onError={() => setSinLogo(true)} className="size-7 rounded-md object-contain" />
            ) : (
              <span aria-hidden="true" className="h-4 w-3 rounded-t-full rounded-b-sm bg-[#7c4dff]" />
            )}
            {empresa.nombre}
          </p>

          <div className="my-auto py-10">
            <h1 className="text-[clamp(1.9rem,2.9vw,2.6rem)] leading-[1.15] font-extrabold tracking-tight text-[#1d1d2b]">
              ¡Hola!,
              <br />
              Bienvenido de nuevo
            </h1>
            <p className="mt-4 text-[15px] text-[#6b6b80]">Qué bueno verte otra vez en tu aula virtual.</p>

            <form onSubmit={enviar} className="mt-10 max-w-sm space-y-3">
              {error && (
                <p role="alert" className="rounded-lg bg-[#fdecec] px-4 py-3 text-sm font-semibold text-[#c8463d]">
                  {error}
                </p>
              )}

              <label htmlFor="nroDoc" className="sr-only">Número de documento</label>
              <input
                id="nroDoc"
                inputMode="numeric"
                autoComplete="username"
                maxLength={15}
                placeholder="Número de documento"
                value={nroDoc}
                onChange={(e) => setNroDoc(e.target.value)}
                required
                className={campo}
              />

              <div className="relative">
                <label htmlFor="password" className="sr-only">Contraseña</label>
                <input
                  id="password"
                  type={verClave ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={`${campo} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-2 text-[#9a9aae] hover:text-[#6d3be0]"
                  aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {verClave ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <div className="flex items-center justify-between pt-1 text-[13px]">
                <label className="flex cursor-pointer items-center gap-2 text-[#4b4b5c]">
                  <input type="checkbox" checked={recordar} onChange={(e) => setRecordar(e.target.checked)} className="size-4 rounded accent-[#6d3be0]" />
                  Recordarme
                </label>
                <Link to="/olvide-clave" className="text-[#4b4b5c] hover:text-[#6d3be0] hover:underline">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>

              <div className="pt-8">
                <button
                  type="submit"
                  disabled={enviando}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#6d3be0] px-9 text-[15px] font-bold text-white shadow-lg shadow-[#6d3be0]/30 transition hover:bg-[#5b2bc9] disabled:opacity-60"
                >
                  {enviando && <LoaderCircle size={18} className="animate-spin" />}
                  Ingresar
                </button>
              </div>
            </form>
          </div>

          <p className="text-[13px] text-[#6b6b80]">
            ¿Aún no tienes cuenta? <span className="font-bold text-[#6d3be0]">Pídela en secretaría</span>
          </p>
        </div>

        {/* ───── Ilustración ───── */}
        <div aria-hidden="true" className="relative hidden overflow-hidden rounded-[22px] bg-gradient-to-tr from-[#7d93ee] via-[#9a7af0] to-[#b05cf2] lg:block">
          <div className="absolute inset-0">
            <IlustracionLogin />
          </div>
        </div>
      </div>
    </div>
  )
}
