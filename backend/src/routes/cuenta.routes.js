import { Router } from 'express';
import {
  iniciarSesion,
  cerrarSesion,
  obtenerPerfil,
  cambiarCorreo,
  cambiarDisponibilidadCuidado,
  listarVoluntarios,
  listarTrabajadores,
  listarVeterinarios,
  crearTrabajador,
  actualizarTrabajador,
  crearVoluntario,
  eliminarVoluntario,
  obtenerCalendarioVoluntariado,
  actualizarDisponibilidadHoraria,
} from '../controllers/cuenta.controller.js';
import { autenticar, autorizar } from '../middleware/auth.middleware.js';
const router = Router();

router.post('/login', iniciarSesion);
router.post('/logout', cerrarSesion);
router.get('/perfil', autenticar, obtenerPerfil);
router.patch('/correo', autenticar, cambiarCorreo);
router.patch('/disponibilidad-cuidado', autenticar, cambiarDisponibilidadCuidado);
router.get('/voluntarios/calendario', autenticar, autorizar('ADMINISTRADOR', 'VOLUNTARIO'), obtenerCalendarioVoluntariado);
router.put('/voluntarios/:id/disponibilidad', autenticar, autorizar('ADMINISTRADOR', 'VOLUNTARIO'), actualizarDisponibilidadHoraria);
router.get('/voluntarios', autenticar, autorizar('ADMINISTRADOR', 'VOLUNTARIO'), listarVoluntarios);
// Lista para elegir el veterinario responsable de un registro clínico
router.get('/veterinarios', autenticar, autorizar('VETERINARIO', 'ADMINISTRADOR'), listarVeterinarios);
router.get('/trabajadores', autenticar, autorizar('ADMINISTRADOR'), listarTrabajadores);
router.post('/trabajadores', autenticar, autorizar('ADMINISTRADOR'), crearTrabajador);
router.patch('/trabajadores/:id', autenticar, autorizar('ADMINISTRADOR'), actualizarTrabajador);
router.post('/voluntarios', autenticar, autorizar('ADMINISTRADOR'), crearVoluntario);
router.delete('/:id', autenticar, autorizar('ADMINISTRADOR'), eliminarVoluntario);

export default router;
