
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { cuentasApi } from "../services/api.js";
import { loginFormSchema } from "../schemas/login.schema.js";
import { estilosUI } from "../components/EstilosUI.jsx";

function LoginPage({ onLogin, onVolver }) {
  const [errorServidor, setErrorServidor] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: {
      correo: "",
      contrasena: "",
    },
  });

  async function onSubmit(datos) {
    try {
      setErrorServidor("");

      const { cuenta } = await cuentasApi.login(datos);

      onLogin(cuenta);
    } catch (error) {
      setErrorServidor(
        error.message || "No se pudo iniciar sesión"
      );
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-900 px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute -left-20 top-0 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-sky-400/20 blur-3xl" />
      <section className="relative w-full max-w-md rounded-3xl border border-white/30 bg-white p-6 shadow-2xl sm:p-8">

        {/* ENCABEZADO */}
        <div className="mb-8 text-center">
          <img
            src="/refugioAnimales.jpg"
            alt="Logo del Refugio de Animales"
            className="mx-auto mb-4 h-24 w-24 rounded-2xl border border-indigo-100 bg-white object-cover shadow-md"
          />

          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Refugio de Animales
          </h1>

          <p className="mt-2 text-sm text-slate-600">
            Acceso exclusivo para el personal autorizado del refugio.
          </p>
        </div>

        {/* ERROR DEL SERVIDOR */}
        {errorServidor && (
          <div
            role="alert"
            className={`${estilosUI.error} mb-5`}
          >
            {errorServidor}
          </div>
        )}

        {/* FORMULARIO */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-5"
        >

          {/* CORREO */}
          <div>
            <label
              htmlFor="correo"
              className={estilosUI.etiqueta}
            >
              Correo electrónico
            </label>

            <input
              id="correo"
              type="email"
              placeholder="correo@ejemplo.com"
              autoComplete="username"
              aria-invalid={Boolean(errors.correo)}
              className={estilosUI.campo}
              {...register("correo")}
            />

            {errors.correo && (
              <p className="mt-1 text-sm text-red-600">
                {errors.correo.message}
              </p>
            )}
          </div>

          {/* CONTRASEÑA */}
          <div>
            <label
              htmlFor="contrasena"
              className={estilosUI.etiqueta}
            >
              Contraseña
            </label>

            <input
              id="contrasena"
              type="password"
              placeholder="Ingresa tu contraseña"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.contrasena)}
              className={estilosUI.campo}
              {...register("contrasena")}
            />

            {errors.contrasena && (
              <p className="mt-1 text-sm text-red-600">
                {errors.contrasena.message}
              </p>
            )}
          </div>

          {/* BOTÓN INICIAR SESIÓN */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-200 transition hover:from-blue-700 hover:to-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting
              ? "Ingresando..."
              : "Iniciar sesión"}
          </button>
        </form>

        {/* VOLVER */}
        <div className="mt-5 border-t border-slate-200 pt-5 text-center">
          <button
            type="button"
            onClick={onVolver}
            className="text-sm font-medium text-blue-600 transition hover:text-blue-700 hover:underline"
          >
            ← Volver al inicio
          </button>
        </div>

      </section>
    </main>
  );
}

export default LoginPage;
