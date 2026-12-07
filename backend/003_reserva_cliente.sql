ALTER TABLE reservas
    ADD COLUMN IF NOT EXISTS cliente_id bigint REFERENCES clientes (id);