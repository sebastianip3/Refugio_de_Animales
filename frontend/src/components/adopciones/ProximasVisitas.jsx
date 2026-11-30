import { COMUNAS } from "../../schemas/adopcion.schema.js";
import { hoyComoTexto } from "../../schemas/registroClinico.schema.js";

import { claseTarjeta, formatearFechaVisita } from "./utilidades.js";

// Próximas visitas de todas las adopciones aprobadas, de la más cercana a la más lejana
export function ProximasVisitas({ visitas, onAbrirSeguimiento }) {
  const hoy = hoyComoTexto();

  return (
    <div className={claseTarjeta}>
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-5">
        <h3 className="text-2xl font-bold text-slate-900">Próximas visitas</h3>
        <p className="text-sm text-slate-500">Visitas de seguimiento agendadas, de la más cercana a la más lejana.</p>
      </div>

      {visitas.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-4xl">📅</p>
          <p className="mt-2 font-medium text-slate-600">No hay visitas agendadas.</p>
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3 font-semibold">Fecha</th>
                <th className="px-3 py-3 font-semibold">Hora</th>
                <th className="px-3 py-3 font-semibold">Animal</th>
                <th className="px-3 py-3 font-semibold">Adoptante</th>
                <th className="px-3 py-3 font-semibold">Dirección</th>
                <th className="px-3 py-3 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visitas.map((visita) => {
                const esHoy = visita.fecha.slice(0, 10) === hoy;
                return (
                  <tr key={visita.id} className={`transition hover:bg-emerald-50/60 ${esHoy ? "bg-amber-50/60" : ""}`}>
                    <td className="whitespace-nowrap px-3 py-3 font-medium text-slate-800">
                      {formatearFechaVisita(visita.fecha)}
                      {esHoy && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                          Hoy
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-600">{visita.hora ?? "—"}</td>
                    <td className="px-3 py-3 text-slate-800">
                      {visita.adopcion.animal?.nombre || "Sin nombre"}
                      <p className="text-xs text-slate-500">{visita.adopcion.animal?.especie?.nombre}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-800">{visita.adopcion.nombre}</p>
                      <p className="text-xs text-slate-500">{visita.adopcion.telefono}</p>
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {visita.adopcion.direccion}, {COMUNAS[visita.adopcion.comuna] ?? visita.adopcion.comuna}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onAbrirSeguimiento(visita.adopcion.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
                      >
                        Seguimiento
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
