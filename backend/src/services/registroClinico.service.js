import prisma from '../config/prisma.js';
import { AppError } from '../utils/app-error.js';

// Datos del veterinario que se muestran en cada registro 
const CAMPOS_VETERINARIO = { id: true, nombre: true, apellido: true };

// El veterinario responsable debe ser una cuenta de tipo VETERINARIO
async function validarVeterinario(veterinarioId) {
  const cuenta = await prisma.cuenta.findUnique({ where: { id: veterinarioId }, select: { tipo: true } });
  if (!cuenta || cuenta.tipo !== 'VETERINARIO') {
    throw new AppError(400, 'El veterinario seleccionado no trabaja en el refugio');
  }
}

// Animales que ya no están en el refugio: su historial queda solo para consulta del personal
// (igual que en el módulo de animales, donde estos estados tampoco se pueden editar)
const ESTADOS_FUERA_DEL_REFUGIO = ['ADOPTADO', 'FALLECIDO', 'EXTRAVIADO'];

// No se agregan ni editan registros de un animal que ya no está en el refugio
function validarAnimalEnRefugio(animal) {
  if (ESTADOS_FUERA_DEL_REFUGIO.includes(animal.estado)) {
    throw new AppError(
      409,
      'El animal ya no está en el refugio (adoptado, fallecido o extraviado): su historial clínico no se puede modificar'
    );
  }
}

// "AAAA-MM-DD..." → "DD-MM-AAAA"
const formatearDia = (fecha) => fecha.toISOString().slice(0, 10).split('-').reverse().join('-');

// La fecha del registro no puede ser anterior al día en que el animal ingresó al refugio.
// La fecha del registro llega a medianoche UTC; el ingreso se compara por su día (hora local)
function validarFechaDesdeIngreso(fecha, fechaIngreso) {
  const diaIngreso = new Date(Date.UTC(fechaIngreso.getFullYear(), fechaIngreso.getMonth(), fechaIngreso.getDate()));
  if (fecha < diaIngreso) {
    throw new AppError(
      400,
      `La fecha no puede ser anterior al ingreso del animal al refugio (${formatearDia(diaIngreso)})`
    );
  }
}

// El historial de los animales en el refugio es público. El de los que ya salieron
// (adoptados, fallecidos o extraviados) solo lo ve el personal con sesión iniciada
export async function obtenerHistorialClinico(animalId, esPersonal = false) {
  const animal = await prisma.animal.findUnique({
    where: { id: animalId },
    include: {
      especie: true,
      registrosClinicos: {
        orderBy: { fecha: 'desc' },
        include: { veterinario: { select: CAMPOS_VETERINARIO } },
      },
    },
  });
  // Se responde 404 (y no 403) para no revelar que el animal existe
  if (!animal || (!esPersonal && ESTADOS_FUERA_DEL_REFUGIO.includes(animal.estado))) {
    throw new AppError(404, 'Animal no encontrado');
  }
  return animal;
}

// data ya validada con registroClinicoSchema
export async function crearRegistroClinico(animalId, data) {
  const animal = await prisma.animal.findUnique({
    where: { id: animalId },
    select: { id: true, estado: true, fechaIngreso: true },
  });
  if (!animal) throw new AppError(404, 'Animal no encontrado');

  validarAnimalEnRefugio(animal);
  validarFechaDesdeIngreso(data.fecha, animal.fechaIngreso);
  await validarVeterinario(data.veterinarioId);

  return prisma.registroClinico.create({
    data: { ...data, animalId },
    include: { veterinario: { select: CAMPOS_VETERINARIO } },
  });
}

export async function actualizarRegistroClinico(animalId, registroId, data) {
  const registro = await prisma.registroClinico.findFirst({
    where: { id: registroId, animalId },
    select: { id: true, veterinarioId: true, fecha: true, animal: { select: { estado: true, fechaIngreso: true } } },
  });
  if (!registro) throw new AppError(404, 'Registro clínico no encontrado');

  validarAnimalEnRefugio(registro.animal);

  // Solo se revisa si cambia la fecha: los registros antiguos se pueden corregir sin tocarla
  if (data.fecha !== undefined && data.fecha.getTime() !== registro.fecha.getTime()) {
    validarFechaDesdeIngreso(data.fecha, registro.animal.fechaIngreso);
  }

  // Al cambiar el veterinario, el nuevo debe trabajar actualmente en el refugio
  if (data.veterinarioId !== undefined && data.veterinarioId !== registro.veterinarioId) {
    await validarVeterinario(data.veterinarioId);
  }

  return prisma.registroClinico.update({
    where: { id: registroId },
    data,
    include: { veterinario: { select: CAMPOS_VETERINARIO } },
  });
}
