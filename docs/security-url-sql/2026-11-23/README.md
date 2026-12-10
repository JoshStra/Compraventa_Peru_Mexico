# Revisión de inyección SQL y acceso por URL

El 23 de noviembre de 2026 se revalidaron los controles de CampusTrade contra inyección SQL, acceso sin sesión, elevación de privilegios y acceso a recursos ajenos cambiando la URL. Aprobaron las 60 pruebas de API, las ocho ejecuciones de navegador y siete comprobaciones de solo lectura en la aplicación Docker actual. No se consiguió ejecutar SQL ni obtener acceso indebido con los intentos probados.

Responsable: Codex. Punto de partida limpio de Git: `bfc9848af210f60059e1b854a04f937d75057fbc`. Se añadieron seis casos de API y dos casos de navegador que se ejecutan en escritorio y móvil. No fue necesario cambiar el código de la aplicación.

## Resultados específicos

| Caso       | Acción ejecutada                                                                                                                                                                                           | Resultado esperado y obtenido                                                                                                               | Estado   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| SQL-URL-01 | Enviar cuatro cadenas SQL en `q` y `career`, incluidas condiciones verdaderas, `UNION`, comentarios y una segunda sentencia inocua. Consultar después el artículo y las cuentas del esquema de prueba.     | HTTP 200 con cero coincidencias para las ocho búsquedas; artículo disponible y tres cuentas intactas. Las cadenas se trataron como valores. | Aprobada |
| SQL-URL-02 | Manipular los IDs de artículos, perfiles, imágenes y conversaciones; enviar SQL en categoría, precio, página y contraseña; repetir `q` y enviar `orderBy` no permitido.                                    | IDs y filtros rechazados con 400; login rechazado con 401 sin cookie ni usuario.                                                            | Aprobada |
| SQL-URL-03 | Abrir seis rutas privadas sin sesión y con una cookie inventada; incluir `role=admin`, `authenticated=true` y cabeceras de identidad.                                                                      | Las 12 solicitudes devolvieron 401 `AUTH_REQUIRED`.                                                                                         | Aprobada |
| SQL-URL-04 | Usar una cuenta estudiante para consultar administración y modificar usuarios, artículos y catálogos. Cambiar mayúsculas, barra final, método HEAD, cabeceras de proxy, URL original y método alternativo. | Las seis rutas administrativas devolvieron 403; el intento de sobrescribir el método devolvió 404. Rol y suspensión permanecieron intactos. | Aprobada |
| SQL-URL-05 | Una tercera cuenta conoce IDs válidos e intenta leer y escribir mensajes, editar y retirar el artículo y cancelar una operación ajena. Usa su propia sesión y un CSRF válido.                              | Cinco respuestas 403; mensaje original intacto, artículo sin cambios y operación todavía pendiente.                                         | Aprobada |
| SQL-URL-06 | Añadir IDs de otros usuarios y `role=admin` a las listas privadas.                                                                                                                                         | Conversaciones, operaciones y reportes siguieron vacíos para el tercero; filtro de propietario no permitido rechazado con 400.              | Aprobada |
| SEC-UI-03  | Abrir `/?vista=gestion&role=admin&authenticated=true` sin sesión y consultar la API administrativa.                                                                                                        | Se mostró el formulario de acceso; no apareció el panel; API 401. Aprobada en escritorio y móvil.                                           | Aprobada |
| SEC-UI-04  | Iniciar sesión como estudiante y abrir la URL de gestión con rol e identidad manipulados.                                                                                                                  | La interfaz volvió al inicio; no apareció el panel; API 403 `ADMIN_REQUIRED`; la sesión conservó `student`. Aprobada en escritorio y móvil. | Aprobada |

La suite completa también reejecutó los 16 casos de seguridad existentes, incluidos CSRF y CORS, asignación masiva de campos, protección de imágenes, traversal, errores sin detalles internos y sesiones. Los dos casos previos de navegador comprobaron XSS almacenado y el historial de rentas en ambos tamaños. Por eso el total de navegador es ocho ejecuciones y el de API es 60; no todos esos casos se limitan a SQL o URL.

## Controles revisados en el código

Las consultas de usuarios emplean parámetros PostgreSQL `$1`, `$2`, etc. El catálogo arma el predicado con columnas definidas en el código y valores separados mediante `bind`; los parámetros de búsqueda no se concatenan como SQL. Los IDs se validan como UUID y los filtros, cuerpos y campos de perfil se validan con esquemas estrictos.

`requireUser` exige una sesión válida del servidor. `requireAdmin` comprueba el rol obtenido desde esa sesión y los servicios administrativos vuelven a comprobarlo. Conversaciones, artículos y operaciones verifican participación o propiedad al consultar o modificar recursos. Un parámetro de URL, una cabecera o una opción oculta de la interfaz no otorgan esos permisos.

La interfaz redirige las vistas privadas cuando no existe sesión y la vista de gestión cuando el rol no es administrador. La API mantiene su control aunque se acceda directamente sin pasar por la interfaz.

## Comprobación de la instalación actual

Las siete comprobaciones de [runtime.json](runtime.json) se realizaron en `http://127.0.0.1:3000/` sin crear ni modificar datos. La búsqueda con una condición SQL devolvió cero coincidencias; administración y conversaciones sin sesión devolvieron 401 y el ID de imagen con traversal devolvió 400.

Las rutas `/.env`, `/backend/.env` y `/.git/config` devolvieron el HTML público de la SPA con HTTP 200. No devolvieron archivos de configuración, secretos ni metadatos de Git. Ese 200 corresponde al fallback de navegación y no a acceso al archivo solicitado.

Coincidieron por SHA256 los 28 archivos JavaScript comprobados del backend y del compilado del frontend contra el contenedor activo. Al terminar quedaron cero esquemas `test_` en la base local. Las pruebas automáticas usaron esquemas aleatorios aislados y los eliminaron al concluir; no utilizaron las cuentas ni la venta persistentes de la demostración anterior.

## Evidencias y reproducción

- [Salida de las 60 pruebas API](api.txt), [JUnit API](api.xml) y [horas y configuración de la ejecución](ejecucion.json).
- [Reporte de navegador](navegador.json), [salida del navegador](navegador.txt) y [resumen temporal](ejecucion_navegador.json).
- [Diez capturas originales](capturas/), incluidas las cuatro nuevas de acceso por URL. El dominio `campus.test` que aparece en las capturas pertenece al esquema aislado de pruebas; la configuración de la app local conserva `itesa.edu.mx`. Los textos XSS visibles en el catálogo son fixtures de otra prueba de la misma ejecución y se muestran como texto.
- [Resumen verificable](resumen.json) y [huellas SHA256](checksums.sha256).
- Casos API: [sql-url-security.test.js](../../../backend/test/sql-url-security.test.js). Casos de navegador: [security.spec.js](../../../frontend/e2e/security.spec.js).

Desde la raíz, con PostgreSQL local y las variables privadas del backend preparadas:

```powershell
npm run test:api
npx playwright test --config=frontend/playwright.config.js security.spec.js
```

El navegador utiliza el frontend previamente compilado. Si cambia el código de la interfaz, ejecutar antes `npm run build`. La configuración de pruebas rechaza bases en hosts distintos de localhost y el servidor E2E solo escucha en loopback con una clave temporal. Los JSON conservan horas UTC; la fecha de este reporte corresponde a México UTC-06:00.

Esta revisión no es una garantía absoluta de ausencia de vulnerabilidades. Cubre los intentos descritos contra esta versión local; no incluye escaneo de servicios externos, pruebas de carga ni una auditoría de infraestructura en producción.
