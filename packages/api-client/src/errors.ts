// Error de una respuesta HTTP del backend (status + mensaje legible).
// El cliente lo lanza ante cualquier respuesta no-2xx (incluido 401).
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}
