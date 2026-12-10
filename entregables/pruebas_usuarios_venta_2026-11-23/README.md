# Pruebas de usuarios mensajes y venta

El 23 de noviembre de 2026, Codex ejecutó el recorrido en CampusTrade local mediante dos cuentas nuevas. Aprobaron los 12 casos de interfaz y las ocho comprobaciones de PostgreSQL. No se observaron fallos funcionales en este recorrido.

El vendedor publicó un artículo ficticio de $120 MXN. El comprador y el vendedor intercambiaron dos mensajes desde sesiones distintas; después, la solicitud pasó por Pendiente, Aceptada y Finalizada. El comprador dejó una calificación de cinco estrellas. Una nueva sesión y una recarga conservaron el artículo como Vendido, la operación y la calificación.

## Evidencias

- [Reporte Word con capturas](CampusTrade_Pruebas_Usuarios_Mensajes_Venta_2026-11-23.docx): 14 páginas, 12 fichas con pasos, resultado esperado, resultado obtenido, estado y captura en la misma página; apéndice de persistencia y 13 capturas en total.
- [Casos ejecutados y origen de las capturas](casos_navegador.json): módulos, horas reales de observación y captura, URL y relación entre imágenes y casos.
- [Verificación de PostgreSQL](verificacion_postgresql.json): consulta de solo lectura limitada a las cuentas QA, mensajes, artículo, operación, calificación y auditoría; ocho comprobaciones aprobadas y cero sesiones QA activas al concluir.
- [Manifest del documento](documento_manifest.json): huellas de las imágenes y el Word e índice de páginas de los casos.
- [Validación de la entrega](validacion_entrega.json): comprobación de páginas, imágenes originales, contenido y ausencia de contraseñas.
- [Huellas SHA256](checksums.sha256): integridad de los archivos publicados en esta carpeta.

Las 13 imágenes de [capturas](capturas/) son capturas originales del navegador, sin edición. Las horas de los JSON se conservan en UTC; el Word muestra la hora de México UTC-06:00. La ejecución ocurrió entre las 19:21 y las 19:31 del 23 de noviembre, incluyendo la consulta final de PostgreSQL.

## Cuentas y alcance

| Rol en la prueba | Nombre | Correo sintético |
| --- | --- | --- |
| Vendedor | QA Vendedor 23NOV | qa-mwu0dedm-v@itesa.edu.mx |
| Comprador | QA Comprador 23NOV | qa-mwu0dedm-c@itesa.edu.mx |

Ambas cuentas tienen el rol `student`. El dominio autorizado es `itesa.edu.mx`; el flujo actual permite operar sin confirmar el buzón. Las contraseñas no forman parte de esta entrega ni del repositorio. Se conservaron los datos ficticios para demostración y se cerraron las sesiones de prueba.

Fue una venta simulada, sin cobro ni entrega física. Los comentarios fueron escritos por Codex y no se atribuyen a estudiantes externos. Esta prueba cubre el recorrido entre dos cuentas; no acredita pagos en línea ni una evaluación de concurrencia o carga.

Entorno: CampusTrade 0.3.0 en `http://127.0.0.1:3000/`, API Node y PostgreSQL 17 en Docker. Punto de partida de Git `045f412c23079b6855b9230dfd33b4e5ac2602cc`. Cuatro archivos relevantes del backend coincidieron por SHA256 con los del contenedor ejecutado. No fue necesario modificar el código de la aplicación.

Este reporte amplía las evidencias de testing. Las entregas históricas del 12 y 13 de noviembre conservan sus fechas y resultados originales.
