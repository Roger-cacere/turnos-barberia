import os
import jwt
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo
from psycopg.errors import UniqueViolation
from pydantic import BaseModel, EmailStr, Field
from pwdlib import PasswordHash

import psycopg
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

app = FastAPI(title="Turnos de barbería")

ZONA_BARBERIA = ZoneInfo("America/Argentina/Buenos_Aires")

# weekday() devuelve 4 para viernes y 5 para sábado.
TURNOS_DE_PRUEBA = {
    1: {4: ["15:00", "16:00", "16:30"], 5: ["10:00", "10:30"]},
    2: {4: ["15:30", "16:00"], 5: []},
    3: {4: ["16:30", "17:00", "17:30"], 5: ["11:00", "11:30"]},
}


def conectar_db():
    return psycopg.connect(
        host=os.getenv("PGHOST", "localhost"),
        port=os.getenv("PGPORT", "5432"),
        dbname="turnos_barberia",
        user=os.getenv("PGUSER", "postgres"),
        password=os.environ["PGPASSWORD"],
    )


@app.get("/barberos")
def listar_barberos():
    with conectar_db() as conexion:
        filas = conexion.execute(
            "SELECT id, nombre FROM barberos ORDER BY id"
        ).fetchall()

    return [{"id": barbero_id, "nombre": nombre} for barbero_id, nombre in filas]


@app.get("/barberos/{barbero_id}/disponibilidad")
def consultar_disponibilidad(barbero_id: int, fecha: date):
    inicio_del_dia = datetime.combine(fecha, time.min, tzinfo=ZONA_BARBERIA)
    fin_del_dia = inicio_del_dia + timedelta(days=1)

    with conectar_db() as conexion:
        barbero = conexion.execute(
            "SELECT id FROM barberos WHERE id = %s",
            (barbero_id,),
        ).fetchone()

        if barbero is None:
            raise HTTPException(status_code=404, detail="Barbero no encontrado")

        reservas = conexion.execute(
            """
            SELECT inicio
            FROM reservas
            WHERE barbero_id = %s
              AND estado = 'confirmada'
              AND inicio >= %s
              AND inicio < %s
            """,
            (barbero_id, inicio_del_dia, fin_del_dia),
        ).fetchall()

    horas_ocupadas = {
        inicio.astimezone(ZONA_BARBERIA).strftime("%H:%M")
        for (inicio,) in reservas
    }
    horarios_base = TURNOS_DE_PRUEBA.get(barbero_id, {}).get(fecha.weekday(), [])

    return {
        "barbero_id": barbero_id,
        "fecha": fecha,
        "horarios": [hora for hora in horarios_base if hora not in horas_ocupadas],
    }

hash_claves = PasswordHash.recommended()


class RegistroCliente(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    email: EmailStr
    clave: str = Field(min_length=12, max_length=128)


@app.post("/clientes", status_code=201)
def registrar_cliente(datos: RegistroCliente):
    nombre = datos.nombre.strip()
    if not nombre:
        raise HTTPException(status_code=422, detail="Ingresá tu nombre")

    email = datos.email.lower()
    clave_hash = hash_claves.hash(datos.clave)

    try:
        with conectar_db() as conexion:
            cliente = conexion.execute(
                """
                INSERT INTO clientes (nombre, email, clave_hash)
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (nombre, email, clave_hash),
            ).fetchone()
    except UniqueViolation:
        raise HTTPException(
            status_code=409,
            detail="Ya existe una cuenta con ese correo",
        ) from None

    return {"id": cliente[0], "nombre": nombre, "email": email}

hash_clave_ficticia = hash_claves.hash("clave ficticia para verificar el login")


class DatosLogin(BaseModel):
    email: EmailStr
    clave: str = Field(min_length=1, max_length=128)


@app.post("/login")
def iniciar_sesion(datos: DatosLogin):
    with conectar_db() as conexion:
        cliente = conexion.execute(
            "SELECT id, clave_hash FROM clientes WHERE email = %s",
            (datos.email.lower(),),
        ).fetchone()

    clave_hash = cliente[1] if cliente else hash_clave_ficticia
    clave_valida = hash_claves.verify(datos.clave, clave_hash)

    if cliente is None or not clave_valida:
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")

    vencimiento = datetime.now(timezone.utc) + timedelta(minutes=60)
    token = jwt.encode(
        {"sub": str(cliente[0]), "exp": vencimiento},
        os.environ["JWT_SECRET"],
        algorithm="HS256",
    )

    return {"access_token": token, "token_type": "bearer"}

autenticacion = HTTPBearer(auto_error=False)


def obtener_cliente_id(
    credenciales: HTTPAuthorizationCredentials | None = Depends(autenticacion),
) -> int:
    error = HTTPException(
        status_code=401,
        detail="Iniciá sesión para reservar",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credenciales is None:
        raise error

    try:
        datos = jwt.decode(
            credenciales.credentials,
            os.environ["JWT_SECRET"],
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
        return int(datos["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise error from None


class NuevaReserva(BaseModel):
    barbero_id: int
    fecha: date
    hora: str


@app.post("/reservas", status_code=201)
def confirmar_reserva(
    datos: NuevaReserva,
    cliente_id: int = Depends(obtener_cliente_id),
):
    horarios = TURNOS_DE_PRUEBA.get(datos.barbero_id, {}).get(
        datos.fecha.weekday(), []
    )
    if datos.hora not in horarios:
        raise HTTPException(status_code=422, detail="Ese horario no se ofrece")

    inicio = datetime.combine(
        datos.fecha,
        time.fromisoformat(datos.hora),
        tzinfo=ZONA_BARBERIA,
    )
    if inicio <= datetime.now(ZONA_BARBERIA):
        raise HTTPException(status_code=422, detail="Elegí un turno futuro")

    with conectar_db() as conexion:
        reserva = conexion.execute(
            """
            INSERT INTO reservas (cliente_id, barbero_id, inicio)
            VALUES (%s, %s, %s)
            ON CONFLICT (barbero_id, inicio) WHERE estado = 'confirmada'
            DO NOTHING
            RETURNING id
            """,
            (cliente_id, datos.barbero_id, inicio),
        ).fetchone()

    if reserva is None:
        raise HTTPException(status_code=409, detail="Ese turno ya está ocupado")

    return {"id": reserva[0], "inicio": inicio, "estado": "confirmada"}

@app.get("/mis-turnos")
def listar_mis_turnos(cliente_id: int = Depends(obtener_cliente_id)):
    with conectar_db() as conexion:
        turnos = conexion.execute(
            """
            SELECT reservas.id, barberos.nombre, reservas.inicio, reservas.estado
            FROM reservas
            JOIN barberos ON barberos.id = reservas.barbero_id
            WHERE reservas.cliente_id = %s
              AND reservas.estado = 'confirmada'
              AND reservas.inicio > CURRENT_TIMESTAMP
            ORDER BY reservas.inicio, reservas.id
            """,
            (cliente_id,),
        ).fetchall()

    return [
        {
            "id": turno_id,
            "barbero": barbero,
            "inicio": inicio.astimezone(ZONA_BARBERIA),
            "estado": estado,
        }
        for turno_id, barbero, inicio, estado in turnos
    ]


@app.patch("/reservas/{reserva_id}/cancelar")
def cancelar_reserva(
    reserva_id: int,
    cliente_id: int = Depends(obtener_cliente_id),
):
    with conectar_db() as conexion:
        reserva = conexion.execute(
            """
            UPDATE reservas
            SET estado = 'cancelada'
            WHERE id = %s
              AND cliente_id = %s
              AND estado = 'confirmada'
              AND inicio > CURRENT_TIMESTAMP
            RETURNING id
            """,
            (reserva_id, cliente_id),
        ).fetchone()

    if reserva is None:
        raise HTTPException(status_code=404, detail="Turno no disponible para cancelar")

    return {"id": reserva[0], "estado": "cancelada"}

@app.post("/barberos/login")
def iniciar_sesion_barbero(datos: DatosLogin):
    with conectar_db() as conexion:
        cuenta = conexion.execute(
            """
            SELECT barbero_id, clave_hash
            FROM cuentas_barberos
            WHERE email = %s
            """,
            (datos.email.lower(),),
        ).fetchone()

    clave_hash = cuenta[1] if cuenta else hash_clave_ficticia
    clave_valida = hash_claves.verify(datos.clave, clave_hash)

    if cuenta is None or not clave_valida:
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos")

    token = jwt.encode(
        {
            "sub": f"barbero:{cuenta[0]}",
            "exp": datetime.now(timezone.utc) + timedelta(minutes=60),
        },
        os.environ["JWT_SECRET"],
        algorithm="HS256",
    )
    return {"access_token": token, "token_type": "bearer"}


def obtener_barbero_id(
    credenciales: HTTPAuthorizationCredentials | None = Depends(autenticacion),
) -> int:
    error = HTTPException(
        status_code=401,
        detail="Iniciá sesión como barbero",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credenciales is None:
        raise error

    try:
        datos = jwt.decode(
            credenciales.credentials,
            os.environ["JWT_SECRET"],
            algorithms=["HS256"],
            options={"require": ["sub", "exp"]},
        )
        perfil, separador, barbero_id = datos["sub"].partition(":")
        if perfil != "barbero" or not separador:
            raise error

        return int(barbero_id)
    except (jwt.InvalidTokenError, ValueError):
        raise error from None


@app.get("/barberos/mi-agenda")
def consultar_mi_agenda(
    fecha: date,
    barbero_id: int = Depends(obtener_barbero_id),
):
    inicio_del_dia = datetime.combine(fecha, time.min, tzinfo=ZONA_BARBERIA)
    fin_del_dia = inicio_del_dia + timedelta(days=1)

    with conectar_db() as conexion:
        turnos = conexion.execute(
            """
            SELECT reservas.id, reservas.inicio, clientes.nombre
            FROM reservas
            LEFT JOIN clientes ON clientes.id = reservas.cliente_id
            WHERE reservas.barbero_id = %s
              AND reservas.estado = 'confirmada'
              AND reservas.inicio >= %s
              AND reservas.inicio < %s
            ORDER BY reservas.inicio
            """,
            (barbero_id, inicio_del_dia, fin_del_dia),
        ).fetchall()

    return [
        {
            "id": turno_id,
            "inicio": inicio.astimezone(ZONA_BARBERIA),
            "cliente": nombre,
        }
        for turno_id, inicio, nombre in turnos
    ]