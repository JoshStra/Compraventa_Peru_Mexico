# Validación del paquete con administrador

Se ejecutaron 67 pruebas de API con PostgreSQL en esquemas aleatorios aislados. Todas aprobaron. Los siete casos INIT verifican creación, login y acceso administrativo, conservación de contraseña, protección de cuentas existentes, suspensión, validación de datos y arranques concurrentes.

- [Salida API](api.txt), [JUnit](api.xml) y [metadatos de ejecución](ejecucion.json).
- [Validación del paquete Docker](paquete.json): arranque, respaldo y restauración, credenciales del administrador, autorización, reinicio y acceso a Gestión desde un navegador real.
- [Recorrido completo Docker](flujo-completo.json): nueve comprobaciones adicionales de registro, imágenes, permisos, mensajes, venta, calificación y persistencia. Ambas ejecuciones Docker aprobaron sus nueve comprobaciones sobre la misma imagen.

El primer intento de API no pudo conectar al puerto del PostgreSQL local anterior. La ejecución final utilizó una instancia Docker independiente con puerto temporal. Sus esquemas y volúmenes de prueba se retiraron al concluir; la instalación anterior se conservó.

Las pruebas del paquete usan las credenciales privadas generadas para el ZIP. Los archivos publicados aquí solo contienen resultados y huellas; no incluyen contraseñas, cookies, tokens ni el respaldo de la base. Los alumnos, publicaciones y mensajes de las instalaciones anteriores no se exportaron.
