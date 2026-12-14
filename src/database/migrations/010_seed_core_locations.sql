BEGIN;

INSERT INTO locations (name, city, state, latitude, longitude)
SELECT 'Latur', 'Latur', 'Maharashtra', NULL, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM locations
    WHERE LOWER(BTRIM(name)) = 'latur'
);

INSERT INTO locations (name, city, state, latitude, longitude)
SELECT 'Ausa', 'Ausa', 'Maharashtra', NULL, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM locations
    WHERE LOWER(BTRIM(name)) = 'ausa'
);

INSERT INTO locations (name, city, state, latitude, longitude)
SELECT 'Ujni', 'Ujni', 'Maharashtra', NULL, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM locations
    WHERE LOWER(BTRIM(name)) = 'ujni'
);

INSERT INTO locations (name, city, state, latitude, longitude)
SELECT 'Dharashiv', 'Dharashiv', 'Maharashtra', NULL, NULL
WHERE NOT EXISTS (
    SELECT 1 FROM locations
    WHERE LOWER(BTRIM(name)) IN ('dharashiv', 'osmanabad')
);

COMMIT;
