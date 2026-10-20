"""
Prueba de asignar rutinas con datos de ejemplo (6 clientes, 4 plantillas, escenarios A–G).
Usa la API real del backend local (http://localhost:8787) y deja la base como estaba.

    python backend/scripts/test-asignar-rutinas.py
"""
import json
import subprocess
import sys
import urllib.error
import urllib.request

sys.stdout.reconfigure(encoding='utf-8')
B = 'http://localhost:8787/api'
EMAIL, PASSWORD = 'a@prueba.com', 'Demo12345!'   # el "entrenador" (dueño del gimnasio de prueba)
TAG = '@test-asignar.local'                       # marca de los clientes de prueba


def call(path, body=None, h=None, method=None):
    req = urllib.request.Request(
        B + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={'Content-Type': 'application/json', **(h or {})},
        method=method,
    )
    try:
        return 200, json.load(urllib.request.urlopen(req))
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {'message': raw[:200]}


def sql(q):
    subprocess.run(['docker', 'exec', 'recallyah-mysql', 'sh', '-c', f'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" recallyah -e "{q}" 2>/dev/null'], check=False)


_, d = call('/auth/login', {'email': EMAIL, 'password': PASSWORD}, {'X-Auth-Mode': 'token'})
A = {'Authorization': 'Bearer ' + (d.get('accessToken') or d.get('token'))}
_, gyms = call('/gym/me/gyms', h=A)
G = gyms[0]['id']
H = {**A, 'X-Gym-Id': G}

results = []


def check(name, expected, actual, ok):
    results.append((name, expected, actual, 'PASÓ' if ok else 'FALLÓ'))


# ── Datos de ejemplo ─────────────────────────────────────────────────────────
lib = call('/gym/exercises', h=H)[1]
created_ex = []


def ex(name, group):
    for e in lib:
        if e['name'].lower() == name.lower():
            return e['id']
    _, e = call('/gym/exercises', {'name': name, 'muscleGroup': group}, H)
    created_ex.append(e['id'])
    return e['id']


SENT = ex('Sentadilla', 'LEGS')
PRESS = ex('Press de banca', 'CHEST')
REMO = ex('Remo con barra', 'BACK')
PRMIL = ex('Press militar', 'SHOULDERS')
CURL = ex('Curl de bíceps', 'ARMS')
PLANK = ex('Plancha', 'CORE')
TROTE = ex('Trote en banda', 'CARDIO')
ESTIRA = ex('Estiramiento de cadera', 'LEGS')
MOV = ex('Movilidad de hombros', 'SHOULDERS')


def line(e, s=3, r=10):
    return {'exerciseId': e, 'sets': s, 'reps': r, 'restSec': 60}


def tpl(name, blocks):
    st, r = call('/gym/routines', {'name': name, 'blocks': blocks}, H)
    assert st == 200, r
    return r['id']


T_FULL = tpl('Full body principiante', [{'name': '', 'days': [1, 3, 5], 'exercises': [line(SENT, 3, 12), line(PRESS, 3, 12), line(REMO, 3, 12), line(PLANK, 3, 30)]}])
T_HIP = tpl('Hipertrofia 4 días', [
    {'name': '', 'days': [1, 4], 'exercises': [line(PRESS, 4, 8), line(REMO, 4, 8), line(CURL, 3, 12)]},
    {'name': '', 'days': [2, 5], 'exercises': [line(SENT, 4, 8), line(PRMIL, 4, 10), line(PLANK, 3, 40)]},
])
T_CARD = tpl('Cardio y resistencia', [{'name': '', 'days': [1, 2, 3, 4, 5], 'exercises': [line(TROTE, 1, 30), line(PLANK, 3, 45)]}])
T_MOVI = tpl('Movilidad suave', [{'name': '', 'days': [2, 4], 'exercises': [line(ESTIRA, 2, 10), line(MOV, 2, 10)]}])

CLIENTS = {
    'Ana': 'Pérdida de grasa · principiante · 3 días/semana',
    'Luis': 'Ganar músculo · intermedio · 4 días/semana',
    'Marta': 'Ganar músculo · intermedia · 4 días/semana · lesión de rodilla',
    'Carlos': 'Ganar músculo · intermedio · 4 días/semana',
    'Sofía': 'Resistencia/cardio · intermedia · 5 días/semana',
    'Don Pedro': 'Movilidad · adulto mayor · 2 días/semana',
}
M = {}
for n, note in CLIENTS.items():
    st, r = call('/gym/members', {'fullName': n, 'email': n.lower().replace(' ', '').replace('í', 'i') + TAG, 'startDate': '2026-10-01', 'dueDate': '2026-11-01', 'notes': note}, H)
    assert st == 200, r
    M[n] = r['id']


def routines_of(n):
    return call(f'/gym/members/{M[n]}/routine', h=H)[1]


def ex_names(routine):
    return sorted(e['name'] for b in routine['blocks'] for e in b['exercises'])


def snapshot(n):
    return [ex_names(a['routine']) for a in routines_of(n)]


# ── A ───────────────────────────────────────────────────────────────────────
st, r = call(f'/gym/routines/{T_HIP}/assign', {'memberIds': [M['Luis'], M['Marta'], M['Carlos']]}, H)
ok = st == 200 and r.get('assigned') == 3 and all(len(routines_of(n)) == 1 for n in ('Luis', 'Marta', 'Carlos'))
copies = {n: routines_of(n)[0]['routine'] for n in ('Luis', 'Marta', 'Carlos')}
ok = ok and len({c['id'] for c in copies.values()}) == 3 and all(c['id'] != T_HIP for c in copies.values())
check('A. Asignar Hipertrofia a Luis, Marta y Carlos', '3 asignados, cada uno con su propia copia', f'HTTP {st}, asignados={r.get("assigned")}, copias distintas={len({c["id"] for c in copies.values()})}', ok)

# ── B ───────────────────────────────────────────────────────────────────────
before = {n: snapshot(n) for n in ('Luis', 'Carlos')}
mc = copies['Marta']
body = {'name': mc['name'], 'blocks': [{'name': b['name'], 'days': b['days'], 'exercises': [{'exerciseId': e['exerciseId'], 'sets': e['sets'], 'reps': e['reps'], 'restSec': e['restSec'], 'note': e['note']} for e in b['exercises'] if e['name'] != 'Sentadilla']} for b in mc['blocks']]}
st, _ = call(f'/gym/routines/{mc["id"]}', body, H, 'PUT')
marta_now = ex_names(routines_of('Marta')[0]['routine'])
ok = st == 200 and 'Sentadilla' not in marta_now and snapshot('Luis') == before['Luis'] and snapshot('Carlos') == before['Carlos'] and 'Sentadilla' in before['Luis'][0]
check('B. Quitar sentadillas a Marta; Luis y Carlos no cambian', 'Marta sin Sentadilla; Luis y Carlos igual', f'HTTP {st}; Marta tiene Sentadilla={"Sentadilla" in marta_now}; Luis igual={snapshot("Luis") == before["Luis"]}; Carlos igual={snapshot("Carlos") == before["Carlos"]}', ok)

# ── C ───────────────────────────────────────────────────────────────────────
s1, r1 = call(f'/gym/routines/{T_FULL}/assign', {'memberIds': [M['Ana']]}, H)
s2, r2 = call(f'/gym/routines/{T_MOVI}/assign', {'memberIds': [M['Don Pedro']]}, H)
ok = s1 == s2 == 200 and routines_of('Ana')[0]['routine']['name'] == 'Full body principiante' and routines_of('Don Pedro')[0]['routine']['name'] == 'Movilidad suave'
check('C. Full body a Ana, Movilidad a Don Pedro', 'Cada uno con su rutina', f'HTTP {s1}/{s2}; Ana={routines_of("Ana")[0]["routine"]["name"]}; Don Pedro={routines_of("Don Pedro")[0]["routine"]["name"]}', ok)

# ── D ───────────────────────────────────────────────────────────────────────
s1, _ = call(f'/gym/routines/{T_CARD}/assign', {'memberIds': [M['Sofía']]}, H)
s2, _ = call(f'/gym/routines/{T_MOVI}/assign', {'memberIds': [M['Sofía']]}, H)
names = sorted(a['routine']['name'] for a in routines_of('Sofía'))
check('D. Sofía: Cardio y además Movilidad', 'Sofía con 2 rutinas activas', f'HTTP {s1}/{s2}; rutinas={names}', s1 == s2 == 200 and names == ['Cardio y resistencia', 'Movilidad suave'])

# ── E ───────────────────────────────────────────────────────────────────────
n_before = len(routines_of('Luis'))
st, r = call(f'/gym/routines/{T_HIP}/assign', {'memberIds': [M['Luis']]}, H)
n_mid = len(routines_of('Luis'))
st2, _ = call(f'/gym/routines/{T_HIP}/assign', {'memberIds': [M['Luis']], 'confirmDuplicates': True}, H)
n_after = len(routines_of('Luis'))
check('E. Hipertrofia otra vez a Luis', 'Avisa (409) y no duplica; con confirmación sí', f'sin confirmar: HTTP {st} "{r.get("message")}", rutinas {n_before}→{n_mid}; confirmando: HTTP {st2}, rutinas →{n_after}', st == 409 and r.get('code') == 'already-assigned' and n_mid == n_before and st2 == 200 and n_after == n_before + 1)

# ── F ───────────────────────────────────────────────────────────────────────
# Otro entrenador de verdad: su propia cuenta y su propio gimnasio
OTRO = 'otro-entrenador' + TAG
_, reg = call('/auth/register', {'email': OTRO, 'password': 'Prueba12345!'}, {'X-Auth-Mode': 'token'})
A2 = {'Authorization': 'Bearer ' + (reg.get('token') or reg.get('accessToken'))}
_, g2 = call('/gym/me/gyms', {'name': 'Gimnasio de otro entrenador (prueba)'}, A2)
H2 = {**A2, 'X-Gym-Id': g2['id']}
_, other = call('/gym/members', {'fullName': 'Cliente ajeno', 'email': 'ajeno' + TAG, 'startDate': '2026-10-01', 'dueDate': '2026-11-01'}, H2)
st, r = call(f'/gym/routines/{T_FULL}/assign', {'memberIds': [other['id']]}, H)
st_mix, _ = call(f'/gym/routines/{T_FULL}/assign', {'memberIds': [M['Carlos'], other['id']]}, H)
carlos_n = len(routines_of('Carlos'))
st_tpl, _ = call(f'/gym/routines/{T_FULL}/assign', {'memberIds': [M['Carlos']]}, H2)
check('F. Cliente que no es de ese entrenador', 'Rechaza, y no asigna nada ni a los demás', f'cliente ajeno: HTTP {st} "{r.get("message")}"; mezclado con Carlos: HTTP {st_mix}, Carlos sigue con {carlos_n} rutina; plantilla de otro gym: HTTP {st_tpl}', st == 404 and st_mix == 404 and carlos_n == 1 and st_tpl == 404)

# ── G ───────────────────────────────────────────────────────────────────────
before = {n: snapshot(n) for n in ('Luis', 'Marta', 'Carlos')}
tp = call(f'/gym/routines/{T_HIP}', h=H)[1]
body = {'name': 'Hipertrofia 4 días', 'blocks': [{'name': b['name'], 'days': b['days'], 'exercises': [{'exerciseId': e['exerciseId'], 'sets': e['sets'], 'reps': e['reps'], 'restSec': e['restSec'], 'note': e['note']} for e in b['exercises'] if e['name'] != 'Press de banca']} for b in tp['blocks']]}
st, _ = call(f'/gym/routines/{T_HIP}', body, H, 'PUT')
tp_now = ex_names(call(f'/gym/routines/{T_HIP}', h=H)[1])
same = all(snapshot(n) == before[n] for n in before)
check('G. Editar la plantilla Hipertrofia', 'Plantilla cambia; copias asignadas no', f'HTTP {st}; plantilla sin Press de banca={"Press de banca" not in tp_now}; copias iguales={same}', st == 200 and 'Press de banca' not in tp_now and same)

# ── Limpieza ────────────────────────────────────────────────────────────────
sql(f"DELETE FROM gym_members WHERE email LIKE '%{TAG}'")
sql("DELETE FROM gym_routines WHERE name IN ('Full body principiante','Hipertrofia 4 días','Cardio y resistencia','Movilidad suave')")
sql(f"DELETE FROM gyms WHERE id='{g2['id']}'")
sql(f"DELETE FROM users WHERE email='{OTRO}'")
for e in created_ex:
    sql(f"DELETE FROM gym_exercises WHERE id='{e}'")

print('\n| Escenario | Esperado | Real | Resultado |\n|---|---|---|---|')
for r in results:
    print('| ' + ' | '.join(str(x).replace('|', '/') for x in r) + ' |')
print('\nTodo pasó.' if all(r[3] == 'PASÓ' for r in results) else '\nHay fallos.')
