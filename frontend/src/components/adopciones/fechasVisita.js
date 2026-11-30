import { DIAS_MINIMOS_VISITA, MESES_MAXIMOS_VISITA } from "./utilidades.js";

// Hora actual como "HH:MM", para comparar con los horarios de visita
export const horaActual = () => {
  const ahora = new Date();
  return `${String(ahora.getHours()).padStart(2, "0")}:${String(ahora.getMinutes()).padStart(2, "0")}`;
};

// "AAAA-MM-DD" del día siguiente
export const diaSiguiente = (texto) => {
  const [anio, mes, dia] = texto.split("-").map(Number);
  return aTextoFecha(new Date(anio, mes - 1, dia + 1));
};

// Date → "AAAA-MM-DD" en hora local, el formato del input type="date"
export const aTextoFecha = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${String(fecha.getDate()).padStart(2, "0")}`;

// Al aprobar, el animal registra su egreso: esa es la fecha de la adopción
export const fechaDeAdopcion = (adopcion) => new Date(adopcion.animal?.fechaEgreso ?? adopcion.updatedAt);

// "AAAA-MM-DD" de N días después de la adopción
export const diasDespuesDeAdopcion = (adopcion, dias) => {
  const base = fechaDeAdopcion(adopcion);
  return aTextoFecha(new Date(base.getFullYear(), base.getMonth(), base.getDate() + dias));
};

// Primer día en que se puede agendar la visita: el día siguiente a la adopción
export const fechaMinimaVisita = (adopcion) => diasDespuesDeAdopcion(adopcion, DIAS_MINIMOS_VISITA);

// Último día en que se puede agendar la visita: 1 año y 5 meses después de la adopción.
// Si ese mes tiene menos días, se usa el último día del mes (igual que en el backend)
export const fechaMaximaVisita = (adopcion) => {
  const base = fechaDeAdopcion(adopcion);
  const mes = base.getMonth() + MESES_MAXIMOS_VISITA;
  const ultimoDiaDelMes = new Date(base.getFullYear(), mes + 1, 0).getDate();
  return aTextoFecha(new Date(base.getFullYear(), mes, Math.min(base.getDate(), ultimoDiaDelMes)));
};
