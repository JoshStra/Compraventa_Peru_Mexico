# Administrador en una instalación nueva

El paquete con administrador incluye PostgreSQL, los catálogos iniciales y una configuración privada para crear `23030230@itesa.edu.mx` durante el primer arranque. El correo y la contraseña generada se entregan en `privado/CREDENCIALES_ADMIN.txt`, dentro del ZIP privado. La cuenta no necesita registro ni promoción manual.

El contenedor ejecuta `backend/src/scripts/initialize-admin.js` antes de iniciar el servidor. `INITIAL_ADMIN_FILE` indica el archivo JSON montado en `/run/secrets/initial_admin`; contiene nombre, correo, contraseña, matrícula, carrera y semestre. El archivo no forma parte de la imagen Docker ni de la interfaz. La composición del paquete conserva sus claves de PostgreSQL en el `.env` privado y admite `CAMPUS_URL` para configurar el origen exacto del servidor.

El inicializador aplica las migraciones y crea la cuenta únicamente si no existen otras cuentas. Valida el dominio autorizado, los datos del perfil y la contraseña, utiliza Argon2id y el HMAC de matrícula, y registra `admin_bootstrapped`. Todas las consultas que reciben valores usan parámetros PostgreSQL.

Si el administrador ya existe y está activo, conserva su contraseña y no duplica el evento de creación. Si la dirección pertenece a una cuenta estudiante, está suspendida o la base contiene otras cuentas, se detiene sin modificar esos usuarios. El bloqueo de concurrencia impide crear dos administradores al arrancar simultáneamente. La herramienta no se expone mediante una ruta HTTP.

El ZIP también contiene un respaldo PostgreSQL de la base inicial con una cuenta administradora y sin sesiones, publicaciones ni mensajes. La restauración se valida en una base temporal separada. Este paquete utiliza el proyecto `campustrade-con-admin` para conservar la instalación anterior; no debe reemplazarse su `.env` sobre una base ya existente.

Las [evidencias del 10 de diciembre](admin-inicial/2026-12-10/README.md) registran las pruebas de inicialización, login, Gestión, reinicio y restauración. El ZIP, sus claves y el respaldo se entregan fuera de Git.
