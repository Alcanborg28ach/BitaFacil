-- ============================================================================
-- BitaFácil — Datos Ficticios de Prueba para Desarrollo Local (DBeaver)
-- Nota: No ejecutes este archivo en producción (Supabase), solo en tu entorno local.
--
-- Usuario demo creado:
--   Correo:     maestro@bitafacil.demo
--   Contraseña: (se registra desde la app o usa la cuenta creada desde /login)
-- ============================================================================

-- Este bloque crea datos escolares de ejemplo vinculados al primer usuario registrado
-- en la tabla public.users. Regístrate primero desde la web de BitaFácil y luego
-- ejecuta este script en DBeaver para poblar datos imaginarios.

DO $$
DECLARE
    v_user_id       UUID;
    v_school_id     UUID;
    v_group_1a      UUID;
    v_subject_mat   UUID;
    v_subject_esp   UUID;
    v_period_1      UUID;
    v_period_2      UUID;
    v_period_3      UUID;
    v_student_1     UUID;
    v_student_2     UUID;
    v_student_3     UUID;
    v_act_1         UUID;
    v_act_2         UUID;
BEGIN
    SELECT id INTO v_user_id FROM public.users ORDER BY created_at ASC LIMIT 1;

    IF v_user_id IS NULL THEN
        RAISE NOTICE 'No hay usuarios en public.users todavía. Registra una cuenta en BitaFácil primero y vuelve a ejecutar este script.';
        RETURN;
    END IF;

    -- 1. Escuela de ejemplo
    INSERT INTO public.schools (user_id, name, cct_code, school_year, color, is_default)
    VALUES (v_user_id, 'Escuela Primaria Benito Juárez', '09DPR1234A', '2026-2027', '#4F46E5', TRUE)
    RETURNING id INTO v_school_id;

    -- 2. Trimestres del ciclo escolar
    INSERT INTO public.academic_periods (school_id, user_id, name, period_number, start_date, end_date, weight_percentage, is_active)
    VALUES (v_school_id, v_user_id, 'Trimestre 1', 1, '2026-08-24', '2026-11-27', 33.33, TRUE)
    RETURNING id INTO v_period_1;

    INSERT INTO public.academic_periods (school_id, user_id, name, period_number, start_date, end_date, weight_percentage, is_active)
    VALUES (v_school_id, v_user_id, 'Trimestre 2', 2, '2026-11-30', '2027-03-19', 33.33, FALSE)
    RETURNING id INTO v_period_2;

    INSERT INTO public.academic_periods (school_id, user_id, name, period_number, start_date, end_date, weight_percentage, is_active)
    VALUES (v_school_id, v_user_id, 'Trimestre 3', 3, '2027-03-22', '2027-07-09', 33.34, FALSE)
    RETURNING id INTO v_period_3;

    -- 3. Grupo de ejemplo
    INSERT INTO public.groups (school_id, user_id, name, grade_level, section, shift, color, icon)
    VALUES (v_school_id, v_user_id, '5° A', '5° Primaria', 'A', 'matutino', '#0EA5E9', 'Users')
    RETURNING id INTO v_group_1a;

    -- 4. Alumnos ficticios
    INSERT INTO public.students (group_id, list_number, first_name, last_name)
    VALUES (v_group_1a, 1, 'Sofía', 'Ramírez López') RETURNING id INTO v_student_1;

    INSERT INTO public.students (group_id, list_number, first_name, last_name)
    VALUES (v_group_1a, 2, 'Mateo', 'Hernández Cruz') RETURNING id INTO v_student_2;

    INSERT INTO public.students (group_id, list_number, first_name, last_name)
    VALUES (v_group_1a, 3, 'Valentina', 'García Morales') RETURNING id INTO v_student_3;

    -- 5. Materias
    INSERT INTO public.subjects (group_id, user_id, name, short_name, color, icon, grading_scale_max, passing_grade)
    VALUES (v_group_1a, v_user_id, 'Matemáticas', 'MAT', '#4F46E5', 'Calculator', 10.00, 6.00)
    RETURNING id INTO v_subject_mat;

    INSERT INTO public.subjects (group_id, user_id, name, short_name, color, icon, grading_scale_max, passing_grade)
    VALUES (v_group_1a, v_user_id, 'Español', 'ESP', '#10B981', 'BookOpen', 10.00, 6.00)
    RETURNING id INTO v_subject_esp;

    -- 6. Actividades dinámicas de ejemplo
    INSERT INTO public.activities (subject_id, period_id, title, description, scheduled_date, due_date, max_score, weight, sort_order)
    VALUES (v_subject_mat, v_period_1, 'Ejercicios de fracciones', 'Hoja de práctica en clase', '2026-09-10', '2026-09-11', 10.00, 1.00, 1)
    RETURNING id INTO v_act_1;

    INSERT INTO public.activities (subject_id, period_id, title, description, scheduled_date, due_date, max_score, weight, sort_order)
    VALUES (v_subject_mat, v_period_1, 'Proyecto de geometría', 'Maqueta de cuerpos geométricos', '2026-09-22', '2026-09-25', 10.00, 2.00, 2)
    RETURNING id INTO v_act_2;

    -- 7. Calificaciones de ejemplo
    INSERT INTO public.grades (activity_id, student_id, score, status)
    VALUES
        (v_act_1, v_student_1, 9.5, 'graded'),
        (v_act_1, v_student_2, 8.0, 'graded'),
        (v_act_1, v_student_3, 10.0, 'graded'),
        (v_act_2, v_student_1, 9.0, 'graded'),
        (v_act_2, v_student_2, 8.5, 'graded'),
        (v_act_2, v_student_3, 9.5, 'graded');

    -- 8. Configuración inicial del calendario y días especiales de ejemplo
    INSERT INTO public.calendar_settings (user_id, default_activities_per_day, working_days)
    VALUES (v_user_id, 3, ARRAY[1, 2, 3, 4, 5]::SMALLINT[])
    ON CONFLICT (user_id) DO NOTHING;

    INSERT INTO public.calendar_day_configs (user_id, school_id, calendar_date, day_type, title, max_activities_override, color)
    VALUES
        (v_user_id, v_school_id, '2026-09-16', 'holiday', 'Día de la Independencia', 0, '#EF4444'),
        (v_user_id, v_school_id, '2026-09-25', 'cte', 'Consejo Técnico Escolar', 0, '#F59E0B'),
        (v_user_id, v_school_id, '2026-10-09', 'special', 'Jornada de repaso intensivo', 5, '#8B5CF6');

    RAISE NOTICE 'Datos ficticios de BitaFácil insertados correctamente para el usuario %.', v_user_id;
END $$;
