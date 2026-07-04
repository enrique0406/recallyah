// PM2 — proceso del backend de Recallyah (NestJS).
//
//   Arranque:   pm2 start ecosystem.config.js
//   Reload:     pm2 reload recallyah-api
//   Logs:       pm2 logs recallyah-api
//   Persistir:  pm2 save   (+ `pm2 startup` una vez, para reiniciar en boot)
//
// NOTA sobre secretos: este archivo VA A GIT, así que NO lleva claves. El backend
// usa @nestjs/config (ConfigModule.forRoot isGlobal) y lee `backend/.env` por sí
// mismo desde su `cwd`. Poné las variables de producción en `backend/.env`
// (ver DEPLOY.md), nunca acá.
module.exports = {
  apps: [
    {
      name: 'recallyah-api',
      cwd: './backend', // NestJS lee ./backend/.env desde acá
      script: 'dist/main.js', // salida de `npm run build` (nest build)
      instances: 1,
      exec_mode: 'fork', // 1 instancia: el @Cron horario no debe duplicarse

      // Reinicio automático ante caídas, con freno para no reiniciar en bucle
      // si el proceso muere al arrancar (ej. .env mal / DB caída).
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s', // si vive menos de esto, cuenta como "crash"
      restart_delay: 3000, // espera 3s entre reintentos
      max_memory_restart: '400M', // reinicia si se dispara la memoria

      env: {
        NODE_ENV: 'production',
        // El resto de las variables (JWT_SECRET, DATABASE_URL, BREVO_API_KEY, …)
        // salen de backend/.env — ver DEPLOY.md.
      },

      // Logs (la carpeta ./backend/logs está ignorada por git).
      out_file: './logs/recallyah-api.out.log',
      error_file: './logs/recallyah-api.err.log',
      merge_logs: true,
      time: true, // timestamp en cada línea
    },
  ],
};
