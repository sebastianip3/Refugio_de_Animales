import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { adopcionesApi, animalesApi } from "../services/api.js";
import {
  adopcionFormSchema,
  COMUNAS,
  formatearRut,
  formatearTelefono,
  TIPOS_VIVIENDA,
} from "../schemas/adopcion.schema.js";
import { puedeEvaluarAdopciones } from "../utils.js";

import {
  ACCIONES,
  aPayload,
  CAMPOS_FICHA,
  claseCampo,
  claseTarjeta,
  ESTILO_ACCION,
  FILTROS,
  formatearEnum,
  FORMULARIO_VACIO,
  SOLICITUDES_VISIBLES,
  textoOtrasMascotas,
} from "../components/adopciones/utilidades.js";
import { Aviso, Campo, FotoAnimal, InsigniaEstado } from "../components/adopciones/ComponentesComunes.jsx";
import { VisitasAdopcion } from "../components/adopciones/VisitasAdopcion.jsx";
import { ProximasVisitas } from "../components/adopciones/ProximasVisitas.jsx";
import { HistorialClinicoAnimal } from "../components/adopciones/HistorialClinicoAnimal.jsx";
import { ConsultaSolicitud } from "../components/adopciones/ConsultaSolicitud.jsx";

function AdopcionesPage({ cuenta, animalParaAdoptar }) {
  const esEncargado = puedeEvaluarAdopciones(cuenta);

  const [adopciones, setAdopciones] = useState([]);
  const [animales, setAnimales] = useState([]);
  const [idsEnProceso, setIdsEnProceso] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorServidor, setErrorServidor] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [fichaAbierta, setFichaAbierta] = useState(null);
  const [seguimientoAbierto, setSeguimientoAbierto] = useState(null);
  // Animal cuyo registro clínico está abierto (solo lectura, desde la tabla de solicitudes)
  const [historialAbierto, setHistorialAbierto] = useState(null);
  const [proximasVisitas, setProximasVisitas] = useState([]);
  const [observaciones, setObservaciones] = useState("");
  const [filtro, setFiltro] = useState("TODAS");

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(adopcionFormSchema),
    defaultValues: FORMULARIO_VACIO,
    mode: "onChange",
  });

  const campoRut = register("rut");
  const campoTelefono = register("telefono");
  const campoTieneMascotas = register("tieneOtrasMascotas");
  const campoCantidadMascotas = register("cantidadOtrasMascotas");
  const tieneOtrasMascotas = watch("tieneOtrasMascotas");

  const cargarDatos = async () => {
    try {
      setCargando(true);

      // La lista de solicitudes tiene datos personales: solo se pide si es el encargado
      const [listaAnimales, enProceso, listaAdopciones, visitas] = await Promise.all([
        animalesApi.listar(),
        adopcionesApi.animalesEnProceso(),
        esEncargado ? adopcionesApi.listar() : [],
        esEncargado ? adopcionesApi.proximasVisitas() : [],
      ]);

      setAnimales(listaAnimales);
      setIdsEnProceso(enProceso);
      setAdopciones(listaAdopciones);
      setProximasVisitas(visitas);
      setErrorServidor("");
    } catch (err) {
      setErrorServidor(`No se pudieron cargar los datos: ${err.message}`);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, [esEncargado]);

  // si se llegó desde la ficha de un animal, se deja elegido en el formulario
  useEffect(() => {
    if (animalParaAdoptar && animales.length > 0) {
      setValue("animalId", String(animalParaAdoptar), { shouldValidate: true });
    }
  }, [animalParaAdoptar, animales]);

  const animalesEnProceso = new Set(idsEnProceso);

  // Solo se pueden elegir animales disponibles para adopción
  const animalesDisponibles = animales.filter((animal) => animal.estado === "ADOPTABLE");

  const animalElegido = animales.find((animal) => String(animal.id) === watch("animalId"));

  const nombreAnimal = (animal) =>
    `${animal.nombre || "Sin nombre"} (${animal.especie?.nombre ?? "?"})`;

  const conteo = (estado) => adopciones.filter((adopcion) => adopcion.estado === estado).length;

  const adopcionesFiltradas =
    filtro === "TODAS" ? adopciones : adopciones.filter((adopcion) => adopcion.estado === filtro);

  // La tabla muestra 15 solicitudes y las demás se ven con la barra de desplazamiento.
  // Se mide dónde empieza la fila 16 porque cada fila puede tener distinta altura
  const contenedorSolicitudes = useRef(null);
  const [alturaSolicitudes, setAlturaSolicitudes] = useState(null);

  useLayoutEffect(() => {
    const medir = () => {
      const contenedor = contenedorSolicitudes.current;
      const filas = contenedor?.querySelectorAll("tbody tr");
      if (!contenedor || !filas || filas.length <= SOLICITUDES_VISIBLES) {
        setAlturaSolicitudes(null);
        return;
      }
      const inicioContenedor = contenedor.getBoundingClientRect().top - contenedor.scrollTop;
      setAlturaSolicitudes(filas[SOLICITUDES_VISIBLES].getBoundingClientRect().top - inicioContenedor);
    };

    medir();
    // Al cambiar el ancho de la pantalla las filas cambian de altura
    window.addEventListener("resize", medir);
    return () => window.removeEventListener("resize", medir);
  }, [adopcionesFiltradas.length, filtro, cargando]);

  // Tras rechazar la adopción en una visita: se cierra el seguimiento y se recarga la tabla
  // Cuando cambian las visitas en el seguimiento, solo se recarga la tabla de próximas visitas
  const recargarProximasVisitas = async () => {
    try {
      setProximasVisitas(await adopcionesApi.proximasVisitas());
    } catch (err) {
      console.error("No se pudieron actualizar las próximas visitas:", err.message);
    }
  };

  const handleAbrirSeguimiento = (adopcionId) => {
    const adopcion = adopciones.find((item) => item.id === adopcionId);
    if (adopcion) setSeguimientoAbierto(adopcion);
  };

  const handleAdopcionRechazada = async (correoEnviado) => {
    const adopcion = seguimientoAbierto;
    setSeguimientoAbierto(null);

    // Recargar limpia los avisos, por eso se muestran después
    await cargarDatos();

    const texto = `Adopción de ${adopcion.animal?.nombre || "el animal"} (${adopcion.nombre}) rechazada. El animal vuelve al refugio y queda disponible para adopción.`;
    if (correoEnviado) {
      setMensaje(`${texto} Se notificó al adoptante por correo.`);
    } else {
      setErrorServidor(`${texto} No se pudo enviar el correo al adoptante (${adopcion.email}).`);
    }
  };

  const onSubmit = async (datos) => {
    try {
      setMensaje("");
      setErrorServidor("");

      const creada = await adopcionesApi.crear(aPayload(datos));

      reset(FORMULARIO_VACIO);

      // Recargar limpia los avisos, por eso se muestran después
      await cargarDatos();

      if (creada?.correoEnviado === false) {
        setMensaje(
          "Solicitud de adopción registrada. No pudimos enviarte el correo de confirmación, pero puedes consultar el estado de tu solicitud más abajo."
        );
      } else {
        setMensaje(
          `Solicitud de adopción registrada. Te enviamos un correo de confirmación a ${creada?.email ?? "tu correo"}.`
        );
      }
    } catch (err) {
      setErrorServidor(`No se pudo registrar la adopción: ${err.message}`);
    }
  };

  const handleAbrirFicha = (adopcion) => {
    setFichaAbierta(adopcion);
    setObservaciones(adopcion.observaciones ?? "");
    setMensaje("");
    setErrorServidor("");
  };

  const handleCambiarEstado = async (adopcion, estado) => {
    if(estado === "RECHAZADA" && !observaciones.trim()) {
        setErrorServidor("Debe escribir el motivo del rechazo");
        return;
      }
    // Igual que en el backend: el motivo del rechazo tiene al menos 4 caracteres
    if (estado === "RECHAZADA" && observaciones.trim().length < 4) {
      setErrorServidor("El motivo del rechazo debe tener al menos 4 caracteres");
      return;
    }
    if (!window.confirm(`¿Cambiar la solicitud de ${adopcion.nombre} a "${formatearEnum(estado)}"?`)) {
      return;
    }

    try {
      setMensaje("");
      setErrorServidor("");

      const actualizada = await adopcionesApi.actualizar(adopcion.id, {
        estado,
        observaciones: observaciones.trim() || null,
      });

      setFichaAbierta(null);

      // Recargar limpia los avisos, por eso se muestran después
      await cargarDatos();

      // correoEnviado solo viene al aprobar o rechazar
      if (actualizada?.correoEnviado === true) {
        setMensaje(`Solicitud de ${adopcion.nombre} ${formatearEnum(estado)}. Se notificó al adoptante por correo.`);
      } else if (actualizada?.correoEnviado === false) {
        setErrorServidor(
          `Solicitud de ${adopcion.nombre} ${formatearEnum(estado)}, pero no se pudo enviar el correo al adoptante (${adopcion.email}).`
        );
      }
    } catch (err) {
      setErrorServidor(`No se pudo actualizar: ${err.message}`);
    }
  };

  return (
    <section className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-indigo-100 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-4 py-1 text-sm font-medium text-sky-700">
            🐾 Dale un hogar a quien lo necesita
          </span>
          <h2 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Adopciones
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            Completa la ficha con tus datos para solicitar la adopción de una mascota del refugio.
            Nuestro equipo revisará tu solicitud y te contactará.
          </p>
        </header>

        {/* Los errores de la evaluación se muestran dentro de la ficha abierta */}
        {errorServidor && !fichaAbierta && <Aviso tipo="error">{errorServidor}</Aviso>}
        {mensaje && <Aviso tipo="exito">{mensaje}</Aviso>}

        {/* Próximas visitas de seguimiento, solo para el encargado */}
        {esEncargado && !cargando && (
          <ProximasVisitas visitas={proximasVisitas} onAbrirSeguimiento={handleAbrirSeguimiento} />
        )}

        {/* Solo el encargado ve y evalúa las solicitudes */}
        {esEncargado && (
          <div className={claseTarjeta}>
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-2xl font-bold text-slate-900">Solicitudes</h3>
                <p className="text-sm text-slate-500">
                  {conteo("PENDIENTE") + conteo("EN_REVISION")} por evaluar de {adopciones.length} en total
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {FILTROS.map((estado) => {
                  const activo = filtro === estado;
                  const cantidad = estado === "TODAS" ? adopciones.length : conteo(estado);
                  return (
                    <button
                      key={estado}
                      type="button"
                      onClick={() => setFiltro(estado)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                        activo
                          ? "bg-slate-900 text-white shadow"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {estado === "TODAS" ? "Todas" : formatearEnum(estado)} · {cantidad}
                    </button>
                  );
                })}
              </div>
            </div>

            {cargando ? (
              <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-sky-600" />
                Cargando...
              </div>
            ) : adopcionesFiltradas.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-4xl">📭</p>
                <p className="mt-2 font-medium text-slate-600">
                  {adopciones.length === 0
                    ? "No hay solicitudes de adopción."
                    : "No hay solicitudes con este estado."}
                </p>
              </div>
            ) : (
              <>
              {adopcionesFiltradas.length > SOLICITUDES_VISIBLES && (
                <p className="mt-4 text-xs text-slate-500">
                  Mostrando {SOLICITUDES_VISIBLES} de {adopcionesFiltradas.length} solicitudes. Desliza dentro de la tabla para ver las demás.
                </p>
              )}
              <div
                ref={contenedorSolicitudes}
                className="mt-4 overflow-auto rounded-xl"
                style={alturaSolicitudes ? { maxHeight: alturaSolicitudes } : undefined}
              >
                <table className="min-w-full text-left text-sm">
                  {/* El encabezado queda fijo arriba al deslizar */}
                  <thead className="sticky top-0 z-10 bg-white shadow-[0_1px_0_0_rgb(241_245_249)]">
                    <tr className="text-xs uppercase tracking-wider text-slate-500">
                      <th className="px-3 py-3 font-semibold">Animal</th>
                      <th className="px-3 py-3 font-semibold">Adoptante</th>
                      <th className="px-3 py-3 font-semibold">Contacto</th>
                      <th className="px-3 py-3 font-semibold">Comuna</th>
                      <th className="px-3 py-3 font-semibold">Fecha</th>
                      <th className="px-3 py-3 font-semibold">Estado</th>
                      <th className="px-3 py-3 font-semibold text-right">Acciones</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {adopcionesFiltradas.map((adopcion) => (
                      <tr key={adopcion.id} className="transition hover:bg-sky-50/60">
                        <td className="px-3 py-3">
                          {/* Al presionar el animal se abre su registro clínico y su estado */}
                          <button
                            type="button"
                            onClick={() => setHistorialAbierto(adopcion.animal)}
                            title="Ver registro clínico y estado del animal"
                            className="group flex items-center gap-3 rounded-xl p-1 -m-1 text-left transition hover:bg-sky-100/70"
                          >
                            <FotoAnimal animal={adopcion.animal} />
                            <span className="min-w-0">
                              <span className="block font-medium text-slate-800 group-hover:text-sky-700 group-hover:underline">
                                {nombreAnimal(adopcion.animal)}
                              </span>
                              <span className="block text-xs text-slate-500">🩺 Ver registro clínico</span>
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-800">{adopcion.nombre}</p>
                          <p className="text-xs text-slate-500">{adopcion.rut}</p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">
                          <p>{adopcion.email}</p>
                          <p className="text-xs text-slate-500">{adopcion.telefono}</p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{COMUNAS[adopcion.comuna] ?? adopcion.comuna}</td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {new Date(adopcion.fechaSolicitud).toLocaleDateString("es-CL")}
                        </td>
                        <td className="px-3 py-3">
                          <InsigniaEstado estado={adopcion.estado} />
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end whitespace-nowrap">
                            {/* Las adopciones aprobadas solo tienen el botón de seguimiento */}
                            {adopcion.estado === "APROBADA" ? (
                              <button
                                type="button"
                                onClick={() => setSeguimientoAbierto(adopcion)}
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                              >
                                Seguimiento
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAbrirFicha(adopcion)}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                  ACCIONES[adopcion.estado]
                                    ? "bg-sky-600 text-white hover:bg-sky-700"
                                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                }`}
                              >
                                {ACCIONES[adopcion.estado] ? "Evaluar" : "Ver ficha"}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className={claseTarjeta}>
          <div className="flex flex-col gap-1 border-b border-slate-100 pb-5">
            <h3 className="text-2xl font-bold text-slate-900">Ficha de adopción</h3>
            <p className="text-sm text-slate-500">
              Los animales que ya tienen una adopción en proceso aparecen bloqueados.
            </p>
          </div>

          <fieldset className="mt-6">
            <legend className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              1 · Mascota
            </legend>

            <div className="mt-3 flex flex-col gap-4 md:flex-row md:items-end">
              <Campo id="animalId" label="Animal" error={errors.animalId} className="flex-1">
                <select id="animalId" className={claseCampo} {...register("animalId")}>
                  <option value="">Seleccione un animal</option>

                  {animalesDisponibles.map((animal) => (
                    <option
                      key={animal.id}
                      value={animal.id}
                      disabled={animalesEnProceso.has(animal.id)}
                    >
                      {nombreAnimal(animal)}
                      {animalesEnProceso.has(animal.id) ? " — adopción en proceso" : ""}
                    </option>
                  ))}
                </select>
              </Campo>

              {animalElegido && (
                <div className="flex items-center gap-3 rounded-2xl bg-sky-50 px-4 py-2.5 ring-1 ring-sky-100">
                  <FotoAnimal animal={animalElegido} />
                  <div className="text-sm">
                    <p className="font-semibold text-slate-800">
                      {animalElegido.nombre || "Sin nombre"}
                    </p>
                    <p className="capitalize text-slate-500">
                      {animalElegido.especie?.nombre} · {formatearEnum(animalElegido.sexo)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              2 · Tus datos
            </legend>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <Campo id="nombre" label="Nombre completo" error={errors.nombre}>
                <input type="text" id="nombre" maxLength={57} className={claseCampo} {...register("nombre")} />
              </Campo>

              <Campo id="rut" label="RUT" error={errors.rut}>
                <input
                  type="text"
                  id="rut"
                  placeholder="12.345.678-5"
                  maxLength={12}
                  className={claseCampo}
                  {...campoRut}
                  // Pone los puntos y el guion mientras el usuario escribe
                  onChange={(e) => {
                    e.target.value = formatearRut(e.target.value);
                    campoRut.onChange(e);
                  }}
                />
              </Campo>

              <Campo id="email" label="Correo electrónico" error={errors.email}>
                <input
                  type="email"
                  id="email"
                  placeholder="correo@ejemplo.com"
                  maxLength={254}
                  className={claseCampo}
                  {...register("email")}
                />
              </Campo>

              <Campo id="telefono" label="Teléfono" error={errors.telefono}>
                <input
                  type="tel"
                  id="telefono"
                  placeholder="9 1234 5678"
                  maxLength={11}
                  inputMode="numeric"
                  className={claseCampo}
                  {...campoTelefono}
                  // Solo celulares: empieza con 9 y se agrupa como "9 1234 5678"
                  onChange={(e) => {
                    e.target.value = formatearTelefono(e.target.value);
                    campoTelefono.onChange(e);
                  }}
                />
              </Campo>
            </div>
          </fieldset>

          <fieldset className="mt-8">
            <legend className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              3 · Tu hogar
            </legend>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              <Campo id="direccion" label="Dirección" error={errors.direccion}>
                <input type="text" id="direccion" maxLength={100} className={claseCampo} {...register("direccion")} />
              </Campo>

              <Campo id="comuna" label="Comuna" error={errors.comuna}>
                <select id="comuna" className={claseCampo} {...register("comuna")}>
                  <option value="">Seleccione una comuna</option>

                  {Object.entries(COMUNAS).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
              </Campo>

              <Campo
                id="tipoVivienda"
                label="Tipo de vivienda"
                error={errors.tipoVivienda}
                className="md:col-span-2"
              >
                <select id="tipoVivienda" className={claseCampo} {...register("tipoVivienda")}>
                  <option value="">Seleccione un tipo de vivienda</option>

                  {Object.entries(TIPOS_VIVIENDA).map(([valor, texto]) => (
                    <option key={valor} value={valor}>
                      {texto}
                    </option>
                  ))}
                </select>
              </Campo>

              <Campo id="tieneOtrasMascotas" label="¿Tiene otras mascotas en su hogar?" error={errors.tieneOtrasMascotas}>
                <select
                  id="tieneOtrasMascotas"
                  className={claseCampo}
                  {...campoTieneMascotas}
                  // Al responder "No" se borra la cantidad escrita
                  onChange={(e) => {
                    campoTieneMascotas.onChange(e);
                    if (e.target.value !== "SI") setValue("cantidadOtrasMascotas", "", { shouldValidate: true });
                  }}
                >
                  <option value="">Seleccione una opción</option>
                  <option value="SI">Sí</option>
                  <option value="NO">No</option>
                </select>
              </Campo>

              {tieneOtrasMascotas === "SI" ? (
                <Campo id="cantidadOtrasMascotas" label="¿Cuántas mascotas tiene?" error={errors.cantidadOtrasMascotas}>
                  <input
                    type="text"
                    id="cantidadOtrasMascotas"
                    inputMode="numeric"
                    placeholder="Entre 1 y 50"
                    maxLength={2}
                    className={claseCampo}
                    {...campoCantidadMascotas}
                    // Solo deja escribir números
                    onChange={(e) => {
                      e.target.value = e.target.value.replace(/\D/g, "");
                      campoCantidadMascotas.onChange(e);
                    }}
                  />
                </Campo>
              ) : (
                <div className="hidden md:block" aria-hidden="true" />
              )}

              <Campo id="motivo" label="¿Por qué quiere adoptar?" error={errors.motivo} className="md:col-span-2">
                <textarea
                  id="motivo"
                  rows={3}
                  maxLength={300}
                  placeholder="Cuéntenos por qué quiere adoptar y cómo cuidará a la mascota"
                  className={claseCampo}
                  {...register("motivo")}
                />
                {/* Contador para que sepa cuánto le falta o le queda */}
                <p className="mt-1 text-right text-xs text-slate-400">{(watch("motivo") ?? "").trim().length}/300</p>
              </Campo>
            </div>
          </fieldset>

          <div className="mt-8 flex justify-end border-t border-slate-100 pt-6">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-3 font-semibold text-white shadow-lg shadow-sky-600/25 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
            >
              {isSubmitting ? "Enviando..." : "Enviar solicitud"}
              {!isSubmitting && <span aria-hidden="true">→</span>}
            </button>
          </div>
        </form>

        {/* El adoptante consulta el estado de sus solicitudes (el encargado ya las ve en la tabla) */}
        {!esEncargado && <ConsultaSolicitud />}
      </div>

      {esEncargado && fichaAbierta && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setFichaAbierta(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-ficha"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">Solicitud de {fichaAbierta.nombre}</p>
                <h3 id="titulo-ficha" className="mt-1 text-xl font-bold text-slate-900">
                  {nombreAnimal(fichaAbierta.animal)}
                </h3>
                <div className="mt-2">
                  <InsigniaEstado estado={fichaAbierta.estado} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFichaAbierta(null)}
                aria-label="Cerrar"
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {errorServidor && (
              <div className="mt-4">
                <Aviso tipo="error">{errorServidor}</Aviso>
              </div>
            )}

            <dl className="mt-6 grid gap-x-6 gap-y-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
              {CAMPOS_FICHA.map(({ campo, label }) => (
                <div
                  key={campo}
                  className={campo === "motivo" ? "min-w-0 sm:col-span-2" : "min-w-0"}
                >
                  <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</dt>
                  <dd className="mt-0.5 whitespace-pre-line break-words text-slate-800">
                    {campo === "tipoVivienda"
                      ? TIPOS_VIVIENDA[fichaAbierta.tipoVivienda] || "—"
                      : campo === "tieneOtrasMascotas"
                        ? textoOtrasMascotas(fichaAbierta)
                      : campo === "comuna"
                        ? COMUNAS[fichaAbierta.comuna] || "—"
                        : fichaAbierta[campo] || "—"}
                  </dd>
                </div>
              ))}
            </dl>

            {ACCIONES[fichaAbierta.estado] ? (
              <>
                <div className="mt-6">
                  <label htmlFor="observacionesEvaluacion" className="text-sm font-medium text-slate-700">
                    Observaciones de la evaluación
                  </label>
                  <textarea
                    id="observacionesEvaluacion"
                    rows={3}
                    maxLength={300}
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value)}
                    className={claseCampo}
                  />
                </div>

                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  {ACCIONES[fichaAbierta.estado].map((accion) => (
                    <button
                      key={accion.estado}
                      type="button"
                      onClick={() => handleCambiarEstado(fichaAbierta, accion.estado)}
                      className={`rounded-xl px-4 py-2 text-sm font-semibold shadow-sm transition ${ESTILO_ACCION[accion.estado]}`}
                    >
                      {accion.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-6 rounded-2xl bg-slate-50 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Observaciones</p>
                <p className="mt-0.5 whitespace-pre-line break-words text-slate-800">{fichaAbierta.observaciones || "—"}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Seguimiento post adopción: solo para adopciones aprobadas */}
      {esEncargado && historialAbierto && (
        <HistorialClinicoAnimal animal={historialAbierto} onCerrar={() => setHistorialAbierto(null)} />
      )}

      {esEncargado && seguimientoAbierto && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setSeguimientoAbierto(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-seguimiento"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">Seguimiento de la adopción</p>
                <h3 id="titulo-seguimiento" className="mt-1 text-xl font-bold text-slate-900">
                  {nombreAnimal(seguimientoAbierto.animal)}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSeguimientoAbierto(null)}
                aria-label="Cerrar"
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <dl className="mt-5 grid gap-x-6 gap-y-3 rounded-2xl bg-slate-50 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Adoptante</dt>
                <dd className="mt-0.5 text-slate-800">{seguimientoAbierto.nombre}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Teléfono</dt>
                <dd className="mt-0.5 text-slate-800">{seguimientoAbierto.telefono}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Dirección</dt>
                <dd className="mt-0.5 text-slate-800">
                  {seguimientoAbierto.direccion}, {COMUNAS[seguimientoAbierto.comuna] ?? seguimientoAbierto.comuna}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">Correo</dt>
                <dd className="mt-0.5 break-all text-slate-800">{seguimientoAbierto.email}</dd>
              </div>
            </dl>

            <VisitasAdopcion
              adopcion={seguimientoAbierto}
              onAdopcionRechazada={handleAdopcionRechazada}
              visitasAgendadas={proximasVisitas}
              onCambio={recargarProximasVisitas}
            />
          </div>
        </div>
      )}
    </section>
  );
}

// Se sigue exportando desde aquí porque AnimalesPage lo importa de este archivo
export { HistorialClinicoAnimal } from "../components/adopciones/HistorialClinicoAnimal.jsx";

export default AdopcionesPage;
