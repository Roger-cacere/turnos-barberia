CREATE TABLE IF NOT EXISTS cuentas_barberos (
    barbero_id integer PRIMARY KEY REFERENCES barberos (id),
    email text NOT NULL UNIQUE,
    clave_hash text NOT NULL
);