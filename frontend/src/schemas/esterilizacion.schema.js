import { COMUNAS } from "./adopcion.schema.js";
import { z } from "zod";
import { SOLO_LETRAS } from "./animal.schema.js";

export const CORREO_REFUGIO = "refugio.animales67@gmail.com";
export const MENSAJE_PESO_NO_PERMITIDO =
  `El peso del animal no es recomendable para su esterilización. Si crees que es un error, comunícate con el refugio: ${CORREO_REFUGIO}`;

// rango de peso en kg [desde, hasta] por especie y tamaño
// el grande llega hasta el máximo permitido de la especie
export const RANGOS_PESO = {
  Gato: { PEQUENO: [0.9, 3.5], MEDIANO: [3.5, 6], GRANDE: [6, 25] },
  Perro: { PEQUENO: [0.9, 10], MEDIANO: [10, 25], GRANDE: [25, 150] },
};

// sobre este peso se le pide al usuario que confirme
export const PESO_CONFIRMAR = { Gato: 10, Perro: 45 };

// entre el mínimo del pequeño y el máximo del grande
export function pesoPermitido(nombreEspecie, peso) {
  const rangos = RANGOS_PESO[nombreEspecie];
  if (!rangos) return true;
  return peso >= rangos.PEQUENO[0] && peso <= rangos.GRANDE[1];
}

// el pequeño incluye su mínimo (0,9); mediano y grande empiezan en "más de"
export function pesoCalzaConTamano(nombreEspecie, tamano, peso) {
  const rango = RANGOS_PESO[nombreEspecie]?.[tamano];
  if (!rango) return true;
  const [desde, hasta] = rango;
  const sobreElMinimo = tamano === "PEQUENO" ? peso >= desde : peso > desde;
  return sobreElMinimo && peso <= hasta;
}

function rutValido(rut) {
  const [cuerpo, dv] = rut.split("-");
  let suma = 0;
  let multiplo = 2;

  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }

  const resto = 11 - (suma % 11);
  const dvEsperado = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
  return dv === dvEsperado;
}

const rutSchema = z
  .string()
  .trim()
  .transform((valor) => valor.replace(/\./g, "").replace(/-/g, "").toUpperCase())
  .refine((valor) => /^\d{7,8}[\dK]$/.test(valor), "Formato de RUT inválido")
  .transform((valor) => `${valor.slice(0, -1)}-${valor.slice(-1)}`)
  .refine(rutValido, "RUT inválido")
  .refine((valor) => !/^(\d)\1+-/.test(valor), "RUT inválido");

  export const inscripcionFormSchema = (nombreEspecie) =>
    z.object({
    especieId: z.coerce.number().int().positive("Debe seleccionar especie"),
    sexo: z.enum(["MACHO", "HEMBRA"], {error: "Debe seleccionar sexo"}),
    tamano: z.enum(["PEQUENO", "MEDIANO", "GRANDE"], {error: "Debe seleccionar tamaño"}),
    pesoEstimado: z.coerce
        .number({error: "Ingrese un número"})
        .positive("El peso debe ser mayor a 0")
        .max(150,'El peso del animal no es recomendable para su esterilización. Si crees que es un error, comunícate con el refugio: refugio.animales67@gmail.com'),
    tutorNombre: z.string().trim().min(2, "Minimo 2 caracteres").max(100, "Maximo 100 caracteres").regex(SOLO_LETRAS, 'Solo puede tener letras'),
    tutorApellido: z.string().trim().min(2,"Minimo 2 caracteres").max(100, "Maximo 100 caracteres").regex(SOLO_LETRAS, 'Solo puede tener letras'),
    tutorRut: rutSchema,
    tutorEmail: z.string().trim().email("Correo invalido").max(150, "Maximo 150 caracteres"),
    tutorComuna: z.enum(Object.values(COMUNAS), {error: "Debe seleccionar su comuna"}),
    tutorSector: z.string().trim().min(2, "Minimo 2 caracteres").max(100, "Maximo 100 caracteres"),
  })
    .refine((datos) => pesoPermitido(nombreEspecie, datos.pesoEstimado), {
        error: MENSAJE_PESO_NO_PERMITIDO,
        path: ["pesoEstimado"],
      })
    .refine((datos) => pesoCalzaConTamano(nombreEspecie, datos.tamano, datos.pesoEstimado), {
        error: "El peso no corresponde al tamaño elegido",
        path: ["pesoEstimado"],
  });

  export const jornadaFormSchema = z.object({
    nombre: z.string().trim().min(3, "Minimo 3 caracteres").max(150, "Maximo 150 caracteres"),
    fecha: z
    .string()
    .min(1, "Debe ingresar fecha")
    .refine((valor) => new Date(valor) > new Date(), "La fecha debe ser futura")
    .transform((valor) => new Date(valor).toISOString()),
    lugar: z.string().min(1, "Debe seleccionar un lugar"),
    comuna: z.enum(Object.values(COMUNAS), {error: "Debe seleccionar una comuna"}),
    sector: z.string().min(1,"Debe seleccionar el sector"),
    cuposTotales: z.coerce.number({ error: "Ingrese número"}).int("Debe numero entero").min(1, "Debe haber al menos 1 cupos").max(200, 'Una jornada puede tener máximo 200 cupos'),
    indicacionesPostOperatorias: z.string().trim().min(1, "Debe escribir las indicaciones"),
  });