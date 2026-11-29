import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import prisma from '../config/prisma.js';
import { AppError } from '../utils/app-error.js';
import { enviarComprobanteInscripcion, enviarCambiosJornada, enviarCancelacionInscripcion } from './correo.service.js';
import { formatearFecha } from '../utils/comprobantePdf.js';

const MAX_INSCRIPCIONES_POR_RUT = 2;
const CORREO_REFUGIO = 'refugio.animales67@gmail.com';

// rango de peso en kg [desde, hasta] por especie y tamaño
const RANGOS_PESO = {
  Gato: { PEQUENO: [0.9, 3.5], MEDIANO: [3.5, 6], GRANDE: [6, 25] },
  Perro: { PEQUENO: [0.9, 10], MEDIANO: [10, 25], GRANDE: [25, 150] },
};

// el peso debe estar dentro de lo permitido para la especie y calzar con el tamaño elegido
function validarPeso(nombreEspecie, tamano, peso) {
  const rangos = RANGOS_PESO[nombreEspecie];
  if (!rangos) return;

  if (peso < rangos.PEQUENO[0] || peso > rangos.GRANDE[1]) {
    throw new AppError(400, `El peso del animal no es recomendable para su esterilización. Si crees que es un error, comunícate con el refugio: ${CORREO_REFUGIO}`);
  }

  const [desde, hasta] = rangos[tamano];
  const sobreElMinimo = tamano === 'PEQUENO' ? peso >= desde : peso > desde;
  if (!sobreElMinimo || peso > hasta) {
    throw new AppError(400, 'El peso no corresponde al tamaño elegido');
  }
}

// Cuenta cuantas personas ocupan cupo en una jornada, las inscripciones canceladas no ocupan cupo
async function contarCuposOcupados(db, jornadaId) {
  const ocupados = await db.inscripcionEsterilizacion.count({
    where: {
      jornadaId: jornadaId,
      estado: { not: 'CANCELADA' },
    },
  });
  return ocupados;
}

// agrega a la jornada cuántos cupos le quedan
async function agregarCuposDisponibles(jornada) {
  const ocupados = await contarCuposOcupados(prisma, jornada.id);
  jornada.cuposDisponibles = jornada.cuposTotales - ocupados;
  return jornada;
}

// cierra el formulario de las jornadas cuya fecha ya pasó
async function cerrarJornadasVencidas() {
  await prisma.jornadaEsterilizacion.updateMany({
    where: { activa: true, fecha: { lte: new Date() } },
    data: { activa: false },
  });
}

// genera el folio del comprobante
function generarCodigoComprobante() {
  const codigo = randomUUID().slice(0, 8).toUpperCase();
  return `EST-${codigo}`;
}

// lista las jornadas
export async function listarJornadas(filtros = {}) {
  await cerrarJornadasVencidas();
  const jornadas = await prisma.jornadaEsterilizacion.findMany({
    where: filtros,
    orderBy: { fecha: 'asc' },
  });

  for (const jornada of jornadas) {
    await agregarCuposDisponibles(jornada);
  }
  return jornadas;
}

// API de inscripción existente: jornadas con formulario abierto.
export async function listarJornadasDisponibles() {
  const ahora = new Date();
  return listarJornadas({ publicado: true, activa: true, fecha: { gt: ahora } });
}

// Lista pública de Eventos: una jornada publicada continúa visible
// aunque se cierre la inscripción. Publicación y formulario son independientes.
export async function listarJornadasPublicas() {
  return listarJornadas({ publicado: true, fecha: { gt: new Date() } });
}

export async function obtenerJornada(id) {
  await cerrarJornadasVencidas();
  const jornada = await prisma.jornadaEsterilizacion.findUnique({ where: { id: id } });

  if (!jornada) {
    throw new AppError(404, 'Jornada no encontrada');
  }
  return agregarCuposDisponibles(jornada);
}

// la jornada se crea con el formulario cerrado.
export async function crearJornada(data) {
  if (data.fecha <= new Date()) {
    throw new AppError(400, 'La fecha de la jornada debe ser futura');
  }

  data.activa = false;
  data.publicado = false;
  return prisma.jornadaEsterilizacion.create({ data: data });
}

//compara jornada de antes y después y devuelve los cambios que importan al inscrito
function detectarCambios(anterior, nueva) {
  const cambios = [];

  if(anterior.fecha.getTime() !== nueva.fecha.getTime()) {
    cambios.push(`Fecha y hora: ${formatearFecha(anterior.fecha)} → ${formatearFecha(nueva.fecha)} `);
  }
  if(anterior.comuna !== nueva.comuna) cambios.push(`Comuna: ${anterior.comuna} → ${nueva.comuna}`);
  if(anterior.lugar !== nueva.lugar) cambios.push(`Lugar: ${anterior.lugar} → ${nueva.lugar}`);
  if(anterior.sector !== nueva.sector) cambios.push(`Sector: ${anterior.sector} → ${nueva.sector}`);

  return cambios;
}

async function avisarCambios(jornada, cambios) {
  const inscritos = await prisma.inscripcionEsterilizacion.findMany({
    where: {jornadaId: jornada.id, estado: 'CONFIRMADA'},
    include: {especie:true},
  });

  let avisados = 0;
  for (const inscrito of inscritos) {
    try{
      await enviarCambiosJornada(inscrito, jornada, cambios);
      avisados++;
    }catch (error){
      console.error(`No se pudo avisar al folio ${inscrito.codigoComprobante}:`, error.message);
    }
  }
  return avisados;
}

// no se puede dejar menos cupos que personas inscritas
export async function actualizarJornada(id, data) {
  const anterior = await obtenerJornada(id);

  // Mantener la restricción añadida en main: no editar jornadas ya realizadas.
  if (anterior.fecha <= new Date()) {
    throw new AppError(409, 'No se puede editar una jornada que ya se realizó');
  }

  // Publicar solamente jornadas futuras con una descripción.
  if (data.publicado === true) {
    if (!(data.descripcion ?? anterior.descripcion)?.trim()) {
      throw new AppError(400, 'Completa la descripción antes de publicar la jornada');
    }
    if ((data.fecha ?? anterior.fecha) <= new Date()) {
      throw new AppError(400, 'Solo se pueden publicar jornadas futuras');
    }
  }
  }

  if (data.fecha && data.fecha <= new Date()) {
    throw new AppError(400, 'La fecha de la jornada debe ser futura');
  }

  if (data.cuposTotales !== undefined) {
    const ocupados = await contarCuposOcupados(prisma, id);
    if (data.cuposTotales < ocupados) {
      throw new AppError(409, `No se puede: ya hay ${ocupados} personas inscritas`);
    }
  }

  const jornada = await prisma.jornadaEsterilizacion.update({where: {id:id}, data: data});
  const cambios = detectarCambios(anterior, jornada);

  if(cambios.length > 0) {
    jornada.avisados = await avisarCambios(jornada, cambios);
  }
  return jornada;
}

// el personal abre el formulario para que la comunidad se inscriba
export async function abrirFormulario(id) {
  const jornada = await obtenerJornada(id);

  if (jornada.fecha <= new Date()) {
    throw new AppError(409, 'No se puede abrir el formulario de una jornada que ya pasó');
  }

  await prisma.jornadaEsterilizacion.update({ where: { id: id }, data: { activa: true } });
  return obtenerJornada(id);
}

// el personal cierra el formulario
export async function cerrarFormulario(id) {
  await obtenerJornada(id);

  await prisma.jornadaEsterilizacion.update({ where: { id: id }, data: { activa: false } });
  return obtenerJornada(id);
}

// no se puede eliminar una jornada que ya tiene inscritos
export async function eliminarJornada(id) {
  await obtenerJornada(id);

  const totalInscripciones = await prisma.inscripcionEsterilizacion.count({
    where: { jornadaId: id },
  });

  if (totalInscripciones > 0) {
    throw new AppError(409, 'La jornada tiene inscripciones, ciérrala en lugar de eliminarla');
  }

  return prisma.jornadaEsterilizacion.delete({ where: { id: id } });
}

// lista los inscritos de una jornada
export async function listarInscripciones(jornadaId, filtros = {}) {
  await obtenerJornada(jornadaId);

  filtros.jornadaId = jornadaId;
  return prisma.inscripcionEsterilizacion.findMany({
    where: filtros,
    include: { especie: true },
    orderBy: { createdAt: 'asc' },
  });
}

export async function obtenerInscripcion(id) {
  const inscripcion = await prisma.inscripcionEsterilizacion.findUnique({
    where: { id: id },
    include: { especie: true, jornada: true },
  });

  if (!inscripcion) {
    throw new AppError(404, 'Inscripción no encontrada');
  }
  return inscripcion;
}

/* envia el correo con el PDF y guarda si se envio o no.
 Si el correo falla la inscripción no se borra, se puede reenviar */
async function enviarComprobante(inscripcion) {
  let datosCorreo;

  try {
    await enviarComprobanteInscripcion(inscripcion);
    datosCorreo = {
      estadoCorreo: 'ENVIADO',
      fechaEnvioCorreo: new Date(),
      errorCorreo: null,
    };
  } catch (error) {
    console.error('No se pudo enviar el correo:', error.message);
    datosCorreo = {
      estadoCorreo: 'FALLIDO',
      errorCorreo: error.message,
    };
  }

  datosCorreo.intentosCorreo = inscripcion.intentosCorreo + 1;

  return prisma.inscripcionEsterilizacion.update({
    where: { id: inscripcion.id },
    data: datosCorreo,
    include: { especie: true, jornada: true },
  });
}

// revisa que se pueda inscribir y guarda la inscripción
export async function crearInscripcion(jornadaId, data) {
 // van dentro de una transacción: si dos personas toman el ultimo cupo al mismo tiempo, la base de datos deja pasar solo a una
  const inscripcion = await prisma.$transaction(
    async (tx) => {
      const jornada = await tx.jornadaEsterilizacion.findUnique({ where: { id: jornadaId } });

      if (!jornada) {
        throw new AppError(404, 'Jornada no encontrada');
      }
      if (!jornada.publicado) {
        throw new AppError(409, 'Esta jornada no está publicada');
      }
      if (!jornada.activa) {
        throw new AppError(409, 'El formulario de esta jornada no está abierto');
      }
      if (jornada.fecha <= new Date()) {
        throw new AppError(409, 'La jornada ya se realizó');
      }

      const especie = await tx.especie.findUnique({ where: { id: data.especieId } });
      if (!especie) {
        throw new AppError(404, 'Especie no encontrada');
      }

      validarPeso(especie.nombre, data.tamano, data.pesoEstimado);

      const ocupados = await contarCuposOcupados(tx, jornadaId);
      if (ocupados >= jornada.cuposTotales) {
        throw new AppError(409, 'La jornada no tiene cupos disponibles');
      }
       // puede inscribir un maximo de 2 veces con el mismo rut
      const inscripcionesDelRut = await tx.inscripcionEsterilizacion.count({
        where: {
          jornadaId: jornadaId,
          tutorRut: data.tutorRut,
          estado: { not: 'CANCELADA' },
        },
      });
      if (inscripcionesDelRut >= MAX_INSCRIPCIONES_POR_RUT) {
        throw new AppError(409, `Un mismo RUT puede inscribir máximo ${MAX_INSCRIPCIONES_POR_RUT} animales por jornada`);
      }

      data.jornadaId = jornadaId;
      data.codigoComprobante = generarCodigoComprobante();

      return tx.inscripcionEsterilizacion.create({
        data: data,
        include: { especie: true, jornada: true },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );

  // el correo va despues de guardar
  return enviarComprobante(inscripcion);
}

// el personal marca asistencia 
export async function actualizarInscripcion(id, data) {
  const actual = await obtenerInscripcion(id);

  const estaCerrada = actual.estado !== 'CONFIRMADA';
  const cambiaEstado = data.estado && data.estado !== actual.estado;

  if (estaCerrada && cambiaEstado) {
    throw new AppError(409, `La inscripción ya está ${actual.estado} y no puede cambiar de estado`);
  }

  // la asistencia solo se puede registrar cuando la jornada ya comenzó
  const registraAsistencia = data.estado === 'ASISTIO' || data.estado === 'NO_ASISTIO';
  if (registraAsistencia && actual.jornada.fecha > new Date()) {
    throw new AppError(409, 'La asistencia se registra desde el día y hora de la jornada');
  }

  const inscripcion = await prisma.inscripcionEsterilizacion.update({
    where: { id: id },
    data: data,
    include: { especie: true, jornada: true },
  });

  if(data.estado === 'CANCELADA' && actual.estado !== 'CANCELADA') {
    try{
      await enviarCancelacionInscripcion(inscripcion);
    }catch (error) {
      console.error('No se pudo avisar la cancelación:', error.message);
    }
  }
  return inscripcion;
}

// lel personal reenvia el correo si falló o el tutor no lo recibió
export async function reenviarComprobante(id) {
  const inscripcion = await obtenerInscripcion(id);

  if (inscripcion.estado === 'CANCELADA') {
    throw new AppError(409, 'No se puede reenviar el comprobante de una inscripción cancelada');
  }
  return enviarComprobante(inscripcion);
}
