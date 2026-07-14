// Límites del PLAN GRATIS. Viven acá, sueltos de cualquier módulo, porque los
// necesitan tanto items (para no dejar crear de más) como billing (para congelar
// el exceso al bajar de Pro). Tenerlos en items creaba un ciclo de imports:
// item.use-cases → PlanService → item.use-cases, y con eso Nest no podía resolver
// las dependencias (la clase llegaba `undefined` en tiempo de arranque).
//
// Cupo ÚNICO: hábitos, rutinas y eventos de calendario salen de la misma bolsa
// (son la misma tabla; `isHabit` es solo un flag).
export const FREE_ITEM_LIMIT = 10;
