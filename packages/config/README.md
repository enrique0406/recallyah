# @recallyah/config

Configuración compartida del monorepo: base de TypeScript (`tsconfig.base.json`)
y, más adelante, la config de ESLint compartida.

Los paquetes la consumen así:

```jsonc
// packages/<pkg>/tsconfig.json
{
  "extends": "@recallyah/config/tsconfig.base.json",
  "include": ["src"]
}
```
