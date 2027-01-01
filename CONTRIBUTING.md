# Contribuir a Telemetry Lab

Puedes modificar el código MIT en tu fork y publicar tu propia versión. Conserva la licencia, los avisos de terceros y usa una identidad propia. El campo tiene licencia Apache 2.0.

1. Haz un fork de la [edición independiente](https://github.com/manu2w2/ftc-telemetry-lab) o de la [oficial](https://github.com/manu2w2/velocity-bucks-telemetry-lab) según dónde corresponda tu mejora. Clónalo y crea una rama desde main con `git switch -c mejora/mapa`.
2. Usa Node 24 y ejecuta `npm ci --ignore-scripts`, `npm test` y `npm start`. La demo genera dos sesiones sintéticas. Abre http://127.0.0.1:4173/#heatmap sin credenciales.
3. Añade una prueba para el comportamiento que cambiaste. Prueba los enlaces directos y los controles con teclado y pantalla estrecha. Para las gráficas, incluye valores positivos, cero, negativos y huecos.
4. Si cambias archivos distribuidos, revisa la lista FILES de package_source.py. Actualiza FORK.md y README.md juntos en la edición pública. Ejecuta `python package_source.py` con Python 3 y revisa el ZIP. No incluyas datos reales, logos propios ni secretos en la contribución.
5. Si modificas el registrador, ejecuta `npm run logger` con JDK 21 y revisa los archivos generados. Abre un pull request hacia main del repositorio de origen. Explica cómo reproducir el problema y validar el cambio. Para información sensible consulta [SECURITY.md](SECURITY.md).

El mantenedor revisa los cambios. Los cambios a la edición independiente requieren otra revisión para incorporarse a la oficial. Integrar en main oficial inicia el despliegue de producción. Las propuestas y forks no despliegan en el sitio oficial. Las versiones estables publicadas se identifican con etiquetas vMAJOR.MINOR.PATCH.

## Estructura

- public/app.js coordina las vistas y la lectura de sesiones.
- public/overview.js y geometry.js calculan y presentan el mapa.
- public/scope.js, desk.js y plot.js gestionan Replay, disposición y gráficas.
- api/files.js gestiona el acceso al almacén. preview.js sirve una demo local sin escrituras.
