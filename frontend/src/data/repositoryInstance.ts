import { ApiRepository } from './apiRepository';
import { type Repository } from './repository';

// Instancia ÚNICA del repositorio (fuente de verdad = backend; la app requiere
// internet, sin cache local). La comparten useStore (items/notes/…) y useTags.
export const repository: Repository = new ApiRepository();
