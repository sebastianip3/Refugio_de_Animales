
import { Router } from "express";

import {
  listarInsumos,
  crearInsumo,
  registrarMovimientoInsumo,
  listarMovimientosInsumo,
  listarAlertasInsumos,
} from "../controllers/insumo.controller.js";

import { autenticar } from "../middleware/auth.middleware.js";

import { permitirCuenta } from "../middleware/rol.middleware.js";

const router = Router();

// Consultar inventario:
// Solo usuarios internos con sesión iniciada.
router.get(
  "/",
  autenticar,
  permitirCuenta(
    "ADMINISTRADOR",
    "TRABAJADOR",
    "VOLUNTARIO",
    "VETERINARIO",
    "ENCARGADO_ADOPCIONES"
  ),
  listarInsumos
);

router.get(
  "/alertas",
  autenticar,
  permitirCuenta("ADMINISTRADOR"),
  listarAlertasInsumos
);

router.post(
  "/",
  autenticar,
  permitirCuenta("ADMINISTRADOR"),
  crearInsumo
);

router.post(
  "/:id/movimientos",
  autenticar,
  permitirCuenta("ADMINISTRADOR", "VETERINARIO"),
  registrarMovimientoInsumo
);


router.get(
  "/:id/movimientos",
  autenticar,
  permitirCuenta("ADMINISTRADOR", "VETERINARIO"),
  listarMovimientosInsumo
);


export default router;
