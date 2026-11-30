import { useEffect, useRef, useState } from "react";

import { adopcionesApi } from "../../services/api.js";
import { hoyComoTexto } from "../../schemas/registroClinico.schema.js";

import {
  claseCampo,
  DIAS_VISITA_SUGERIDA,
  ESTADOS_ANIMAL_VISITA,
  formatearFechaVisita,
  HORAS_VISITA,
  RESULTADO_VACIO,
  textoVisita,
} from "./utilidades.js";
import { Aviso } from "./ComponentesComunes.jsx";
import {
  aTextoFecha,
  diasDespuesDeAdopcion,
  diaSiguiente,
  fechaDeAdopcion,
  fechaMaximaVisita,
  fechaMinimaVisita,
  horaActual,
} from "./fechasVisita.js";

// Visitas post adopción: el encargado agenda una visita después de aprobar la adopción.
// Desde el día siguiente a la adopción (se sugiere 15 días después) y una a la vez
// onCambio avisa a la página que cambiaron las visitas (para actualizar "Próximas visitas")
// visitasAgendadas: próximas visitas de todas las adopciones, para no repetir un horario ocupado
export function VisitasAdopcion({ adopcion, visitasAgendadas = [], onAdopcionRechazada, onCambio }) {
  const [visitas, setVisitas] = useState([]);
  const [visitasCargadas, setVisitasCargadas] = useState(false);
  const [fecha, setFecha] = useState("");
  // La fecha sugerida se pone una sola vez, al abrir el seguimiento
  const fechaSugeridaPuesta = useRef(false);
  const [hora, setHora] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [guardando, setGuardando] = useState(false);
  // Visita a la que se le está registrando el resultado (solo una a la vez)
  const [registrandoId, setRegistrandoId] = useState(null);
  const [resultado, setResultado] = useState(RESULTADO_VACIO);

  useEffect(() => {
    let activo = true;

    adopcionesApi
      .listarVisitas(adopcion.id)
      .then((lista) => {
        if (!activo) return;
        setVisitas(lista);
        setVisitasCargadas(true);
      })
      .catch((err) => activo && setError(`No se pudieron cargar las visitas: ${err.message}`));

    // Evita actualizar el estado si se cerró la ficha antes de que responda
    return () => {
      activo = false;
    };
  }, [adopcion.id]);

  const hoy = hoyComoTexto();
  const ahora = horaActual();

  // Si ya pasó el último horario del día, hoy no se puede agendar
  const primerDiaDisponible = ahora >= HORAS_VISITA.at(-1) ? diaSiguiente(hoy) : hoy;

  // La nueva visita debe ser al menos el día después de la última (las canceladas no cuentan)
  const ultimaVisita = visitas
    .filter((visita) => visita.estado !== "CANCELADA")
    .map((visita) => visita.fecha.slice(0, 10))
    .sort()
    .at(-1);

  // Primer día que se puede elegir: el día siguiente a la adopción, desde hoy y después de la última visita
  const fechaMinima = [fechaMinimaVisita(adopcion), primerDiaDisponible, ultimaVisita ? diaSiguiente(ultimaVisita) : ""]
    .sort()
    .at(-1);

  // Fecha que se pone automáticamente: 15 días después de la adopción.
  // Si ese día ya no se puede (pasó o es antes de la última visita), se usa el primer día disponible
  const fechaSugerida = [diasDespuesDeAdopcion(adopcion, DIAS_VISITA_SUGERIDA), fechaMinima].sort().at(-1);

  // Último día que se puede elegir; si ya pasó, el seguimiento terminó
  const fechaMaxima = fechaMaximaVisita(adopcion);
  const seguimientoTerminado = fechaMinima > fechaMaxima;

  useEffect(() => {
    if (!visitasCargadas || fechaSugeridaPuesta.current || seguimientoTerminado) return;
    fechaSugeridaPuesta.current = true;
    setFecha(fechaSugerida);
  }, [visitasCargadas, fechaSugerida, seguimientoTerminado]);

  // Si la visita es hoy, solo se pueden elegir horas posteriores a la actual
  const horaYaPaso = (dia, opcion) => dia === hoy && opcion <= ahora;

  // Un horario que ya tiene otra visita ese día (de cualquier adopción) está ocupado
  const horaOcupada = (dia, opcion) =>
    visitasAgendadas.some((visita) => visita.fecha.slice(0, 10) === dia && visita.hora === opcion);

  const horaDisponible = (opcion) => !horaYaPaso(fecha, opcion) && !horaOcupada(fecha, opcion);

  const handleCambiarFecha = (nuevaFecha) => {
    setFecha(nuevaFecha);
    // La hora elegida puede dejar de estar disponible al cambiar de día
    if (hora && (horaYaPaso(nuevaFecha, hora) || horaOcupada(nuevaFecha, hora))) setHora("");
  };

  // Una visita agendada de hoy en adelante se puede cancelar
  const esProxima = (visita) => visita.estado === "AGENDADA" && visita.fecha.slice(0, 10) >= hoyComoTexto();

  // Si ya tiene una visita próxima no se puede agendar otra (las canceladas no cuentan)
  const visitaPendiente = visitas.find(esProxima);

  // Desde la hora de la visita se puede registrar su resultado (las antiguas sin hora, desde las 00:00)
  const puedeRegistrar = (visita) =>
    visita.estado === "AGENDADA" && new Date() >= new Date(`${visita.fecha.slice(0, 10)}T${visita.hora ?? "00:00"}`);

  // La fecha ya pasó y nadie registró el resultado
  const sinRegistrar = (visita) => visita.estado === "AGENDADA" && visita.fecha.slice(0, 10) < hoyComoTexto();

  const abrirRegistro = (visita) => {
    setError("");
    setMensaje("");
    setResultado(RESULTADO_VACIO);
    setRegistrandoId(visita.id);
  };

  const handleRegistrar = async (visita) => {
    setMensaje("");
    if (!resultado.estadoAnimal) {
      setError("Seleccione cómo se encontró al animal");
      return;
    }
    if (resultado.observaciones.trim().length < 3) {
      setError("Escriba las observaciones de la visita (al menos 3 caracteres)");
      return;
    }

    try {
      setGuardando(true);
      setError("");
      const realizada = await adopcionesApi.registrarResultadoVisita(adopcion.id, visita.id, {
        estadoAnimal: resultado.estadoAnimal,
        observaciones: resultado.observaciones.trim(),
      });
      setVisitas((lista) => lista.map((item) => (item.id === realizada.id ? realizada : item)));
      onCambio?.();
      setRegistrandoId(null);
      setMensaje(`Resultado de la visita del ${textoVisita(realizada)} registrado.`);
    } catch (err) {
      setError(`No se pudo registrar el resultado: ${err.message}`);
    } finally {
      setGuardando(false);
    }
  };

  // Después de la visita, si el hogar no reúne las condiciones, el encargado rechaza la adopción.
  // Las observaciones de la visita quedan como motivo y el animal vuelve al refugio
  const handleRechazarAdopcion = async (visita) => {
    if (
      !window.confirm(
        `¿Rechazar la adopción de ${adopcion.animal?.nombre || "este animal"} (${adopcion.nombre})? El animal volverá al refugio y se avisará al adoptante. Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    try {
      setGuardando(true);
      setError("");
      setMensaje("");
      const { correoEnviado } = await adopcionesApi.rechazarAdopcionTrasVisita(adopcion.id, visita.id);
      // La adopción ya no está aprobada: la página cierra el seguimiento y recarga
      onAdopcionRechazada?.(correoEnviado);
    } catch (err) {
      setError(`No se pudo rechazar la adopción: ${err.message}`);
      setGuardando(false);
    }
  };

  // Texto según si el correo al adoptante salió o no
  const textoCorreo = (visita) =>
    visita.correoEnviado
      ? "Se notificó al adoptante por correo."
      : `No se pudo enviar el correo al adoptante (${adopcion.email}); avísale por otro medio.`;

  const handleCancelar = async (visita) => {
    if (!window.confirm(`¿Cancelar la visita del ${textoVisita(visita)}? Se avisará al adoptante.`)) {
      return;
    }

    try {
      setError("");
      setMensaje("");
      const cancelada = await adopcionesApi.cancelarVisita(adopcion.id, visita.id);
      setVisitas((lista) => lista.map((item) => (item.id === cancelada.id ? cancelada : item)));
      onCambio?.();
      const texto = `Visita del ${textoVisita(cancelada)} cancelada. ${textoCorreo(cancelada)}`;
      cancelada.correoEnviado ? setMensaje(texto) : setError(texto);
    } catch (err) {
      setError(`No se pudo cancelar la visita: ${err.message}`);
    }
  };

  const handleAgendar = async () => {
    setMensaje("");
    if (!fecha) {
      setError("Seleccione la fecha de la visita");
      return;
    }
    if (fecha < fechaMinima) {
      setError(`La visita se puede agendar desde el ${formatearFechaVisita(fechaMinima)}`);
      return;
    }
    if (fecha > fechaMaxima) {
      setError(
        `La visita debe ser dentro de 1 año y 5 meses desde la adopción (hasta el ${formatearFechaVisita(fechaMaxima)})`
      );
      return;
    }
    if (!hora) {
      setError("Seleccione la hora de la visita");
      return;
    }
    // Revisa con la hora del momento, por si la ventana estuvo abierta un rato
    if (horaOcupada(fecha, hora)) {
      setError(`El horario del ${formatearFechaVisita(fecha)} a las ${hora} ya está ocupado por otra visita, elija otra hora`);
      return;
    }
    if (fecha === hoyComoTexto() && hora <= horaActual()) {
      setError("Esa hora ya pasó, elija una hora posterior a la actual");
      return;
    }

    try {
      setGuardando(true);
      setError("");
      const nueva = await adopcionesApi.agendarVisita(adopcion.id, fecha, hora);
      setVisitas((lista) => [...lista, nueva].sort((a, b) => a.fecha.localeCompare(b.fecha)));
      onCambio?.();
      setFecha("");
      setHora("");
      const texto = `Visita agendada para el ${textoVisita(nueva)}. ${textoCorreo(nueva)}`;
      nueva.correoEnviado ? setMensaje(texto) : setError(texto);
    } catch (err) {
      setError(`No se pudo agendar la visita: ${err.message}`);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="mt-6">
      <h4 className="text-lg font-bold text-slate-900">Visitas agendadas</h4>

      {error && (
        <div className="mt-3">
          <Aviso tipo="error">{error}</Aviso>
        </div>
      )}
      {mensaje && (
        <div className="mt-3">
          <Aviso tipo="exito">{mensaje}</Aviso>
        </div>
      )}

      {visitas.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Aún no hay visitas agendadas.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {visitas.map((visita) => (
            <li key={visita.id} className="rounded-xl bg-slate-50 px-4 py-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={visita.estado === "CANCELADA" ? "text-slate-400 line-through" : "text-slate-800"}>
                  🏠 Visita el {textoVisita(visita)}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {visita.estado === "CANCELADA" && (
                    <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                      Cancelada
                    </span>
                  )}
                  {visita.estado === "REALIZADA" && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Realizada
                    </span>
                  )}
                  {sinRegistrar(visita) && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      Sin registrar
                    </span>
                  )}
                  {puedeRegistrar(visita) && registrandoId !== visita.id && (
                    <button
                      type="button"
                      onClick={() => abrirRegistro(visita)}
                      className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      Registrar resultado
                    </button>
                  )}
                  {esProxima(visita) && (
                    <button
                      type="button"
                      onClick={() => handleCancelar(visita)}
                      className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-50"
                    >
                      Cancelar visita
                    </button>
                  )}
                </div>
              </div>

              {/* Resultado ya registrado */}
              {visita.estado === "REALIZADA" && (
                <div className="mt-2 border-t border-slate-200 pt-2">
                  <p className="text-xs text-slate-500">
                    Estado del animal:{" "}
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${ESTADOS_ANIMAL_VISITA[visita.estadoAnimal]?.clase ?? ""}`}
                    >
                      {ESTADOS_ANIMAL_VISITA[visita.estadoAnimal]?.texto ?? "—"}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-line break-words text-slate-700">{visita.observaciones}</p>

                  {/* Si el hogar no reúne las condiciones, el encargado puede rechazar la adopción */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">
                      ¿El hogar no reúne las condiciones? El animal vuelve al refugio.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleRechazarAdopcion(visita)}
                      disabled={guardando}
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Rechazar adopción
                    </button>
                  </div>
                </div>
              )}

              {/* Formulario para registrar el resultado */}
              {registrandoId === visita.id && (
                <div className="mt-3 space-y-3 border-t border-slate-200 pt-3">
                  <div>
                    <label htmlFor={`estadoAnimal-${visita.id}`} className="text-sm font-medium text-slate-700">
                      ¿Cómo se encontró al animal?
                    </label>
                    <select
                      id={`estadoAnimal-${visita.id}`}
                      value={resultado.estadoAnimal}
                      onChange={(e) => setResultado((r) => ({ ...r, estadoAnimal: e.target.value }))}
                      className={claseCampo}
                    >
                      <option value="">Seleccione</option>
                      {Object.entries(ESTADOS_ANIMAL_VISITA).map(([valor, { texto }]) => (
                        <option key={valor} value={valor}>
                          {texto}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`observaciones-${visita.id}`} className="text-sm font-medium text-slate-700">
                      Observaciones de la visita
                    </label>
                    <textarea
                      id={`observaciones-${visita.id}`}
                      rows={3}
                      placeholder="Cómo se adaptó, alimentación, salud, condiciones del hogar..."
                      maxLength={300}
                      value={resultado.observaciones}
                      onChange={(e) => setResultado((r) => ({ ...r, observaciones: e.target.value }))}
                      className={claseCampo}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRegistrandoId(null)}
                      className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 transition hover:bg-slate-50"
                    >
                      Volver
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRegistrar(visita)}
                      disabled={guardando}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {guardando ? "Guardando..." : "Guardar resultado"}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-slate-500">
        {/* Las reglas de fechas ya las aplica el calendario (mín. y máx.), aquí solo lo útil */}
        Adoptado el {aTextoFecha(fechaDeAdopcion(adopcion)).split("-").reverse().join("-")}.
        {!seguimientoTerminado &&
          ` Te sugerimos visitarlo el ${formatearFechaVisita(fechaSugerida)}, a ${DIAS_VISITA_SUGERIDA} días de su adopción.`}
      </p>

      {seguimientoTerminado ? (
        <p className="mt-3 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-700 ring-1 ring-slate-200">
          El período de seguimiento terminó el {formatearFechaVisita(fechaMaxima)}: ya no se pueden agendar más visitas.
        </p>
      ) : visitaPendiente ? (
        <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 ring-1 ring-amber-200">
          Este adoptante ya tiene una visita agendada para el {textoVisita(visitaPendiente)}. Podrás
          agendar otra cuando pase esa fecha.
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="fechaVisita" className="text-sm font-medium text-slate-700">
              Fecha de la visita
            </label>
            <input
              id="fechaVisita"
              type="date"
              min={fechaMinima}
              max={fechaMaxima}
              value={fecha}
              onChange={(e) => handleCambiarFecha(e.target.value)}
              className={claseCampo}
            />
          </div>
          <div>
            <label htmlFor="horaVisita" className="text-sm font-medium text-slate-700">
              Hora
            </label>
            <select id="horaVisita" value={hora} onChange={(e) => setHora(e.target.value)} className={claseCampo}>
              <option value="">Seleccione</option>
              {/* Las horas que ya pasaron (si es hoy) o que ya tienen otra visita aparecen deshabilitadas */}
              {HORAS_VISITA.map((opcion) => (
                <option key={opcion} value={opcion} disabled={!horaDisponible(opcion)}>
                  {opcion}
                  {horaOcupada(fecha, opcion) ? " (ocupada)" : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleAgendar}
            disabled={guardando}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {guardando ? "Agendando..." : "Agendar visita"}
          </button>
        </div>
      )}
    </section>
  );
}
