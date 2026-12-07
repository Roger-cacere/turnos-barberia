CREATE TABLE IF NOT EXISTS horarios_por_fecha (
    barbero_id integer NOT NULL REFERENCES barberos (id),
    fecha date NOT NULL,
    desde time NOT NULL,
    hasta time NOT NULL,
    PRIMARY KEY (barbero_id, fecha, desde),
    CHECK (desde < hasta)
);