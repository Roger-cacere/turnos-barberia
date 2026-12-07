BEGIN;

CREATE TABLE barberos (
    id integer PRIMARY KEY,
    nombre text NOT NULL
);

INSERT INTO barberos (id, nombre)
VALUES (1, 'Nico'), (2, 'Mati'), (3, 'Leo');

CREATE TABLE reservas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    barbero_id integer NOT NULL REFERENCES barberos (id),
    inicio timestamptz NOT NULL,
    estado text NOT NULL DEFAULT 'confirmada',
    CHECK (estado IN ('confirmada', 'cancelada'))
);

CREATE UNIQUE INDEX reservas_turno_confirmado
    ON reservas (barbero_id, inicio)
    WHERE estado = 'confirmada';

COMMIT;