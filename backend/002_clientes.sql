CREATE TABLE clientes (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre text NOT NULL,
    email text NOT NULL UNIQUE,
    clave_hash text NOT NULL
);