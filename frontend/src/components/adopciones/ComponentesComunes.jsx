import { useState } from "react";

import { ESTILO_ESTADO, formatearEnum } from "./utilidades.js";

export function Campo({ id, label, error, opcional, className = "", children }) {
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
export function FotoAnimal({ animal }) {
  // Se guarda la URL que falló, para volver a intentar si cambia el animal
  const [urlFallida, setUrlFallida] = useState(null);

  if (animal.fotografiaUrl && animal.fotografiaUrl !== urlFallida) {
    return (
      <img
        src={animal.fotografiaUrl}
        alt={animal.nombre || "Mascota"}
        onError={() => setUrlFallida(animal.fotografiaUrl)}
        className="h-10 w-10 rounded-full object-cover"
      />
    );
  }
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl">
      {animal.especie?.nombre === "Gato" ? "🐱" : "🐶"}
    </span>
  );
}

export function InsigniaEstado({ estado }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${ESTILO_ESTADO[estado]}`}
    >
      {formatearEnum(estado)}
    </span>
  );
}

export function Aviso({ tipo, children }) {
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
