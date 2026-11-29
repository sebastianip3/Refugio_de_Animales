import { Router } from 'express';
import { autenticar, autorizar, autenticarOpcional } from '../middleware/auth.middleware.js';
import {
  listarAnimales,
  obtenerAnimal,
  crearAnimal,
  actualizarAnimal,
  eliminarAnimal,
  marcarEncontrado,
} from '../controllers/animal.controller.js';

//registrar, editar y marcar encontrado
const permisoPersonal = [autenticar, autorizar('ADMINISTRADOR', 'TRABAJADOR', 'VOLUNTARIO')];
const permisoEliminar = [autenticar, autorizar('ADMINISTRADOR')];

const router = Router();

router.get('/', autenticarOpcional, listarAnimales);
router.get('/:id', autenticarOpcional, obtenerAnimal);
router.post('/', permisoPersonal, crearAnimal);
router.patch('/:id/encontrado', permisoPersonal, marcarEncontrado);
router.patch('/:id', permisoPersonal, actualizarAnimal);
router.delete('/:id', permisoEliminar, eliminarAnimal);

export default router;
