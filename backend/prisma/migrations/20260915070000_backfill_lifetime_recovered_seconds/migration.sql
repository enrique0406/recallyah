-- Quienes ya tenían horas en ligas quedaron en 0 al crear la columna.
-- Copiamos lo mejor que hay (grupo de amigos no se reinicia; si no,
-- las de la temporada actual) para que la tabla de arriba no arranque vacía.

UPDATE `users` u
INNER JOIN (
  SELECT `userId`, MAX(`recoveredSeconds`) AS `secs`
  FROM `league_participants`
  WHERE `userId` IS NOT NULL AND `isBot` = 0
  GROUP BY `userId`
) x ON x.`userId` = u.`id`
SET u.`lifetimeRecoveredSeconds` = x.`secs`
WHERE u.`lifetimeRecoveredSeconds` = 0 AND x.`secs` > 0;
