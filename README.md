# Barbería Distrito

Aplicación web para reservar turnos en una barbería ficticia. Los clientes pueden elegir un barbero, consultar sus horarios en un calendario y reservar o cancelar un turno. Los barberos pueden configurar su disponibilidad para fechas concretas y consultar su propia agenda.

**[Ver demo de Barbería Distrito](https://turnos-barberia-theta.vercel.app/)**

Para probar una reserva, elegí un barbero y una fecha con disponibilidad.
Desde **Mi cuenta** podés registrarte como cliente. Una vez que confirmes
el turno, podés verlo y cancelarlo en **Mis turnos**.

## Funcionalidades

- Registro e inicio de sesión de clientes.
- Calendario de reservas para el mes actual y el siguiente.
- Turnos de 30 minutos con disponibilidad por barbero y fecha.
- Confirmación y cancelación desde **Mis turnos**.
- Agenda privada y editor de franjas de atención para cada barbero.
- Prevención de reservas duplicadas mediante un índice único parcial en PostgreSQL.

## Tecnologías

| Parte | Tecnologías |
|---|---|
| Interfaz | React, TypeScript y Vite |
| API | Python, FastAPI y Psycopg |
| Base de datos | PostgreSQL |
| Autenticación | JWT y contraseñas con hash Argon2 |

## Ejecutar en local

### 1. Preparar PostgreSQL

Creá una base llamada `turnos_barberia`. Desde Query Tool de pgAdmin, ejecutá estos archivos en orden sobre esa base:

1. `backend/schema.sql`
2. `backend/002_clientes.sql`
3. `backend/003_reserva_cliente.sql`
4. `backend/004_cuentas_barberos.sql`
5. `backend/005_horarios_atencion.sql`
6. `backend/006_horarios_por_fecha.sql`

### 2. Iniciar la API

Desde la raíz del proyecto, en PowerShell:

```powershell
cd backend
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

$clave = Read-Host "Contraseña de PostgreSQL" -AsSecureString
$env:PGPASSWORD = [System.Net.NetworkCredential]::new('', $clave).Password
$env:JWT_SECRET = (& .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))")

.\.venv\Scripts\python.exe -m uvicorn main:app --reload
```

La API queda disponible en [localhost:8000](http://127.0.0.1:8000) y su documentación interactiva en [/docs](http://127.0.0.1:8000/docs). La conexión local usa `localhost`, el puerto `5432` y el usuario `postgres` por defecto. Podés ajustar esos valores con `PGHOST`, `PGPORT` y `PGUSER`.

### 3. Iniciar la interfaz

En otra terminal, desde la raíz del proyecto:

```bash
npm ci
npm run dev
```

Abrí la URL que muestra Vite. El proxy local reenvía las solicitudes de `/api` a FastAPI.

## Barberos y cuentas de acceso

La base se inicializa con estos tres perfiles:

| ID | Barbero |
|---|---|
| `1` | Nico |
| `2` | Mati |
| `3` | Leo |

Los visitantes pueden registrarse como clientes desde **Mi cuenta**.
Las cuentas de barbero las asigna el administrador con el script
`backend/crear_cuenta_barbero.py`. Cada barbero ingresa desde
**Acceso barberos** con el correo y la contraseña que le asignaron.
El acceso de barberos requiere una cuenta asignada a uno de los perfiles de la tabla.

Para crearla, frená Uvicorn con `Ctrl + C` y ejecutá, desde `backend` y en la misma terminal donde configuraste PostgreSQL:

```powershell
.\.venv\Scripts\python.exe crear_cuenta_barbero.py
```

Ingresá el ID, el correo y la contraseña del barbero. Volvé a iniciar Uvicorn y entrá desde **Acceso barberos**. Para que un cliente encuentre turnos disponibles, habilitá al menos una fecha futura desde **Mi agenda**.

## Despliegue

- **API y PostgreSQL:** Render. FastAPI usa `DATABASE_URL` y `JWT_SECRET` como variables de entorno del servicio.
- **Interfaz:** Vercel. `vercel.json` reenvía las solicitudes de `/api` al servicio de FastAPI.

## Autor

Roger Caceres