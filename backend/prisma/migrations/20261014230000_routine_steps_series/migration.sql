-- Mini hábitos como ejercicios de gimnasio: series, repeticiones o tiempo, peso,
-- descanso y nota; y series hechas por día. Solo toca las tablas routine_steps*.

-- AlterTable
ALTER TABLE `routine_step_completions` ADD COLUMN `count` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `routine_steps` ADD COLUMN `durationSec` INTEGER NULL,
    ADD COLUMN `note` VARCHAR(300) NULL,
    ADD COLUMN `reps` INTEGER NULL,
    ADD COLUMN `restSec` INTEGER NULL,
    ADD COLUMN `sets` INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN `weightKg` DECIMAL(6, 1) NULL;

