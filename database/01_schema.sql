-- 1. Catálogo de escuelas
CREATE TABLE escuelas (
    id_escuela INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    clave_trabajo VARCHAR(20) NOT NULL UNIQUE,
    direccion VARCHAR(255) NULL
);

-- 2. Catálogo de ciclos escolares
CREATE TABLE ciclos_escolares (
    id_ciclo INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(20) NOT NULL UNIQUE, -- Ej: '2026-2027'
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT chk_fechas_ciclo CHECK (fecha_fin > fecha_inicio)
);

-- 3. Catálogo único de profesores (titulares y de clases especiales)
CREATE TABLE profes (
    id_profe INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido VARCHAR(100) NOT NULL,
    usuario VARCHAR(100) NOT NULL,
    password VARCHAR(100) NOT NULL
);

-- 4. Catálogo de materias (regulares y especiales)
CREATE TABLE materias (
    id_materia INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    tipo VARCHAR(15) NOT NULL DEFAULT 'Regular',
    CONSTRAINT chk_materia_tipo CHECK (tipo IN ('Regular', 'Especial')),
    CONSTRAINT uq_materia_tipo UNIQUE (nombre, tipo)
);

-- 5. Grupos por escuela y ciclo escolar
CREATE TABLE grupos (
    id_grupo INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_escuela INT NOT NULL,
    id_ciclo INT NOT NULL,
    id_profe_titular INT NOT NULL,
    grado SMALLINT NOT NULL,
    seccion VARCHAR(10) NOT NULL, -- Ej: 'A', 'B'
    CONSTRAINT fk_grupo_escuela FOREIGN KEY (id_escuela) REFERENCES escuelas(id_escuela),
    CONSTRAINT fk_grupo_ciclo FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo),
    CONSTRAINT fk_grupo_profe_titular FOREIGN KEY (id_profe_titular) REFERENCES profes(id_profe),
    CONSTRAINT chk_grupo_grado CHECK (grado > 0),
    CONSTRAINT uq_grupo_ciclo UNIQUE (id_escuela, id_ciclo, grado, seccion)
);

-- 6. Catálogo de alumnos
CREATE TABLE alumnos (
    id_alumno INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellido_paterno VARCHAR(100) NOT NULL,
    apellido_materno VARCHAR(100) NULL,
    contacto_uno VARCHAR(20) NOT NULL,
    nombre_contacto_uno VARCHAR(150) NOT NULL,
    contacto_dos VARCHAR(20) NULL,
    nombre_contacto_dos VARCHAR(150) NULL
);

-- 7. Historial de inscripciones (relaciona alumno con grupo por ciclo)
CREATE TABLE inscripciones (
    id_inscripcion INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_alumno INT NOT NULL,
    id_grupo INT NOT NULL,
    estatus VARCHAR(15) NOT NULL DEFAULT 'Activo',
    fecha_inscripcion DATE NOT NULL DEFAULT CURRENT_DATE,
    CONSTRAINT fk_inscripcion_alumno FOREIGN KEY (id_alumno) REFERENCES alumnos(id_alumno),
    CONSTRAINT fk_inscripcion_grupo FOREIGN KEY (id_grupo) REFERENCES grupos(id_grupo),
    CONSTRAINT chk_inscripcion_estatus CHECK (estatus IN ('Activo', 'Baja', 'Egresado')),
    CONSTRAINT uq_alumno_grupo UNIQUE (id_alumno, id_grupo)
);

-- 8. Asignación de materias y docentes a cada grupo
CREATE TABLE grupo_materias (
    id_asignacion INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_grupo INT NOT NULL,
    id_materia INT NOT NULL,
    id_profe INT NOT NULL,
    CONSTRAINT fk_gm_grupo FOREIGN KEY (id_grupo) REFERENCES grupos(id_grupo),
    CONSTRAINT fk_gm_materia FOREIGN KEY (id_materia) REFERENCES materias(id_materia),
    CONSTRAINT fk_gm_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe),
    CONSTRAINT uq_grupo_materia UNIQUE (id_grupo, id_materia)
);

-- 9. Periodos de evaluación por ciclo (Trimestres, Bimestres o Parciales)
CREATE TABLE periodos (
    id_periodo INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_ciclo INT NOT NULL,
    nombre VARCHAR(50) NOT NULL, -- Ej: 'Trimestre 1', 'Trimestre 2'
    CONSTRAINT fk_periodo_ciclo FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo),
    CONSTRAINT uq_periodo_ciclo UNIQUE (id_ciclo, nombre)
);

-- 10. Actividades evaluables dentro de cada materia y trimestre
CREATE TABLE actividades (
    id_actividad INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_asignacion INT NOT NULL,
    id_periodo INT NOT NULL,
    nombre VARCHAR(120) NOT NULL, -- Ej: 'Examen Parcial', 'Proyecto Final'
    porcentaje NUMERIC(5, 2) NOT NULL DEFAULT 100.00, -- Peso dentro del trimestre
    fecha_entrega DATE NULL,
    CONSTRAINT fk_act_asignacion FOREIGN KEY (id_asignacion) REFERENCES grupo_materias(id_asignacion),
    CONSTRAINT fk_act_periodo FOREIGN KEY (id_periodo) REFERENCES periodos(id_periodo),
    CONSTRAINT chk_act_porcentaje CHECK (porcentaje > 0 AND porcentaje <= 100)
);

-- 11. Registro de calificaciones por alumno y actividad
CREATE TABLE calificaciones_actividades (
    id_nota INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_actividad INT NOT NULL,
    id_alumno INT NOT NULL,
    calificacion NUMERIC(5, 2) NOT NULL,
    observaciones VARCHAR(255) NULL,
    fecha_registro TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_nota_actividad FOREIGN KEY (id_actividad) REFERENCES actividades(id_actividad) ON DELETE CASCADE,
    CONSTRAINT fk_nota_alumno FOREIGN KEY (id_alumno) REFERENCES alumnos(id_alumno),
    CONSTRAINT uq_actividad_alumno UNIQUE (id_actividad, id_alumno),
    CONSTRAINT chk_nota_rango CHECK (calificacion >= 0 AND calificacion <= 100)
);


-- ============================================================================
-- BLOQUE DE MODIFICACIONES (ALTER) Y TABLAS COMPLEMENTARIAS
-- Ejecuta SOLO desde esta línea hacia abajo en DBeaver si ya creaste
-- las 11 tablas anteriores. Es seguro volver a ejecutarlo (idempotente).
-- Incluye aislamiento privado por profesor (cada maestro ve solo sus datos).
-- ============================================================================

-- A. Mejoras a tablas existentes y aislamiento privado por profesor

-- 1) escuelas: cada maestro administra sus propias escuelas sin chocar por clave_trabajo
ALTER TABLE escuelas
    ADD COLUMN IF NOT EXISTS id_profe_creador INT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_escuela_profe_creador'
    ) THEN
        ALTER TABLE escuelas
            ADD CONSTRAINT fk_escuela_profe_creador
            FOREIGN KEY (id_profe_creador) REFERENCES profes(id_profe) ON DELETE CASCADE;
    END IF;
END $$;

ALTER TABLE escuelas DROP CONSTRAINT IF EXISTS escuelas_clave_trabajo_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_escuela_profe_clave
    ON escuelas (id_profe_creador, clave_trabajo);

-- 2) ciclos_escolares: cada maestro define sus propios ciclos y trimestres sin chocar
ALTER TABLE ciclos_escolares
    ADD COLUMN IF NOT EXISTS id_profe INT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_ciclo_profe'
    ) THEN
        ALTER TABLE ciclos_escolares
            ADD CONSTRAINT fk_ciclo_profe
            FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE;
    END IF;
END $$;

ALTER TABLE ciclos_escolares DROP CONSTRAINT IF EXISTS ciclos_escolares_nombre_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_ciclo_profe_nombre
    ON ciclos_escolares (id_profe, nombre);

-- 3) profes: ampliar password para hashes seguros (scrypt/argon2), usuario único y campos de cuenta
ALTER TABLE profes
    ALTER COLUMN password TYPE TEXT;

ALTER TABLE profes
    ADD COLUMN IF NOT EXISTS correo VARCHAR(150) NULL,
    ADD COLUMN IF NOT EXISTS rol VARCHAR(20) NOT NULL DEFAULT 'Docente',
    ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS uq_profes_usuario
    ON profes (LOWER(usuario));

CREATE UNIQUE INDEX IF NOT EXISTS uq_profes_correo
    ON profes (LOWER(correo))
    WHERE correo IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_profe_rol'
    ) THEN
        ALTER TABLE profes
            ADD CONSTRAINT chk_profe_rol CHECK (rol IN ('Docente', 'Admin'));
    END IF;
END $$;

-- 4) materias: cada maestro tiene su propio catálogo de materias
ALTER TABLE materias
    ADD COLUMN IF NOT EXISTS id_profe INT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_materia_profe'
    ) THEN
        ALTER TABLE materias
            ADD CONSTRAINT fk_materia_profe
            FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE;
    END IF;
END $$;

ALTER TABLE materias DROP CONSTRAINT IF EXISTS uq_materia_tipo;
CREATE UNIQUE INDEX IF NOT EXISTS uq_materia_profe_tipo
    ON materias (id_profe, nombre, tipo);

-- 5) grupos: agregar turno (Matutino / Vespertino / Completo / Nocturno)
ALTER TABLE grupos
    ADD COLUMN IF NOT EXISTS turno VARCHAR(20) NOT NULL DEFAULT 'Matutino';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_grupo_turno'
    ) THEN
        ALTER TABLE grupos
            ADD CONSTRAINT chk_grupo_turno
            CHECK (turno IN ('Matutino', 'Vespertino', 'Completo', 'Nocturno'));
    END IF;
END $$;

ALTER TABLE grupos DROP CONSTRAINT IF EXISTS uq_grupo_ciclo;
ALTER TABLE grupos
    ADD CONSTRAINT uq_grupo_ciclo UNIQUE (id_escuela, id_ciclo, grado, seccion, turno);

-- 6) alumnos: vínculo al maestro dueño y contactos opcionales para alta rápida
ALTER TABLE alumnos
    ADD COLUMN IF NOT EXISTS id_profe INT NULL,
    ALTER COLUMN contacto_uno DROP NOT NULL,
    ALTER COLUMN nombre_contacto_uno DROP NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_alumno_profe'
    ) THEN
        ALTER TABLE alumnos
            ADD CONSTRAINT fk_alumno_profe
            FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE;
    END IF;
END $$;

-- 7) inscripciones: número de lista por grupo
ALTER TABLE inscripciones
    ADD COLUMN IF NOT EXISTS numero_lista SMALLINT NULL;

-- 8) periodos (trimestres): orden, fechas de inicio/fin y bandera de periodo activo
ALTER TABLE periodos
    ADD COLUMN IF NOT EXISTS orden SMALLINT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS fecha_inicio DATE NULL,
    ADD COLUMN IF NOT EXISTS fecha_fin DATE NULL,
    ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT FALSE;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_periodo_fechas'
    ) THEN
        ALTER TABLE periodos
            ADD CONSTRAINT chk_periodo_fechas
            CHECK (fecha_inicio IS NULL OR fecha_fin IS NULL OR fecha_fin >= fecha_inicio);
    END IF;
END $$;

-- 9) actividades: descripción, fecha programada para calendario y escala máxima
ALTER TABLE actividades
    ADD COLUMN IF NOT EXISTS descripcion TEXT NULL,
    ADD COLUMN IF NOT EXISTS fecha_programada DATE NULL,
    ADD COLUMN IF NOT EXISTS calificacion_maxima NUMERIC(5, 2) NOT NULL DEFAULT 10.00;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_act_calif_max'
    ) THEN
        ALTER TABLE actividades
            ADD CONSTRAINT chk_act_calif_max CHECK (calificacion_maxima > 0);
    END IF;
END $$;

-- 10) calificaciones_actividades: estatus (para diferenciar pendiente/justificada de un 0)
ALTER TABLE calificaciones_actividades
    ALTER COLUMN calificacion DROP NOT NULL;

ALTER TABLE calificaciones_actividades
    ADD COLUMN IF NOT EXISTS estatus VARCHAR(15) NOT NULL DEFAULT 'Calificada';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_nota_estatus'
    ) THEN
        ALTER TABLE calificaciones_actividades
            ADD CONSTRAINT chk_nota_estatus
            CHECK (estatus IN ('Calificada', 'Pendiente', 'NoEntrego', 'Justificada'));
    END IF;
END $$;

-- ============================================================================
-- B. Tablas complementarias (Personalización visual y Calendario modificable)
-- ============================================================================

-- 12. Preferencias visuales del profesor (colores, iconos, tema y diseño de vistas)
CREATE TABLE IF NOT EXISTS profe_preferencias (
    id_profe                INT PRIMARY KEY,
    tema                    VARCHAR(20) NOT NULL DEFAULT 'light',
    color_acento            VARCHAR(20) NOT NULL DEFAULT '#4F46E5',
    tinte_fondo             VARCHAR(20) NOT NULL DEFAULT 'slate',
    modo_color_iconos       VARCHAR(20) NOT NULL DEFAULT 'custom',
    vista_menu              VARCHAR(20) NOT NULL DEFAULT 'grid',
    borde_tarjetas          VARCHAR(20) NOT NULL DEFAULT 'rounded',
    personalizacion_modulos JSONB NOT NULL DEFAULT '{}'::jsonb,
    fecha_actualizacion     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_pref_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT chk_pref_tema CHECK (tema IN ('light', 'dark', 'system')),
    CONSTRAINT chk_pref_iconos CHECK (modo_color_iconos IN ('accent', 'custom', 'monochrome')),
    CONSTRAINT chk_pref_vista CHECK (vista_menu IN ('grid', 'list', 'compact')),
    CONSTRAINT chk_pref_borde CHECK (borde_tarjetas IN ('sharp', 'rounded', 'pill'))
);

-- 13. Reglas base del calendario escolar por profesor
CREATE TABLE IF NOT EXISTS calendario_configuracion (
    id_profe                     INT PRIMARY KEY,
    actividades_por_dia_default  SMALLINT NOT NULL DEFAULT 3,
    dias_laborables              SMALLINT[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5]::SMALLINT[],
    inicio_semana                SMALLINT NOT NULL DEFAULT 1,
    fecha_actualizacion          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_cal_cfg_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT chk_cal_act_default CHECK (actividades_por_dia_default >= 0),
    CONSTRAINT chk_cal_inicio_semana CHECK (inicio_semana IN (0, 1))
);

-- 14. Días modificados en el calendario (asuetos, días libres, CTE o más/menos actividades por día)
CREATE TABLE IF NOT EXISTS calendario_dias (
    id_dia              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_profe            INT NOT NULL,
    id_ciclo            INT NULL,
    id_escuela          INT NULL,
    fecha               DATE NOT NULL,
    tipo_dia            VARCHAR(20) NOT NULL DEFAULT 'Normal',
    titulo              VARCHAR(150) NULL,
    notas               TEXT NULL,
    limite_actividades  SMALLINT NULL,
    color               VARCHAR(20) NULL,
    CONSTRAINT fk_cal_dia_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT fk_cal_dia_ciclo FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE SET NULL,
    CONSTRAINT fk_cal_dia_escuela FOREIGN KEY (id_escuela) REFERENCES escuelas(id_escuela) ON DELETE CASCADE,
    CONSTRAINT chk_cal_tipo_dia CHECK (tipo_dia IN ('Normal', 'Asueto', 'DiaLibre', 'CTE', 'Examen', 'Especial')),
    CONSTRAINT chk_cal_limite CHECK (limite_actividades IS NULL OR limite_actividades >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_calendario_dia_escuela
    ON calendario_dias (id_profe, id_escuela, fecha)
    WHERE id_escuela IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_calendario_dia_global
    ON calendario_dias (id_profe, fecha)
    WHERE id_escuela IS NULL;

-- ============================================================================
-- C. Índices de rendimiento en llaves foráneas frecuentes
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_escuelas_profe ON escuelas (id_profe_creador);
CREATE INDEX IF NOT EXISTS idx_ciclos_profe ON ciclos_escolares (id_profe);
CREATE INDEX IF NOT EXISTS idx_materias_profe ON materias (id_profe);
CREATE INDEX IF NOT EXISTS idx_alumnos_profe ON alumnos (id_profe);
CREATE INDEX IF NOT EXISTS idx_grupos_profe_titular ON grupos (id_profe_titular);
CREATE INDEX IF NOT EXISTS idx_grupos_escuela_ciclo ON grupos (id_escuela, id_ciclo);
CREATE INDEX IF NOT EXISTS idx_inscripciones_grupo ON inscripciones (id_grupo);
CREATE INDEX IF NOT EXISTS idx_grupo_materias_profe ON grupo_materias (id_profe);
CREATE INDEX IF NOT EXISTS idx_actividades_asig_periodo ON actividades (id_asignacion, id_periodo);
CREATE INDEX IF NOT EXISTS idx_actividades_fecha_prog ON actividades (fecha_programada);
CREATE INDEX IF NOT EXISTS idx_calif_alumno ON calificaciones_actividades (id_alumno);
CREATE INDEX IF NOT EXISTS idx_calendario_dias_profe_fecha ON calendario_dias (id_profe, fecha);


-- ============================================================================
-- BLOQUE 2 DE MODIFICACIONES: CIERRE DE TRIMESTRE Y MÓDULO SisAT
-- Ejecuta SOLO desde esta línea hacia abajo en DBeaver. Es idempotente.
-- ============================================================================

-- 15. Evaluación integral de cierre de trimestre (Conducta, Participación, Asistencia, Examen, Trabajos)
CREATE TABLE IF NOT EXISTS evaluaciones_trimestre (
    id_evaluacion        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_profe             INT NOT NULL,
    id_grupo             INT NOT NULL,
    id_periodo           INT NOT NULL,
    id_alumno            INT NOT NULL,
    conducta             NUMERIC(5, 2) NULL,
    participacion        NUMERIC(5, 2) NULL,
    asistencia           NUMERIC(5, 2) NULL,
    examen               NUMERIC(5, 2) NULL,
    trabajos             NUMERIC(5, 2) NULL,
    promedio_general     NUMERIC(5, 2) NULL,
    observaciones        TEXT NULL,
    fecha_actualizacion  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_eval_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT fk_eval_grupo FOREIGN KEY (id_grupo) REFERENCES grupos(id_grupo) ON DELETE CASCADE,
    CONSTRAINT fk_eval_periodo FOREIGN KEY (id_periodo) REFERENCES periodos(id_periodo) ON DELETE CASCADE,
    CONSTRAINT fk_eval_alumno FOREIGN KEY (id_alumno) REFERENCES alumnos(id_alumno) ON DELETE CASCADE,
    CONSTRAINT uq_eval_grupo_periodo_alumno UNIQUE (id_grupo, id_periodo, id_alumno),
    CONSTRAINT chk_eval_conducta CHECK (conducta IS NULL OR (conducta >= 0 AND conducta <= 10)),
    CONSTRAINT chk_eval_participacion CHECK (participacion IS NULL OR (participacion >= 0 AND participacion <= 10)),
    CONSTRAINT chk_eval_asistencia CHECK (asistencia IS NULL OR (asistencia >= 0 AND asistencia <= 10)),
    CONSTRAINT chk_eval_examen CHECK (examen IS NULL OR (examen >= 0 AND examen <= 10)),
    CONSTRAINT chk_eval_trabajos CHECK (trabajos IS NULL OR (trabajos >= 0 AND trabajos <= 10)),
    CONSTRAINT chk_eval_promedio CHECK (promedio_general IS NULL OR (promedio_general >= 0 AND promedio_general <= 10))
);

-- 16. Resultados de SisAT por alumno y momento (Diagnóstico, 1ra Aplicación, 2da Aplicación)
CREATE TABLE IF NOT EXISTS sisat_resultados (
    id_sisat             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_profe             INT NOT NULL,
    id_grupo             INT NOT NULL,
    id_ciclo             INT NOT NULL,
    id_alumno            INT NOT NULL,
    momento              VARCHAR(20) NOT NULL,
    lectura              NUMERIC(5, 2) NULL,
    produccion_textos    NUMERIC(5, 2) NULL,
    calculo_mental       NUMERIC(5, 2) NULL,
    observaciones        TEXT NULL,
    fecha_actualizacion  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_sisat_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT fk_sisat_grupo FOREIGN KEY (id_grupo) REFERENCES grupos(id_grupo) ON DELETE CASCADE,
    CONSTRAINT fk_sisat_ciclo FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE CASCADE,
    CONSTRAINT fk_sisat_alumno FOREIGN KEY (id_alumno) REFERENCES alumnos(id_alumno) ON DELETE CASCADE,
    CONSTRAINT chk_sisat_momento CHECK (momento IN ('Diagnostico', 'Aplicacion1', 'Aplicacion2')),
    CONSTRAINT chk_sisat_lectura CHECK (lectura IS NULL OR (lectura >= 0 AND lectura <= 10)),
    CONSTRAINT chk_sisat_prod CHECK (produccion_textos IS NULL OR (produccion_textos >= 0 AND produccion_textos <= 10)),
    CONSTRAINT chk_sisat_calc CHECK (calculo_mental IS NULL OR (calculo_mental >= 0 AND calculo_mental <= 10)),
    CONSTRAINT uq_sisat_grupo_ciclo_alumno_momento UNIQUE (id_grupo, id_ciclo, id_alumno, momento)
);

-- 17. Análisis FODA por grupo, ciclo y momento de SisAT
CREATE TABLE IF NOT EXISTS sisat_foda (
    id_foda              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_profe             INT NOT NULL,
    id_grupo             INT NOT NULL,
    id_ciclo             INT NOT NULL,
    momento              VARCHAR(20) NOT NULL,
    fortalezas           TEXT NOT NULL DEFAULT '',
    oportunidades        TEXT NOT NULL DEFAULT '',
    debilidades          TEXT NOT NULL DEFAULT '',
    amenazas             TEXT NOT NULL DEFAULT '',
    fecha_actualizacion  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_foda_profe FOREIGN KEY (id_profe) REFERENCES profes(id_profe) ON DELETE CASCADE,
    CONSTRAINT fk_foda_grupo FOREIGN KEY (id_grupo) REFERENCES grupos(id_grupo) ON DELETE CASCADE,
    CONSTRAINT fk_foda_ciclo FOREIGN KEY (id_ciclo) REFERENCES ciclos_escolares(id_ciclo) ON DELETE CASCADE,
    CONSTRAINT chk_foda_momento CHECK (momento IN ('Diagnostico', 'Aplicacion1', 'Aplicacion2')),
    CONSTRAINT uq_foda_grupo_ciclo_momento UNIQUE (id_grupo, id_ciclo, momento)
);

CREATE INDEX IF NOT EXISTS idx_eval_trim_grupo_periodo ON evaluaciones_trimestre (id_profe, id_grupo, id_periodo);
CREATE INDEX IF NOT EXISTS idx_sisat_res_grupo_ciclo ON sisat_resultados (id_profe, id_grupo, id_ciclo, momento);
CREATE INDEX IF NOT EXISTS idx_sisat_foda_grupo_ciclo ON sisat_foda (id_profe, id_grupo, id_ciclo);
