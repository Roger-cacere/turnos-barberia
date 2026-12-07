from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError

from main import conectar_db, hash_claves


def crear_cuenta():
    try:
        barbero_id = int(input("ID del barbero (1 Nico, 2 Mati, 3 Leo): "))
        email = TypeAdapter(EmailStr).validate_python(
            input("Correo: ").strip()
        ).lower()
    except (ValueError, ValidationError):
        print("Revisá el ID y el correo.")
        return

    if barbero_id not in (1, 2, 3):
        print("Elegí uno de los tres barberos.")
        return

    clave = getpass("Contraseña (8 a 15 caracteres): ")
    if not 8 <= len(clave) <= 15:
        print("La contraseña debe tener entre 8 y 15 caracteres.")
        return

    with conectar_db() as conexion:
        cuenta = conexion.execute(
            """
            INSERT INTO cuentas_barberos (barbero_id, email, clave_hash)
            VALUES (%s, %s, %s)
            ON CONFLICT DO NOTHING
            RETURNING barbero_id
            """,
            (barbero_id, email, hash_claves.hash(clave)),
        ).fetchone()

    if cuenta is None:
        print("Ese barbero o correo ya tiene una cuenta.")
        return

    print("Cuenta creada.")


if __name__ == "__main__":
    crear_cuenta()