export interface Escuela {
  id_escuela: number;
  nombre: string;
  clave_trabajo: string;
  direccion: string | null;
}

export interface CicloEscolar {
  id_ciclo: number;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
  activo: boolean;
}

export interface Periodo {
  id_periodo: number;
  id_ciclo: number;
  nombre: string;
  orden: number;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  activo: boolean;
}

export interface Grupo {
  id_grupo: number;
  id_escuela: number;
  id_ciclo: number;
  grado: number;
  seccion: string;
  turno: "Matutino" | "Vespertino" | "Completo" | "Nocturno";
  escuela_nombre?: string;
  ciclo_nombre?: string;
  total_alumnos?: number;
}

export interface Materia {
  id_materia: number;
  nombre: string;
  tipo: "Regular" | "Especial";
}

export interface GrupoMateria {
  id_asignacion: number;
  id_grupo: number;
  id_materia: number;
  materia_nombre: string;
  materia_tipo: "Regular" | "Especial";
}

export interface AlumnoInscrito {
  id_inscripcion: number;
  id_alumno: number;
  id_grupo: number;
  numero_lista: number | null;
  estatus: "Activo" | "Baja" | "Egresado";
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string | null;
  contacto_uno: string | null;
  nombre_contacto_uno: string | null;
}

export interface Actividad {
  id_actividad: number;
  id_asignacion: number;
  id_periodo: number;
  nombre: string;
  descripcion: string | null;
  porcentaje: number;
  fecha_programada: string | null;
  fecha_entrega: string | null;
  calificacion_maxima: number;
}

export type EstatusNota = "Calificada" | "Pendiente" | "NoEntrego" | "Justificada";

export interface CalificacionNota {
  id_nota?: number;
  id_actividad: number;
  id_alumno: number;
  calificacion: number | null;
  estatus: EstatusNota;
  observaciones: string | null;
}

export interface GradesBootstrapData {
  escuelas: Escuela[];
  ciclos: CicloEscolar[];
  periodos: Periodo[];
  grupos: Grupo[];
  materias: Materia[];
  asignaciones: GrupoMateria[];
}

export interface ScoreMatrixData {
  alumnos: AlumnoInscrito[];
  actividades: Actividad[];
  notas: CalificacionNota[];
}
