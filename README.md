# BitaFácil

Software web modular para maestros diseñado para gestionar sus actividades diarias: calificaciones por materias y trimestres, calendario escolar modificable y personalización completa de colores, iconos y vistas.

## Stack Técnico
- **Frontend & Backend:** Next.js 15 (App Router) + TypeScript + Tailwind CSS (listo para **Vercel**)
- **Base de datos:** PostgreSQL (`BitaFacil`) en local mediante **DBeaver** → migración directa a **Supabase**
- **Iconos:** `lucide-react` con selector dinámico personalizable por módulo

---

## 1. Preparar la base de datos en DBeaver (Local)

1. Abre **DBeaver** y conéctate a tu servidor PostgreSQL local.
2. Verifica que existe la base de datos llamada `BitaFacil`.
3. Abre el script [`database/01_schema.sql`](database/01_schema.sql) en DBeaver y ejecútalo completo (o bloque por bloque del 0 al 6).
4. *(Opcional)* Después de crear tu primera cuenta docente desde `/login`, puedes ejecutar [`database/02_seed_demo.sql`](database/02_seed_demo.sql) para cargar datos ficticios de prueba.

---

## 2. Configurar variables de entorno

Copia `.env.example` como `.env.local` y coloca los datos de tu PostgreSQL local:

```env
DATABASE_URL="postgresql://postgres:TU_CONTRASENA@localhost:5432/BitaFacil"
AUTH_SECRET="una-clave-larga-y-segura-de-al-menos-32-caracteres"
```

---

## 3. Instalar dependencias y arrancar en local

> Requiere **Node.js 20 LTS** o superior.

```bash
npm install
npm run dev
```

Abre `http://localhost:3000` en tu navegador:
- Puedes crear tu cuenta real conectada a PostgreSQL (`BitaFacil`), o entrar en **Modo Demo** para probar el menú modular y la personalización visual antes de conectar la base de datos.

---

## 4. Migración a Supabase y despliegue en Vercel

1. Crea un proyecto en **Supabase** y abre su **SQL Editor**.
2. Pega y ejecuta el contenido de [`database/01_schema.sql`](database/01_schema.sql) (sin ejecutar `02_seed_demo.sql` para empezar limpio en producción).
3. Sube este repositorio a GitHub e impórtalo en **Vercel**.
4. En Vercel (*Settings → Environment Variables*) agrega:
   - `DATABASE_URL`: el Connection String PostgreSQL de tu proyecto en Supabase.
   - `DATABASE_SSL`: `true`
   - `AUTH_SECRET`: una clave aleatoria segura.
5. Despliega y ¡listo!
