# MY FIT GYM

Aplicación React/Vite para gestión de entrenamientos, con Supabase Auth, PostgreSQL, RLS y Edge Functions. El acceso privado requiere una cuenta real; sin configurar Supabase solo funciona la vista pública de visitante.

## Desarrollo

Requisitos: Node.js 20.19+ o 22.12+, npm y un proyecto Supabase.

```bash
npm install
npm run dev
npm run build
```

No existe script de lint. `npm run build` incluye la comprobación estricta de TypeScript.
Las pruebas aisladas de las funciones manuales se ejecutan con Node.js 22.13 o superior mediante `node --test tests\manual-accounts.test.cjs`; usan dobles y no sustituyen pruebas contra Supabase.

## Configuración obligatoria de Supabase

1. Copia `.env.example` a `.env` y configura únicamente la URL y la clave pública `anon`/publishable:

   ```env
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-publica
   ```

   Las variables `VITE_*` son públicas. Nunca incluyas `service_role`, contraseñas ni claves privadas en el frontend.

2. Ejecuta las migraciones **en orden** desde el SQL Editor:
   - Base nueva: `supabase/schema.sql` y después `supabase/migrations/20261120_production_access.sql`.
   - Base existente anterior: `supabase/migrations/20261112_link_client_account.sql` y después `supabase/migrations/20261120_production_access.sql`.

   En ambos casos ejecuta después `supabase/migrations/20261124_manual_accounts.sql` y finalmente `supabase/migrations/20261130_routine_templates_and_fixes.sql` (corrige actualización de días en rutinas, tolerancia horaria y semilla del catálogo base de ejercicios). Si ya aplicaste las anteriores, ejecuta solo las pendientes en orden. La migración de membresía instala las políticas restrictivas y añade `clients` a `supabase_realtime`. No publiques el frontend antes de aplicar y comprobar las migraciones.

3. En **Authentication** del panel de Supabase, desactiva el registro de nuevos usuarios para el proyecto alojado y configura una longitud mínima de contraseña de 12 caracteres. La opción `[auth] enable_signup = false` en `supabase/config.toml` solo configura Supabase local; no modifica el proyecto alojado. Revisa también que no estén habilitados otros proveedores de acceso público no deseados.

4. Configura **Site URL** en Authentication → URL Configuration con la URL HTTPS de la aplicación.

5. Despliega las funciones de cuentas manuales con la CLI de Supabase, tras vincular el proyecto:

   ```bash
   supabase link --project-ref tu-project-ref
   supabase functions deploy create-client-account
   supabase functions deploy change-temporary-password
   ```

   Ambas funciones usan las variables de entorno de Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`; la clave de servicio permanece exclusivamente en el entorno de las funciones. No es necesario SMTP para crear cuentas manuales.

6. Crea el primer administrador desde Authentication → Users con correo y contraseña segura. Después, usa el SQL Editor para asignarle el rol:

   ```sql
   update public.profiles
   set role = 'trainer'
   where id = (select id from auth.users where lower(email) = lower('admin@tu-dominio.com'));
   ```

   Confirma que se actualizó exactamente una fila. No pongas la contraseña en el SQL, el repositorio ni los registros.

7. El administrador guarda el cliente y usa «Crear acceso» en la lista. Define una contraseña temporal única de al menos 12 caracteres y la comunica junto con el correo por un canal privado. El cliente inicia sesión, introduce la contraseña temporal y elige una distinta; RLS bloquea los datos de la aplicación hasta completar el cambio. Sin correo configurado, la recuperación de una contraseña olvidada requiere intervención del administrador de Supabase; no hay recuperación automática en la aplicación. Si la creación se interrumpe o falla después de crear la cuenta, comprueba Authentication → Users y la vinculación antes de reintentar.

## Acceso y membresías

- Los roles son `trainer` (administrador) y `client`. Supabase Auth gestiona las contraseñas y sesiones; las políticas RLS restringen los datos por propietario.
- El administrador edita el plan y su estado: **Pendiente**, **Activa**, **Vencida** o **Suspendida**. El estado se actualiza manualmente; no hay cobros, renovación automática ni integración de pagos.
- Un cliente con membresía no activa puede iniciar sesión y ver su estado, pero RLS bloquea rutinas, ejercicios, asignaciones y registros. Los cambios se notifican mediante Supabase Realtime; si falla la conexión, la aplicación muestra un aviso y se puede recargar.
- Solo el perfil de visitante es público. No hay cuentas ni datos de prueba integrados. Los datos antiguos del navegador no se leen ni se eliminan automáticamente.
- La vista de visitante calcula el IMC para mayores de 18 años localmente a partir de peso, estatura y edad; no guarda ni envía esos datos. Los ejercicios son ejemplos generales, no una prescripción ni un diagnóstico: el IMC por sí solo no permite determinar qué ejercicio es adecuado o seguro.
- El portal muestra rutinas asignadas, registro de sesiones e historial. La aplicación no calcula predicciones fisiológicas ni ofrece una función de contacto automatizado con un coach.

## Imágenes de ejercicios

La biblioteca del formulario permite elegir siete ilustraciones estáticas específicas o introducir un enlace propio a una imagen/GIF. El entrenador debe seleccionar una ilustración correspondiente al ejercicio; no se asigna automáticamente a ejercicios arbitrarios. Los medios se copian al crear los ejercicios de una rutina. Las ilustraciones incluidas son de la versión gratuita de RepDB y requieren atribución visible:

[Exercise data by RepDB (repdb.co)](https://repdb.co). [Licencia de datos](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md). Uso dentro de aplicaciones permitido; no redistribuir como dataset. Las animaciones de muestra de pago no están incluidas.

## Antes de producción

Verifica en una instancia Supabase de prueba: creación manual, cambio obligatorio y denegación directa de API antes del cambio, desactivación del registro público, inicio de sesión por rol, aislamiento de dos clientes, denegación para membresías no activas, Realtime y guardado de entrenamientos. Comprueba también HTTPS, backups, recuperación de contraseñas, protección contra abuso y seguridad de Supabase. Sin una instancia accesible estas pruebas no pueden darse por aprobadas.
