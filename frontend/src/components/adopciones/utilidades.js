// Botones de la evaluación. No hay "Cancelar": cumple la misma función que "Rechazar"
export const ACCIONES = {
  PENDIENTE: [
    { estado: "EN_REVISION", label: "Pasar a revisión" },
    { estado: "APROBADA", label: "Aprobar" },
    { estado: "RECHAZADA", label: "Rechazar" },
  ],

  EN_REVISION: [
    { estado: "APROBADA", label: "Aprobar" },
    { estado: "RECHAZADA", label: "Rechazar" },
  ],
};

// Colores de cada estado (insignias, filtros y botones de evaluación)
export const ESTILO_ESTADO = {
  PENDIENTE: "bg-amber-100 text-amber-800 ring-amber-200",
  EN_REVISION: "bg-sky-100 text-sky-800 ring-sky-200",
  APROBADA: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  RECHAZADA: "bg-rose-100 text-rose-800 ring-rose-200",
};

export const ESTILO_ACCION = {
  EN_REVISION: "bg-sky-600 hover:bg-sky-700 text-white",
  APROBADA: "bg-emerald-600 hover:bg-emerald-700 text-white",
  RECHAZADA: "bg-rose-600 hover:bg-rose-700 text-white",
};

export const FILTROS = ["TODAS", "PENDIENTE", "EN_REVISION", "APROBADA", "RECHAZADA"];

// Solicitudes visibles en la tabla; el resto se ve deslizando dentro de la tabla
export const SOLICITUDES_VISIBLES = 15;

export const FORMULARIO_VACIO = {
  animalId: "",
  nombre: "",
  rut: "",
  email: "",
  telefono: "",
  direccion: "",
  comuna: "",
  tipoVivienda: "",
  tieneOtrasMascotas: "",
  cantidadOtrasMascotas: "",
  motivo: "",
};

export const formatearEnum = (valor) =>
  valor.replaceAll("_", " ").toLowerCase();

export function aPayload(formulario) {
  return {
    animalId: Number(formulario.animalId),
    nombre: formulario.nombre.trim(),
    rut: formulario.rut.trim(),
    email: formulario.email.trim(),
    telefono: formulario.telefono.trim(),
    direccion: formulario.direccion.trim(),
    comuna: formulario.comuna,
    tipoVivienda: formulario.tipoVivienda,
    tieneOtrasMascotas: formulario.tieneOtrasMascotas === "SI",
    cantidadOtrasMascotas:
      formulario.tieneOtrasMascotas === "SI" ? Number(formulario.cantidadOtrasMascotas) : null,
    motivo: formulario.motivo.trim(),
  };
}

// Texto de "¿Tiene otras mascotas?" en la ficha: "Sí (3)", "No" o "—" en solicitudes antiguas
export function textoOtrasMascotas(adopcion) {
  if (adopcion.tieneOtrasMascotas == null) return "—";
  return adopcion.tieneOtrasMascotas ? `Sí (${adopcion.cantidadOtrasMascotas})` : "No";
}

// Datos de la ficha que el encargado revisa antes de evaluar
export const CAMPOS_FICHA = [
  { campo: "nombre", label: "Adoptante" },
  { campo: "rut", label: "RUT" },
  { campo: "email", label: "Correo electrónico" },
  { campo: "telefono", label: "Teléfono" },
  { campo: "direccion", label: "Dirección" },
  { campo: "comuna", label: "Comuna" },
  { campo: "tipoVivienda", label: "Tipo de vivienda" },
  { campo: "tieneOtrasMascotas", label: "¿Tiene otras mascotas?" },
  { campo: "motivo", label: "Motivo de la adopción" },
];

export const claseCampo =
  "mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-800 shadow-sm placeholder:text-slate-400 transition focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-100";

export const claseTarjeta = "rounded-3xl bg-white/90 p-6 shadow-xl shadow-sky-900/5 ring-1 ring-slate-200 backdrop-blur sm:p-8";

// La fecha se guarda a medianoche UTC: "AAAA-MM-DD" → "DD-MM-AAAA" sin desfase de zona horaria
export const formatearFechaVisita = (fecha) => fecha.slice(0, 10).split("-").reverse().join("-");

// La visita se puede agendar desde el día siguiente a la adopción (igual que en el backend),
// pero se sugiere automáticamente 15 días después de la adopción
export const DIAS_MINIMOS_VISITA = 1;

export const DIAS_VISITA_SUGERIDA = 15;

// El seguimiento dura 1 año y 5 meses desde la adopción (igual que en el backend)
export const MESES_MAXIMOS_VISITA = 17;

// Horarios fijos de visita (igual que en el backend). Son pocos porque entre una visita y otra
// hay que viajar de una comuna a otra
export const HORAS_VISITA = ["10:00", "12:00", "15:00"];

// "17-12-2026" o "17-12-2026 a las 10:30" (las visitas antiguas no tienen hora)
export const textoVisita = (visita) =>
  visita.hora
    ? `${formatearFechaVisita(visita.fecha)} a las ${visita.hora}`
    : formatearFechaVisita(visita.fecha);

// Cómo se encontró al animal en la visita (enum EstadoAnimalVisita del backend)
export const ESTADOS_ANIMAL_VISITA = {
  BIEN: { texto: "Bien", clase: "bg-emerald-100 text-emerald-800" },
  REGULAR: { texto: "Regular", clase: "bg-amber-100 text-amber-800" },
  CON_PROBLEMAS: { texto: "Con problemas", clase: "bg-rose-100 text-rose-800" },
};

export const RESULTADO_VACIO = { estadoAnimal: "", observaciones: "" };
