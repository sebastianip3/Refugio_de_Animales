import { useEffect, useState } from "react";

import { animalesApi } from "../../services/api.js";
import { nombreVeterinario } from "../../schemas/registroClinico.schema.js";
import { ESTILO_ESTADO_ANIMAL } from "../../utils.js";

import { formatearEnum } from "./utilidades.js";
import { Aviso, FotoAnimal } from "./ComponentesComunes.jsx";

// Registro clínico del animal de una solicitud, para que el encargado evalúe la adopción.
// Es solo lectura: los registros los crea y edita el veterinario
export function HistorialClinicoAnimal({ animal, onCerrar }) {
  const [registros, setRegistros] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    animalesApi
      .historial(animal.id)
      .then((datos) => activo && setRegistros(datos.registrosClinicos ?? []))
      .catch((err) => activo && setError(`No se pudo cargar el registro clínico: ${err.message}`));
    // Si se cierra antes de que llegue la respuesta, no se actualiza el estado
    return () => {
      activo = false;
    };
  }, [animal.id]);

  return (
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onCerrar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-historial"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <FotoAnimal animal={animal} />
            <div>
              <p className="text-sm font-medium text-slate-500">Registro clínico</p>
              <h3 id="titulo-historial" className="text-xl font-bold text-slate-900">
                {animal.nombre || "Sin nombre"}{" "}
                <span className="text-base font-medium capitalize text-slate-500">({animal.especie?.nombre ?? "?"})</span>
              </h3>
              <span
                className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                  ESTILO_ESTADO_ANIMAL[animal.estado] ?? ESTILO_ESTADO_ANIMAL.OTRO
                }`}
              >
                {formatearEnum(animal.estado ?? "OTRO")}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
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

        {!error && registros === null && (
          <div className="flex items-center justify-center gap-3 py-10 text-slate-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-sky-600" />
            Cargando...
          </div>
        )}

        {registros?.length === 0 && (
          <p className="mt-6 rounded-2xl bg-slate-50 p-5 text-center text-slate-600">
            Este animal no tiene antecedentes veterinarios registrados.
          </p>
        )}

        {registros?.length > 0 && (
          <ol className="mt-6 space-y-3">
            {registros.map((registro) => (
              <li key={registro.id} className="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <time className="text-sm font-semibold text-slate-900">
                    {/* La fecha se guarda a medianoche UTC; sin timeZone se vería el día anterior */}
                    {new Date(registro.fecha).toLocaleDateString("es-CL", { timeZone: "UTC" })}
                  </time>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold capitalize text-slate-700 ring-1 ring-inset ring-slate-200">
                    {formatearEnum(registro.tipo)}
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-line break-words text-slate-800">{registro.descripcion}</p>

                {[
                  ["Diagnóstico", registro.diagnostico],
                  ["Tratamiento", registro.tratamiento],
                  ["Observaciones", registro.observaciones],
                ]
                  .filter(([, valor]) => valor)
                  .map(([etiqueta, valor]) => (
                    <p key={etiqueta} className="mt-1 whitespace-pre-line break-words text-sm text-slate-700">
                      <span className="font-semibold">{etiqueta}:</span> {valor}
                    </p>
                  ))}

                <p className="mt-2 text-xs text-slate-500">👩‍⚕️ {nombreVeterinario(registro.veterinario)}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
