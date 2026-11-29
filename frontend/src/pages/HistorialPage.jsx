import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { animalesApi, cuentasApi, registrosClinicosApi } from "../services/api.js";
import {
  registroClinicoFormSchema,
  TIPOS_REGISTRO_CLINICO,
  nombreVeterinario,
  hoyComoTexto,
} from "../schemas/registroClinico.schema.js";
import { ESTILO_ESTADO_ANIMAL, puedeEditarHistorial } from "../utils.js";
import { estilosUI } from "../components/EstilosUI.jsx";

const formatearEnum = (valor) => valor.replaceAll("_", " ").toLowerCase();
// La fecha se guarda a medianoche UTC; sin timeZone se mostraría el día anterior en Chile
const formatearFecha = (fecha) =>
  new Date(fecha).toLocaleDateString("es-CL", { timeZone: "UTC" });

const nombreAnimal = (animal) =>
  `${animal.nombre || "Sin nombre"} (${animal.especie?.nombre ?? "?"})`;

const iconoAnimal = (animal) => (animal.especie?.nombre === "Gato" ? "🐱" : "🐶");

// Animales que ya no están en el refugio: su historial queda solo para consulta (igual que en el backend)
const ESTADOS_FUERA_DEL_REFUGIO = ["ADOPTADO", "FALLECIDO", "EXTRAVIADO"];

// Día de ingreso al refugio como "AAAA-MM-DD" (hora local), el formato del input type="date"
const diaDeIngreso = (animal) => {
  const ingreso = new Date(animal.fechaIngreso);
  const mes = String(ingreso.getMonth() + 1).padStart(2, "0");
  const dia = String(ingreso.getDate()).padStart(2, "0");
  return `${ingreso.getFullYear()}-${mes}-${dia}`;
};

// "AAAA-MM-DD" → "DD-MM-AAAA"
const textoDia = (dia) => dia.split("-").reverse().join("-");

// Ícono y colores de cada tipo de registro
const ESTILO_TIPO = {
  CONSULTA: { icono: "🩺", clase: "bg-sky-100 text-sky-800 ring-sky-200" },
  VACUNA: { icono: "💉", clase: "bg-emerald-100 text-emerald-800 ring-emerald-200" },
  DESPARASITACION: { icono: "🪱", clase: "bg-lime-100 text-lime-800 ring-lime-200" },
  CIRUGIA: { icono: "🏥", clase: "bg-rose-100 text-rose-800 ring-rose-200" },
  ESTERILIZACION: { icono: "✂️", clase: "bg-violet-100 text-violet-800 ring-violet-200" },
  TRATAMIENTO: { icono: "💊", clase: "bg-amber-100 text-amber-800 ring-amber-200" },
  EXAMEN: { icono: "🔬", clase: "bg-indigo-100 text-indigo-800 ring-indigo-200" },
  OTRO: { icono: "📋", clase: "bg-slate-100 text-slate-700 ring-slate-200" },
};


const claseCampo = `mt-1 block ${estilosUI.campo}`;

const claseTarjeta = estilosUI.tarjeta;

const claseBotonPrincipal = estilosUI.botonPrincipal;

// veterinarioId: el veterinario que inició sesión queda seleccionado por defecto
const formularioVacio = (veterinarioId = "") => ({
  fecha: hoyComoTexto(),
  tipo: "",
  descripcion: "",
  diagnostico: "",
  tratamiento: "",
  veterinarioId: veterinarioId,
  observaciones: "",
});

const aFormulario = (registro) => ({
  fecha: registro.fecha.slice(0, 10),
  tipo: registro.tipo,
  descripcion: registro.descripcion,
  diagnostico: registro.diagnostico ?? "",
  tratamiento: registro.tratamiento ?? "",
  veterinarioId: registro.veterinarioId ? String(registro.veterinarioId) : "",
  observaciones: registro.observaciones ?? "",
});

// Campos opcionales del formulario (los que se llenan "cuando corresponde")
const CAMPOS_TEXTO = [
  { nombre: "diagnostico", etiqueta: "Diagnóstico", maximo: 100 },
  { nombre: "tratamiento", etiqueta: "Tratamiento", maximo: 150 },
  { nombre: "observaciones", etiqueta: "Observaciones adicionales", maximo: 200 },
];

// Detalles de un registro que se muestran solo si tienen valor
const DETALLES_REGISTRO = [
  { campo: "diagnostico", etiqueta: "Diagnóstico" },
  { campo: "tratamiento", etiqueta: "Tratamiento" },
  { campo: "observaciones", etiqueta: "Observaciones" },
];

function Campo({ id, label, error, opcional, className = "", children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
        {opcional && <span className="ml-1 font-normal text-slate-400">(opcional)</span>}
      </label>
      {children}
      {error && <p className="mt-1 text-sm text-rose-600">{error.message}</p>}
    </div>
  );
}

// Si la URL de la foto no carga, se muestra el ícono de la especie
function FotoAnimal({ animal, className }) {
  // Se guarda la URL que falló, para volver a intentar si cambia el animal
  const [urlFallida, setUrlFallida] = useState(null);

  if (animal.fotografiaUrl && animal.fotografiaUrl !== urlFallida) {
    return (
      <img
        src={animal.fotografiaUrl}
        alt={animal.nombre || "Mascota"}
        onError={() => setUrlFallida(animal.fotografiaUrl)}
        className={`${className} object-cover`}
      />
    );
  }
  return (
    <span className={`${className} flex items-center justify-center bg-rose-100 text-2xl`}>
      {iconoAnimal(animal)}
    </span>
  );
}

function InsigniaTipo({ tipo }) {
  const { icono, clase } = ESTILO_TIPO[tipo] ?? ESTILO_TIPO.OTRO;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${clase}`}
    >
      <span aria-hidden="true">{icono}</span>
      {formatearEnum(tipo)}
    </span>
  );
}

function Aviso({ tipo, children }) {
  const estilos =
    tipo === "error"
      ? "bg-rose-50 text-rose-800 ring-rose-200"
      : "bg-emerald-50 text-emerald-800 ring-emerald-200";
  return (
    <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ring-1 ${estilos}`}>
      <span aria-hidden="true">{tipo === "error" ? "⚠️" : "✅"}</span>
      <p>{children}</p>
    </div>
  );
}

// Los adoptantes solo consultan el historial. El veterinario (o un administrador)
// además puede registrar nuevos antecedentes y actualizar los existentes
function HistorialPage({ cuenta }) {
  const esVeterinario = puedeEditarHistorial(cuenta);

  const [animales, setAnimales] = useState([]);
  const [seleccionado, setSeleccionado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [error, setError] = useState("");
  // null: formulario cerrado, "nuevo": agregando, número: id del registro que se edita
  const [editando, setEditando] = useState(null);
  const [mensaje, setMensaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  // Filtro del veterinario: todas, solo las que siguen en el refugio o solo las adoptadas
  const [filtroAdopcion, setFiltroAdopcion] = useState("TODAS");
  const panelHistorial = useRef(null);
  // Veterinarios que trabajan actualmente en el refugio (solo se cargan para quien edita)
  const [veterinarios, setVeterinarios] = useState([]);

  // Si quien inició sesión es veterinario, queda como responsable por defecto
  const veterinarioPorDefecto = cuenta?.tipo === "VETERINARIO" ? String(cuenta.id) : "";

  const {
    register,
    handleSubmit,
    reset,
    setError: setErrorCampo,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registroClinicoFormSchema),
    defaultValues: formularioVacio(veterinarioPorDefecto),
  });

  useEffect(() => {
    const cargarAnimales = async () => {
      try {
        const lista = await animalesApi.listar();
        // El veterinario también necesita ver a los animales ya adoptados
        setAnimales(esVeterinario ? lista : lista.filter((animal) => animal.estado !== "ADOPTADO"));
        setError("");
      } catch (err) {
        setError(`No se pudieron cargar los animales: ${err.message}`);
      } finally {
        setCargando(false);
      }
    };

    cargarAnimales();
  }, [esVeterinario]);

  useEffect(() => {
    if (!esVeterinario) return;

    cuentasApi
      .listarVeterinarios()
      .then(setVeterinarios)
      .catch((err) => setError(`No se pudo cargar la lista de veterinarios: ${err.message}`));
  }, [esVeterinario]);

  // Al abrir el historial de otro animal se baja hasta el panel
  useEffect(() => {
    panelHistorial.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [seleccionado?.id]);

  const cargarHistorial = async (animalId) => {
    try {
      setCargandoHistorial(true);
      setError("");
      setSeleccionado(await animalesApi.historial(animalId));
    } catch (err) {
      setError(`No se pudo cargar el historial clínico: ${err.message}`);
    } finally {
      setCargandoHistorial(false);
    }
  };

  const cerrarFormulario = () => {
    setEditando(null);
    reset(formularioVacio(veterinarioPorDefecto));
  };

  const handleVerHistorial = (animal) => {
    cerrarFormulario();
    setMensaje("");
    cargarHistorial(animal.id);
  };

  const handleCerrarHistorial = () => {
    cerrarFormulario();
    setMensaje("");
    setSeleccionado(null);
  };

  const handleAgregar = () => {
    setMensaje("");
    setError("");
    reset(formularioVacio(veterinarioPorDefecto));
    setEditando("nuevo");
  };

  const handleEditar = (registro) => {
    setMensaje("");
    setError("");
    reset(aFormulario(registro));
    setEditando(registro.id);
  };

  const onSubmit = async (datos) => {
    // La fecha no puede ser anterior al ingreso al refugio. Al editar, solo se revisa si se cambió
    const fechaOriginal = registroEditado?.fecha.slice(0, 10);
    if (datos.fecha !== fechaOriginal && datos.fecha < fechaMinima) {
      setErrorCampo("fecha", {
        message: `La fecha no puede ser anterior al ingreso del animal al refugio (${textoDia(fechaMinima)})`,
      });
      return;
    }

    try {
      setError("");
      if (editando === "nuevo") {
        await registrosClinicosApi.crear(seleccionado.id, datos);
        setMensaje("Registro clínico agregado.");
      } else {
        await registrosClinicosApi.actualizar(seleccionado.id, editando, datos);
        setMensaje("Registro clínico actualizado.");
      }
      cerrarFormulario();
      // Se vuelve a pedir al backend para mostrar lo que quedó guardado
      await cargarHistorial(seleccionado.id);
    } catch (err) {
      setError(`No se pudo guardar el registro clínico: ${err.message}`);
    }
  };

  // Al editar un registro cuyo veterinario ya no trabaja en el refugio, se mantiene como opción
  // para no obligar a cambiarlo
  const registroEditado =
    typeof editando === "number" ? seleccionado?.registrosClinicos?.find((r) => r.id === editando) : null;
  const veterinarioAnterior = registroEditado?.veterinario;

  // Un animal adoptado, fallecido o extraviado ya no está en el refugio: su historial solo se consulta
  const fueraDelRefugio = ESTADOS_FUERA_DEL_REFUGIO.includes(seleccionado?.estado);
  const puedeModificar = esVeterinario && !fueraDelRefugio;
  // Primer día que se puede elegir: el día en que el animal ingresó al refugio
  const fechaMinima = seleccionado?.fechaIngreso ? diaDeIngreso(seleccionado) : undefined;
  const opcionesVeterinario =
    veterinarioAnterior && !veterinarios.some((v) => v.id === veterinarioAnterior.id)
      ? [...veterinarios, { ...veterinarioAnterior, yaNoTrabaja: true }]
      : veterinarios;

  const texto = busqueda.trim().toLowerCase();
  const cumpleFiltroAdopcion = (animal) =>
    filtroAdopcion === "TODAS" ||
    (filtroAdopcion === "ADOPTADAS" ? animal.estado === "ADOPTADO" : animal.estado !== "ADOPTADO");

  const animalesFiltrados = animales.filter(
    (animal) =>
      cumpleFiltroAdopcion(animal) &&
      `${animal.nombre ?? ""} ${animal.especie?.nombre ?? ""}`.toLowerCase().includes(texto)
  );

  const cantidadAdoptadas = animales.filter((animal) => animal.estado === "ADOPTADO").length;
  const opcionesFiltroAdopcion = [
    { valor: "TODAS", texto: "Todas", cantidad: animales.length },
    { valor: "EN_REFUGIO", texto: "En el refugio", cantidad: animales.length - cantidadAdoptadas },
    { valor: "ADOPTADAS", texto: "Adoptadas", cantidad: cantidadAdoptadas },
  ];

  return (
    <section className={estilosUI.pagina}>
      <div className={estilosUI.contenedor}>

        <header className={estilosUI.encabezado}>
          <h1 className={estilosUI.titulo}>
            🩺 Historial clínico
          </h1>

          <p className={estilosUI.subtitulo}>
            {esVeterinario
              ? "Selecciona un animal para registrar nuevos antecedentes veterinarios o actualizar los existentes."
              : "Conoce los antecedentes veterinarios de cada mascota: vacunas, consultas, tratamientos y más."}
          </p>
        </header>


        {/* Los errores del formulario se muestran dentro de la ventana del formulario */}
        {error && editando === null && <Aviso tipo="error">{error}</Aviso>}

        <div className={claseTarjeta}>
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="text-2xl font-bold text-slate-900">Mascotas</h3>
              <p className="text-sm text-slate-500">
                {animales.length} {animales.length === 1 ? "mascota" : "mascotas"}
                {esVeterinario ? " (incluye adoptadas)" : " disponibles"}
              </p>
            </div>
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o especie..."
              aria-label="Buscar mascota"
              className={`${claseCampo} sm:max-w-xs`}
            />
          </div>

          {/* Solo el veterinario ve las mascotas adoptadas, así que solo él puede filtrarlas */}
          {esVeterinario && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar mascotas">
              {opcionesFiltroAdopcion.map(({ valor, texto: etiqueta, cantidad }) => {
                const activo = filtroAdopcion === valor;
                return (
                  <button
                    key={valor}
                    type="button"
                    onClick={() => setFiltroAdopcion(valor)}
                    aria-pressed={activo}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      activo
                        ? "bg-rose-600 text-white shadow-sm"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {etiqueta} ({cantidad})
                  </button>
                );
              })}
            </div>
          )}

          {cargando ? (
            <div className="flex items-center justify-center gap-3 py-12 text-slate-500">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-rose-600" />
              Cargando...
            </div>
          ) : animalesFiltrados.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-4xl">🐾</p>
              <p className="mt-2 font-medium text-slate-600">
                {animales.length === 0 ? "No hay mascotas disponibles." : "Ninguna mascota coincide con la búsqueda."}
              </p>
            </div>
          ) : (
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {animalesFiltrados.map((animal) => {
                const activo = seleccionado?.id === animal.id;
                return (
                  <li
                    key={animal.id}
                    className={`flex flex-col rounded-2xl p-4 ring-1 transition ${activo
                      ? "bg-rose-50 ring-2 ring-rose-400"
                      : "bg-white ring-slate-200 hover:-translate-y-0.5 hover:shadow-lg"
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <FotoAnimal animal={animal} className="h-12 w-12 shrink-0 rounded-full" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {animal.nombre || "Sin nombre"}
                        </p>
                        <p className="text-sm capitalize text-slate-500">
                          {animal.especie?.nombre} · {formatearEnum(animal.sexo)}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`mt-3 inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${ESTILO_ESTADO_ANIMAL[animal.estado] ?? ""
                        }`}
                    >
                      {formatearEnum(animal.estado)}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleVerHistorial(animal)}
                      disabled={cargandoHistorial}
                      className={`mt-4 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60 ${activo
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                    >
                      {esVeterinario ? "Historial clínico" : "Ver historial clínico"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {seleccionado && (
          <div ref={panelHistorial} className={`${claseTarjeta} scroll-mt-6`}>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-4">
                <FotoAnimal animal={seleccionado} className="h-14 w-14 shrink-0 rounded-2xl" />
                <div>
                  <h3 className="text-2xl font-bold text-slate-900">
                    Historial clínico de {nombreAnimal(seleccionado)}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {esVeterinario
                      ? "Puedes agregar nuevos registros o actualizar los existentes."
                      : "Información de solo lectura registrada por el equipo veterinario del refugio."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCerrarHistorial}
                aria-label="Cerrar"
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {mensaje && (
              <div className="mt-5">
                <Aviso tipo="exito">{mensaje}</Aviso>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-600">
                {seleccionado.registrosClinicos.length}{" "}
                {seleccionado.registrosClinicos.length === 1 ? "registro" : "registros"}
              </p>
              {puedeModificar && (
                <button type="button" onClick={handleAgregar} className={claseBotonPrincipal}>
                  <span aria-hidden="true">＋</span>
                  Agregar registro
                </button>
              )}
            </div>

            {esVeterinario && fueraDelRefugio && (
              <p className="mt-3 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">
                Este animal ya no está en el refugio ({formatearEnum(seleccionado.estado)}): su historial clínico
                queda solo para consulta.
              </p>
            )}

            {seleccionado.registrosClinicos.length === 0 ? (
              <div className="mt-4 rounded-2xl border-2 border-dashed border-slate-200 py-12 text-center">
                <p className="text-4xl">📄</p>
                <p className="mt-2 font-medium text-slate-600">
                  Esta mascota no tiene antecedentes veterinarios registrados.
                </p>
              </div>
            ) : (
              <ol className="relative mt-6 space-y-6 border-l-2 border-rose-100 pl-6 sm:ml-2">
                {seleccionado.registrosClinicos.map((registro) => {
                  const detalles = DETALLES_REGISTRO.filter(({ campo }) => registro[campo]);
                  return (
                    <li key={registro.id} className="relative">
                      <span className="absolute -left-[33px] top-5 h-4 w-4 rounded-full border-4 border-white bg-rose-400 shadow" />
                      <article
                        className={`rounded-2xl p-5 ring-1 transition ${editando === registro.id ? "bg-amber-50 ring-2 ring-amber-300" : "bg-white ring-slate-200"
                          }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <time className="text-sm font-semibold text-slate-900">
                              {formatearFecha(registro.fecha)}
                            </time>
                            <InsigniaTipo tipo={registro.tipo} />
                          </div>
                          {puedeModificar && (
                            <button
                              type="button"
                              onClick={() => handleEditar(registro)}
                              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
                            >
                              Editar
                            </button>
                          )}
                        </div>

                        {/* break-words: un texto largo sin espacios se corta dentro de la tarjeta en vez de salirse */}
                        <p className="mt-3 whitespace-pre-line break-words text-slate-800">{registro.descripcion}</p>

                        {detalles.length > 0 && (
                          <dl className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
                            {detalles.map(({ campo, etiqueta }) => (
                              <div key={campo} className="min-w-0">
                                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                  {etiqueta}
                                </dt>
                                <dd className="mt-0.5 whitespace-pre-line break-words text-sm text-slate-800">{registro[campo]}</dd>
                              </div>
                            ))}
                          </dl>
                        )}

                        <p className="mt-3 text-xs text-slate-500">
                          👩‍⚕️ {nombreVeterinario(registro.veterinario)}
                        </p>
                      </article>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        )}
      </div>

      {puedeModificar && seleccionado && editando !== null && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => !isSubmitting && cerrarFormulario()}
        >
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-formulario"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">{nombreAnimal(seleccionado)}</p>
                <h4 id="titulo-formulario" className="mt-1 text-xl font-bold text-slate-900">
                  {editando === "nuevo" ? "Nuevo registro clínico" : "Actualizar registro clínico"}
                </h4>
              </div>
              <button
                type="button"
                onClick={cerrarFormulario}
                disabled={isSubmitting}
                aria-label="Cerrar formulario"
                className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {error && (
              <div className="mt-4">
                <Aviso tipo="error">{error}</Aviso>
              </div>
            )}

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <Campo id="fecha" label="Fecha" error={errors.fecha}>
                <input
                  id="fecha"
                  type="date"
                  min={fechaMinima}
                  max={hoyComoTexto()}
                  className={claseCampo}
                  {...register("fecha")}
                />
              </Campo>

              <Campo id="tipo" label="Tipo de registro" error={errors.tipo}>
                <select id="tipo" className={claseCampo} {...register("tipo")}>
                  <option value="">Seleccione un tipo</option>
                  {TIPOS_REGISTRO_CLINICO.map((tipo) => (
                    <option key={tipo} value={tipo}>
                      {ESTILO_TIPO[tipo].icono} {formatearEnum(tipo)}
                    </option>
                  ))}
                </select>
              </Campo>

              <Campo id="descripcion" label="Descripción" error={errors.descripcion} className="sm:col-span-2">
                <textarea id="descripcion" rows={3} maxLength={200} className={claseCampo} {...register("descripcion")} />
              </Campo>

              {CAMPOS_TEXTO.map(({ nombre, etiqueta, maximo }) => (
                <Campo
                  key={nombre}
                  id={nombre}
                  label={etiqueta}
                  opcional
                  error={errors[nombre]}
                  className={nombre === "observaciones" ? "sm:col-span-2" : ""}
                >
                  <textarea id={nombre} rows={2} maxLength={maximo} className={claseCampo} {...register(nombre)} />
                </Campo>
              ))}

              <Campo
                id="veterinario"
                label="Veterinario responsable"
                error={errors.veterinarioId}
                className="sm:col-span-2"
              >
                <select id="veterinario" className={claseCampo} {...register("veterinarioId")}>
                  <option value="">Seleccione un veterinario</option>

                  {opcionesVeterinario.map((veterinario) => (
                    <option key={veterinario.id} value={veterinario.id}>
                      {nombreVeterinario(veterinario)}
                      {veterinario.yaNoTrabaja ? " (ya no trabaja en el refugio)" : ""}
                    </option>
                  ))}
                </select>
                {veterinarios.length === 0 && (
                  <p className="mt-1 text-sm text-amber-700">
                    No hay veterinarios registrados. El administrador debe agregarlos como trabajadores.
                  </p>
                )}
              </Campo>
            </div>

            <div className="mt-8 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={cerrarFormulario}
                disabled={isSubmitting}
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button type="submit" disabled={isSubmitting} className={claseBotonPrincipal}>
                {isSubmitting
                  ? "Guardando..."
                  : editando === "nuevo"
                    ? "Guardar registro"
                    : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}

export default HistorialPage;
