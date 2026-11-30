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