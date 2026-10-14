-- Acumulador de por vida: tiempo salvado de redes/scroll.
-- Independiente del recoveredSeconds de cada temporada/grupo (ese sí
-- se reinicia en la liga global al cerrar la semana).

ALTER TABLE `users` ADD COLUMN `lifetimeRecoveredSeconds` INTEGER NOT NULL DEFAULT 0;
