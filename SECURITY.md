# Seguridad y privacidad

Reporta problemas sensibles al mantenedor [@manu2w2](https://github.com/manu2w2) por un canal privado. Si GitHub muestra la opción de informar una vulnerabilidad en Security, úsala. Si no tienes un canal privado, solicita uno en un issue sin detalles sensibles. Indica la versión, el impacto y los pasos con datos sintéticos.

Las sesiones publicadas y su catálogo son públicos. El catálogo se distribuye como archivo estático y puede conservar datos aunque falle la API. Para retirar una sesión revisa también el catálogo, las referencias y las copias distribuidas. Usa un almacén independiente por equipo. Guarda los secretos solo en el servidor y revoca cualquier clave expuesta.

La configuración de ejemplo deja las publicaciones deshabilitadas. La demo y las pruebas no necesitan credenciales. No conectes forks ni pull requests no revisados a recursos o secretos de producción.
