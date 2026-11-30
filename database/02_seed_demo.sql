-- ============================================================================
-- BitaFácil — Datos Ficticios de Prueba para Desarrollo Local (DBeaver)
-- Compatible con tu esquema en español con espacio privado por profesor
-- Nota: Ejecuta este script SOLO en local, después de crear tu primera cuenta
-- de profesor desde /login.
-- ============================================================================

DO $$
DECLARE
    v_id_profe      INT;
    v_id_escuela    INT;
    v_id_ciclo      INT;
    v_id_mat_mat    INT;
    v_id_mat_esp    INT;
    v_id_grupo      INT;
    v_id_al_1       INT;
    v_id_al_2       INT;
    v_id_al_3       INT;
    v_id_asig_mat   INT;
    v_id_periodo_1  INT;
    v_id_act_1      INT;
    v_id_act_2      INT;
BEGIN
    SELECT id_profe INTO v_id_profe FROM profes ORDER BY id_profe ASC LIMIT 1;

    IF v_id_profe IS NULL THEN
        RAISE NOTICE 'No hay profesores en la tabla profes todavía. Regístrate en /login primero y vuelve a ejecutar este script.';
        RETURN;
    END IF;

    -- 1. Escuela de ejemplo (privada del profesor)
    INSERT INTO escuelas (nombre, clave_trabajo, direccion, id_profe_creador)
    VALUES ('Escuela Primaria Benito Juárez', '09DPR1234A', 'Av. Educación #120', v_id_profe)
    ON CONFLICT (id_profe_creador, clave_trabajo) DO UPDATE SET nombre = EXCLUDED.nombre
    RETURNING id_escuela INTO v_id_escuela;

    -- 2. Ciclo escolar (privado del profesor)
    INSERT INTO ciclos_escolares (nombre, fecha_inicio, fecha_fin, activo, id_profe)
    VALUES ('2026-2027', '2026-08-24', '2027-07-09', TRUE, v_id_profe)
    ON CONFLICT (id_profe, nombre) DO UPDATE SET activo = TRUE
    RETURNING id_ciclo INTO v_id_ciclo;

    -- 3. Trimestres
    INSERT INTO periodos (id_ciclo, nombre, orden, fecha_inicio, fecha_fin, activo)
    VALUES (v_id_ciclo, 'Trimestre 1', 1, '2026-08-24', '2026-11-27', TRUE)
    ON CONFLICT (id_ciclo, nombre) DO UPDATE SET activo = TRUE
    RETURNING id_periodo INTO v_id_periodo_1;

    INSERT INTO periodos (id_ciclo, nombre, orden, fecha_inicio, fecha_fin, activo)
    VALUES
        (v_id_ciclo, 'Trimestre 2', 2, '2026-11-30', '2027-03-19', FALSE),
        (v_id_ciclo, 'Trimestre 3', 3, '2027-03-22', '2027-07-09', FALSE)
    ON CONFLICT (id_ciclo, nombre) DO NOTHING;

    -- 4. Materias (privadas del profesor)
    INSERT INTO materias (nombre, tipo, id_profe)
    VALUES ('Matemáticas', 'Regular', v_id_profe)
    ON CONFLICT (id_profe, nombre, tipo) DO UPDATE SET nombre = EXCLUDED.nombre
    RETURNING id_materia INTO v_id_mat_mat;

    INSERT INTO materias (nombre, tipo, id_profe)
    VALUES ('Español', 'Regular', v_id_profe)
    ON CONFLICT (id_profe, nombre, tipo) DO UPDATE SET nombre = EXCLUDED.nombre
    RETURNING id_materia INTO v_id_mat_esp;

    -- 5. Grupo 5° A Matutino
    INSERT INTO grupos (id_escuela, id_ciclo, id_profe_titular, grado, seccion, turno)
    VALUES (v_id_escuela, v_id_ciclo, v_id_profe, 5, 'A', 'Matutino')
    ON CONFLICT (id_escuela, id_ciclo, grado, seccion, turno) DO UPDATE SET id_profe_titular = EXCLUDED.id_profe_titular
    RETURNING id_grupo INTO v_id_grupo;

    -- 6. Alumnos ficticios (privados del profesor) e inscripciones
    INSERT INTO alumnos (id_profe, nombre, apellido_paterno, apellido_materno, contacto_uno, nombre_contacto_uno)
    VALUES (v_id_profe, 'Sofía', 'Ramírez', 'López', '5512345678', 'María López')
    RETURNING id_alumno INTO v_id_al_1;

    INSERT INTO alumnos (id_profe, nombre, apellido_paterno, apellido_materno, contacto_uno, nombre_contacto_uno)
    VALUES (v_id_profe, 'Mateo', 'Hernández', 'Cruz', '5587654321', 'Carlos Hernández')
    RETURNING id_alumno INTO v_id_al_2;

    INSERT INTO alumnos (id_profe, nombre, apellido_paterno, apellido_materno, contacto_uno, nombre_contacto_uno)
    VALUES (v_id_profe, 'Valentina', 'García', 'Morales', '5599887766', 'Ana Morales')
    RETURNING id_alumno INTO v_id_al_3;

    INSERT INTO inscripciones (id_alumno, id_grupo, estatus, numero_lista)
    VALUES
        (v_id_al_1, v_id_grupo, 'Activo', 1),
        (v_id_al_2, v_id_grupo, 'Activo', 2),
        (v_id_al_3, v_id_grupo, 'Activo', 3)
    ON CONFLICT (id_alumno, id_grupo) DO NOTHING;

    -- 7. Asignación de materias al grupo
    INSERT INTO grupo_materias (id_grupo, id_materia, id_profe)
    VALUES (v_id_grupo, v_id_mat_mat, v_id_profe)
    ON CONFLICT (id_grupo, id_materia) DO UPDATE SET id_profe = EXCLUDED.id_profe
    RETURNING id_asignacion INTO v_id_asig_mat;

    INSERT INTO grupo_materias (id_grupo, id_materia, id_profe)
    VALUES (v_id_grupo, v_id_mat_esp, v_id_profe)
    ON CONFLICT (id_grupo, id_materia) DO NOTHING;

    -- 8. Actividades dinámicas de ejemplo
    INSERT INTO actividades (id_asignacion, id_periodo, nombre, descripcion, porcentaje, fecha_programada, fecha_entrega, calificacion_maxima)
    VALUES (v_id_asig_mat, v_id_periodo_1, 'Ejercicios de fracciones', 'Práctica en cuaderno', 40.00, '2026-09-10', '2026-09-11', 10.00)
    RETURNING id_actividad INTO v_id_act_1;

    INSERT INTO actividades (id_asignacion, id_periodo, nombre, descripcion, porcentaje, fecha_programada, fecha_entrega, calificacion_maxima)
    VALUES (v_id_asig_mat, v_id_periodo_1, 'Proyecto de geometría', 'Maqueta de cuerpos geométricos', 60.00, '2026-09-22', '2026-09-25', 10.00)
    RETURNING id_actividad INTO v_id_act_2;

    -- 9. Calificaciones
    INSERT INTO calificaciones_actividades (id_actividad, id_alumno, calificacion, estatus)
    VALUES
        (v_id_act_1, v_id_al_1, 9.5, 'Calificada'),
        (v_id_act_1, v_id_al_2, 8.0, 'Calificada'),
        (v_id_act_1, v_id_al_3, 10.0, 'Calificada'),
        (v_id_act_2, v_id_al_1, 9.0, 'Calificada'),
        (v_id_act_2, v_id_al_2, 8.5, 'Calificada'),
        (v_id_act_2, v_id_al_3, 9.5, 'Calificada')
    ON CONFLICT (id_actividad, id_alumno) DO NOTHING;

    -- 10. Calendario base y días especiales de ejemplo
    INSERT INTO calendario_configuracion (id_profe, actividades_por_dia_default, dias_laborables)
    VALUES (v_id_profe, 3, ARRAY[1, 2, 3, 4, 5]::SMALLINT[])
    ON CONFLICT (id_profe) DO NOTHING;

    INSERT INTO calendario_dias (id_profe, id_ciclo, id_escuela, fecha, tipo_dia, titulo, limite_actividades, color)
    VALUES
        (v_id_profe, v_id_ciclo, v_id_escuela, '2026-09-16', 'Asueto', 'Día de la Independencia', 0, '#EF4444'),
        (v_id_profe, v_id_ciclo, v_id_escuela, '2026-09-25', 'CTE', 'Consejo Técnico Escolar', 0, '#F59E0B'),
        (v_id_profe, v_id_ciclo, v_id_escuela, '2026-10-09', 'Especial', 'Jornada intensiva de repaso', 5, '#8B5CF6')
    ON CONFLICT DO NOTHING;

    RAISE NOTICE 'Datos ficticios de BitaFácil insertados para id_profe = %.', v_id_profe;
END $$;
