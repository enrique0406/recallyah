// GET /app-ads.txt (rewrite) y GET /api/app-ads
// Texto IAB para AdMob. Evita que el fallback SPA o el service worker
// devuelvan index.html cuando un crawler o el navegador piden el archivo.

const BODY = 'google.com, pub-8879912967464787, DIRECT, f08c47fec0942fa0\n';

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  send(body: string): unknown;
}

export default function handler(_req: unknown, res: ApiResponse) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(BODY);
}
