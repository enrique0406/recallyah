-- Conteos por repetición + cronómetro opcional (una sesión a la vez, sin tabla extra).
ALTER TABLE `completions` ADD COLUMN `count` INTEGER NOT NULL DEFAULT 1;
ALTER TABLE `completions` ADD COLUMN `timerEndsAt` DATETIME(3) NULL;
ALTER TABLE `items` ADD COLUMN `repDurationMin` INTEGER NULL;
