const BASE_URL = "/api";

// Evento que App escucha para salir cuando la sesión vence o deja de ser válida
export const EVENTO_SESION_CERRADA = "sesion-cerrada";

// La sesión vive en una cookie httpOnly que pone el backend: el navegador la
// envía sola en cada petición y este código no la lee ni la guarda.
async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
  });

  // En el login un 401 es solo "contraseña incorrecta", no una sesión vencida
  if (res.status === 401 && path !== "/cuentas/login") {
    window.dispatchEvent(new Event(EVENTO_SESION_CERRADA));
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const detalles = data?.errors?.map((e) => `${e.campo}: ${e.mensaje}`).join(", ");
    throw new Error(detalles || data?.message || data?.error || `Error ${res.status}`);
  }

  return data;
}

export const animalesApi = {
  listar: () => request("/animales"),
  obtener: (id) => request(`/animales/${id}`),
  historial: (id) => request(`/animales/${id}/historial`),
  crear: (animal) => request("/animales", { method: "POST", body: JSON.stringify(animal) }),
  actualizar: (id, animal) =>
    request(`/animales/${id}`, { method: "PATCH", body: JSON.stringify(animal) }),
  eliminar: (id) => request(`/animales/${id}`, { method: "DELETE" }),
  encontrado: (id) => request(`/animales/${id}/encontrado`, { method: "PATCH" }),
};

// Solo el veterinario (o un administrador) puede crear y editar registros
export const registrosClinicosApi = {
  crear: (animalId, registro) =>
    request(`/animales/${animalId}/historial`, { method: "POST", body: JSON.stringify(registro) }),
  actualizar: (animalId, registroId, cambios) =>
    request(`/animales/${animalId}/historial/${registroId}`, {
      method: "PATCH",
      body: JSON.stringify(cambios),
    }),
};

export const especiesApi = {
  listar: () => request("/especies"),
};

export const cuentasApi = {
  login: (credenciales) =>
    request("/cuentas/login", { method: "POST", body: JSON.stringify(credenciales) }),
  logout: () => request("/cuentas/logout", { method: "POST" }),
  perfil: () => request("/cuentas/perfil"),
  listarVoluntarios: () => request("/cuentas/voluntarios"),
  crearVoluntario: (datos) =>
    request("/cuentas/voluntarios", { method: "POST", body: JSON.stringify(datos) }),
  eliminarVoluntario: (id) => request(`/cuentas/${id}`, { method: "DELETE" }),
  // Veterinarios que trabajan en el refugio, para elegir el responsable de un registro clínico
  listarVeterinarios: () => request("/cuentas/veterinarios"),
  listarTrabajadores: () => request("/cuentas/trabajadores"),
  crearTrabajador: (datos) =>
    request("/cuentas/trabajadores", { method: "POST", body: JSON.stringify(datos) }),
  actualizarTrabajador: (id, datos) =>
    request(`/cuentas/trabajadores/${id}`, { method: "PATCH", body: JSON.stringify(datos) }),
  obtenerCalendarioVoluntariado: () => request("/cuentas/voluntarios/calendario"),
  guardarDisponibilidadVoluntario: (id, bloques) =>
    request(`/cuentas/voluntarios/${id}/disponibilidad`, {
      method: "PUT",
      body: JSON.stringify({ bloques }),
    }),
};

export const adopcionesApi = {
  listar: () => request("/adopciones"),
  animalesEnProceso: () => request("/adopciones/animales-en-proceso"),
  obtener: (id) => request(`/adopciones/${id}`),
  crear: (adopcion) => request("/adopciones", { method: "POST", body: JSON.stringify(adopcion) }),
  // Pública: el adoptante ve el estado de sus solicitudes con su RUT y su correo
  consultarSolicitudes: (rut, email) =>
    request("/adopciones/consultar", { method: "POST", body: JSON.stringify({ rut, email }) }),
  actualizar: (id, cambios) =>
    request(`/adopciones/${id}`, { method: "PATCH", body: JSON.stringify(cambios) }),
  // Visitas post adopción (solo el encargado)
  // Visitas agendadas de hoy en adelante, de todas las adopciones
  proximasVisitas: () => request("/adopciones/visitas/proximas"),
  listarVisitas: (id) => request(`/adopciones/${id}/visitas`),
  agendarVisita: (id, fecha, hora) =>
    request(`/adopciones/${id}/visitas`, { method: "POST", body: JSON.stringify({ fecha, hora }) }),
  cancelarVisita: (id, visitaId) =>
    request(`/adopciones/${id}/visitas/${visitaId}/cancelar`, { method: "PATCH" }),
  // resultado: { estadoAnimal, observaciones }
  registrarResultadoVisita: (id, visitaId, resultado) =>
    request(`/adopciones/${id}/visitas/${visitaId}/resultado`, {
      method: "PATCH",
      body: JSON.stringify(resultado),
    }),
  // Después de registrar la visita: rechaza la adopción y el animal vuelve al refugio
  rechazarAdopcionTrasVisita: (id, visitaId) =>
    request(`/adopciones/${id}/visitas/${visitaId}/rechazar-adopcion`, { method: "PATCH" }),
};

export const cuidadosApi = {
  listarAnimales: () => request("/cuidados/animales"),
  consultarDisponibilidad: (animalId, fechaInicio, fechaFin) => {
    const params = new URLSearchParams({
      animalId: String(animalId),
      fechaInicio: new Date(fechaInicio).toISOString(),
      fechaFin: new Date(fechaFin).toISOString(),
    });
    return request(`/cuidados/disponibilidad?${params}`);
  },
  asignar: (cuidado) =>
    request("/cuidados", { method: "POST", body: JSON.stringify(cuidado) }),
};

export const esterilizacionApi = {
// comunidad
  listarJornadasDisponibles: () => request("/esterilizacion/jornadas/disponibles"),
  listarJornadasPublicas: () => request("/esterilizacion/jornadas/publicas"),
  crearInscripcion: (jornadaId, datos) =>
    request(`/esterilizacion/jornadas/${jornadaId}/inscripciones`, {method: "POST", body: JSON.stringify(datos),}),

// jornadas (admin) 
  listarJornadas: () => request("/esterilizacion/jornadas"),
  crearJornada: (jornada) => 
    request("/esterilizacion/jornadas", {method: "POST", body: JSON.stringify(jornada)}),
  actualizarJornada: (id, cambios)  =>
    request(`/esterilizacion/jornadas/${id}`, {method: "PATCH", body: JSON.stringify(cambios)}),
  abrirFormulario: (id) =>
    request(`/esterilizacion/jornadas/${id}/abrir`, {method: "PATCH"}),
  cerrarFormulario: (id) =>
    request(`/esterilizacion/jornadas/${id}/cerrar`, {method: "PATCH"}),
  eliminarJornada: (id) =>
    request(`/esterilizacion/jornadas/${id}`, {method: "DELETE"}),

// inscripciones (admin)
listarInscripciones: (jornadaId) =>
   request(`/esterilizacion/jornadas/${jornadaId}/inscripciones`),
actualizarInscripcion: (id , cambios) =>
  request(`/esterilizacion/inscripciones/${id}`, {method: "PATCH", body: JSON.stringify(cambios)}),
obtenerInscripcion: (inscripcionId) =>
  request(`/esterilizacion/inscripciones/${inscripcionId}`),
reenviarComprobante: (id) =>
  request(`/esterilizacion/inscripciones/${id}/reenviar-comprobante`, {method: "POST"}),
};



export const insumosApi = {
  listar: () => request("/insumos"),

  crear: (insumo) =>
    request("/insumos", {
      method: "POST",
      body: JSON.stringify(insumo),
    }),

  registrarMovimiento: (id, movimiento) =>
    request(`/insumos/${id}/movimientos`, {
      method: "POST",
      body: JSON.stringify(movimiento),
    }),

  listarMovimientos: (id) => 
    request(`/insumos/${id}/movimientos`),


  listarAlertas: () => 
    request("/insumos/alertas"),

};


export const eventosApi = {
  // Público: consultar eventos publicados
  listarPublicos: () =>
    request("/eventos/publicos"),

  // Administrador: consultar todos los eventos
  listar: () =>
    request("/eventos"),

  // Administrador: crear un evento
  crear: (datos) =>
    request("/eventos", {
      method: "POST",
      body: JSON.stringify(datos),
    }),

  // Administrador: modificar un evento
  actualizar: (id, datos) =>
    request(`/eventos/${id}`, {
      method: "PATCH",
      body: JSON.stringify(datos),
    }),

  // Administrador: eliminar un evento
  eliminar: (id) =>
    request(`/eventos/${id}`, {
      method: "DELETE",
    }),
};

