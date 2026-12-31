# Auditoría de Velocity Bucks Telemetry Lab

La revisión abarca catálogo, descarga y publicación, procesamiento de CSV, cálculos, gráficas, cancha, comparación, presentación móvil y distribución del código. Los registros se usaron como datos de entrada. Quedan fuera el control físico y el firmware.

## Hallazgos y cambios aplicados

| Prioridad | Hallazgo | Corrección |
|---|---|---|
| Alta | Una descarga tardía podía sustituir la sesión local abierta después. | Se acepta únicamente el resultado de la solicitud vigente. El enlace compartido solo existe para registros públicos. |
| Alta | Diferencias de validación entre servidor y cliente. | Un lector compartido comprueba formato, cabeceras y límites. La publicación exige una serie numérica adicional, autorización y confirmación explícita. Las filas descartadas bloquean la publicación. |
| Alta | El historial estadístico cruzaba interrupciones. Los promedios de rumbo podían invertir la dirección en ±180°. | Reinicio de ventanas al interrumpirse la serie, media circular de heading_deg y diferencia angular corta. |
| Media | El cálculo y la creación de listas largas competían con el dibujo. | Se analiza cada CSV en un Web Worker y se muestran los incidentes en grupos de 100. Se pausa el replay al ocultarse la pestaña. |
| Media | El orden de subida dificultaba encontrar una práctica. | Fecha del nombre, filtros de alianza, posición y fault, métricas por archivo y selección directa de dos a cinco sesiones. |
| Media | La cancha ocupaba espacio al faltar posición. | Las gráficas aprovechan el ancho completo. La comparación conserva los recorridos disponibles y señala los ausentes. |
| Media | Era difícil reproducir una observación concreta. | Enlaces por fila original, rango, canales y capa, resumen imprimible e indicadores de incidentes por categoría. |
| Media | Faltaban restricciones de recursos en navegador y un paquete reproducible. | Política de seguridad de contenido, permisos mínimos del navegador y ZIP generado desde una lista de archivos explícita. |

## Base técnica

El [procesamiento fuera del hilo principal](https://web.dev/articles/off-main-thread) orientó la separación entre lectura y dibujo. Los [límites de las funciones de Vercel](https://vercel.com/docs/functions/limitations) motivan el tope conservador de 4.2 MB por petición comprimida. La [guía de CSP de MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) respalda limitar scripts, workers y conexiones al mismo origen.

Se usaron las guías W3C sobre [tamaño de controles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) y [gráficas complejas](https://www.w3.org/WAI/tutorials/images/complex/) para añadir foco visible, navegación, lecturas textuales y una lista equivalente a las marcas pequeñas del eje temporal. La revisión no certifica conformidad WCAG.

## Comprobaciones reproducibles y límites

- npm test cubre el lector, discontinuidades, medias, alineaciones, geometría, permanencia y 10 respuestas de rechazo del API en memoria.
- node history.test.js RUTA_CSV valida 30 TeleOp con 176 296 muestras, 25 registros con posición y 12 episodios fault. Compara lotes de cinco en cuatro modos y reconstruye la referencia agregada.
- node catalog.test.js RUTA_CSV verifica los bytes de las descargas frente a los archivos de origen antes de generar las métricas. El corte de la auditoría incluye además un CSV derivado con varios ensayos.
- Las lecturas y descargas son públicas. La clave compartida para publicar no identifica autores individuales. Revisar siempre el contenido completo antes de subirlo.
- Los indicios estadísticos requieren contexto. El historial es fijo, las escalas de permanencia se recalculan por intervalo y la trayectoria depende de la localización registrada. Los mapas deben compararse por segundos, además de por color.
