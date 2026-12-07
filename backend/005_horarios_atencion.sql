BEGIN;

CREATE TABLE horarios_atencion (
    barbero_id integer NOT NULL REFERENCES barberos (id),
    dia smallint NOT NULL CHECK (dia BETWEEN 0 AND 6),
    desde time NOT NULL,
    hasta time NOT NULL,
    PRIMARY KEY (barbero_id, dia, desde),
    CHECK (desde < hasta)
);

-- Lunes = 0, viernes = 4, sábado = 5.
INSERT INTO horarios_atencion (barbero_id, dia, desde, hasta)
VALUES
    (1, 4, '15:00', '15:30'),
    (1, 4, '16:00', '17:00'),
    (1, 5, '10:00', '11:00'),
    (2, 4, '15:30', '16:30'),
    (3, 4, '16:30', '18:00'),
    (3, 5, '11:00', '12:00');

COMMIT;