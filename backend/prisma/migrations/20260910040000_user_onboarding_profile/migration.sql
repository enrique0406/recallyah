-- Perfil del cuestionario de onboarding. Null = el usuario todavía no lo completó.
ALTER TABLE `users` ADD COLUMN `onboardingProfile` JSON NULL;
