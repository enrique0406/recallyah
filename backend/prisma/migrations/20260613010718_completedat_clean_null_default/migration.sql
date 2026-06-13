-- `DROP DEFAULT` (migración anterior) dejó la columna en el estado MySQL
-- `DEFAULT_GENERATED` sin valor, que hace fallar (1364) un INSERT que omita la
-- columna en modo estricto. Se fija un DEFAULT NULL explícito: omitirla inserta
-- NULL (filas viejas = "sin hora"); el repositorio igual setea la hora real.
ALTER TABLE `completions` MODIFY `completedAt` DATETIME(3) NULL DEFAULT NULL;
