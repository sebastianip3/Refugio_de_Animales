import { Router } from 'express';
import { autenticar, autorizar } from '../middleware/auth.middleware.js';
import{
    listarJornadas, listarJornadasDisponibles, listarJornadasPublicas, obtenerJornada, crearJornada, actualizarJornada,
    abrirFormulario, cerrarFormulario, eliminarJornada,
    crearInscripcion, listarInscripciones, obtenerInscripcion, actualizarInscripcion, reenviarComprobante,
} from '../controllers/esterilizacion.controller.js';

const router = Router();

const permisoPersonal = [autenticar, autorizar('ADMINISTRADOR', 'TRABAJADOR', 'VOLUNTARIO')];

// jornadas
router.get('/jornadas', permisoPersonal, listarJornadas);
router.get('/jornadas/disponibles', listarJornadasDisponibles);
router.get('/jornadas/publicas', listarJornadasPublicas);
router.get('/jornadas/:id', obtenerJornada);
router.post('/jornadas', permisoPersonal, crearJornada);
router.patch('/jornadas/:id', permisoPersonal, actualizarJornada);
router.patch('/jornadas/:id/abrir', permisoPersonal, abrirFormulario);
router.patch('/jornadas/:id/cerrar', permisoPersonal, cerrarFormulario);
router.delete('/jornadas/:id', permisoPersonal, eliminarJornada);

// inscripciones
router.get('/jornadas/:id/inscripciones', permisoPersonal, listarInscripciones);
router.post('/jornadas/:id/inscripciones', crearInscripcion);
router.get('/inscripciones/:id', permisoPersonal, obtenerInscripcion);
router.patch('/inscripciones/:id', permisoPersonal, actualizarInscripcion);
router.post('/inscripciones/:id/reenviar-comprobante', permisoPersonal, reenviarComprobante);

export default router;