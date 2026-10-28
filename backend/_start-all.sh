#!/bin/bash
set -e
cd /c/Users/david/recallyah/backend

echo "esperando a Docker..."
for i in $(seq 1 60); do
  if docker info >/dev/null 2>&1; then
    echo "docker listo"
    break
  fi
  sleep 2
done
if ! docker info >/dev/null 2>&1; then
  echo "ERROR: docker no respondio a tiempo"
  exit 1
fi

echo "levantando mysql..."
docker compose up -d recallyah-mysql
echo "esperando mysql..."
for i in $(seq 1 30); do
  if docker exec recallyah-mysql mysqladmin ping -h localhost -uroot --silent >/dev/null 2>&1; then
    echo "mysql listo"
    break
  fi
  sleep 2
done

echo "compilando backend..."
npm run build

echo "matando proceso en 8787 si existe..."
PID=$(netstat -ano | grep ':8787' | awk '{print $5}' | sort -u | head -1)
if [ -n "$PID" ]; then
  powershell.exe -Command "Stop-Process -Id $PID -Force" 2>/dev/null || true
fi

echo "arrancando backend..."
powershell.exe -Command "Start-Process -FilePath node -ArgumentList 'dist/main' -WorkingDirectory 'C:\Users\david\recallyah\backend' -WindowStyle Hidden"

echo "arrancando admin (5190)..."
powershell.exe -Command "Start-Process -FilePath npm -ArgumentList 'run','dev' -WorkingDirectory 'C:\Users\david\recalia-admin' -WindowStyle Hidden"

echo "arrancando board (5191)..."
powershell.exe -Command "Start-Process -FilePath npm -ArgumentList 'run','dev' -WorkingDirectory 'C:\Users\david\recallyah-gym' -WindowStyle Hidden"

echo "TODO ARRANCADO"
