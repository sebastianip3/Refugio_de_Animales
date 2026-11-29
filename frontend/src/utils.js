// Roles que pueden ver y evaluar solicitudes de adopción (igual que en el backend)
const ROLES_EVALUAN_ADOPCIONES = ["ENCARGADO_ADOPCIONES", "ADMINISTRADOR"];

export const puedeEvaluarAdopciones = (cuenta) =>
  Boolean(cuenta && ROLES_EVALUAN_ADOPCIONES.includes(cuenta.tipo));

// Roles que pueden registrar y actualizar el historial clínico (igual que en el backend)
const ROLES_EDITAN_HISTORIAL = ["VETERINARIO", "ADMINISTRADOR"];

export const puedeEditarHistorial = (cuenta) =>
  Boolean(cuenta && ROLES_EDITAN_HISTORIAL.includes(cuenta.tipo));

// Roles que pueden registrar, editar y marcar como encontrado a un animal
const ROLES_GESTIONAN_ANIMALES = ["ADMINISTRADOR", "TRABAJADOR", "VOLUNTARIO"];

export const puedeGestionarAnimales = (cuenta) =>
  Boolean(cuenta && ROLES_GESTIONAN_ANIMALES.includes(cuenta.tipo));

export const puedeEliminarAnimales = (cuenta) => cuenta?.tipo === "ADMINISTRADOR";

// Roles que gestionan las jornadas de esterilización y sus inscripciones
const ROLES_GESTIONAN_JORNADAS = ["ADMINISTRADOR", "TRABAJADOR", "VOLUNTARIO"];

export const puedeGestionarJornadas = (cuenta) =>
  Boolean(cuenta && ROLES_GESTIONAN_JORNADAS.includes(cuenta.tipo));

// Color de la etiqueta del estado de cada animal (enum EstadoAnimal del backend).
// Se usa en el historial clínico y en las solicitudes de adopción
export const ESTILO_ESTADO_ANIMAL = {
  EN_EVALUACION: "bg-sky-50 text-sky-700 ring-sky-200",
  CUARENTENA: "bg-amber-50 text-amber-700 ring-amber-200",
  EN_TRATAMIENTO: "bg-rose-50 text-rose-700 ring-rose-200",
  EN_ADOPCION: "bg-violet-50 text-violet-700 ring-violet-200",
  ADOPTADO: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ADOPTABLE: "bg-sky-50 text-sky-700 ring-sky-200",
  NO_ADOPTABLE: "bg-rose-50 text-rose-700 ring-rose-200",
  FALLECIDO: "bg-slate-800 text-white ring-slate-800",
  EXTRAVIADO: "bg-purple-50 text-purple-700 ring-purple-200",
};
