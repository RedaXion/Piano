# Atelier Piano — App Ligera de Ensayo y Metrónomo

Aplicación web ligera (HTML, CSS y JavaScript puro, sin dependencias ni pasos de compilación) pensada para profesores y alumnos de piano, lista para publicarse gratis en **GitHub Pages**.

## Qué incluye
- **Metrónomo preciso (Web Audio API):** se ajusta automáticamente al BPM y compás que programes para cada ensayo, con indicador visual de pulsos, 3 timbres (Madera, Clásico, Suave) y atajos rápidos de velocidad (`75%`, `85%`, `100%`).
- **Flujo de ensayo simple:** el alumno elige su ejercicio, presiona **Iniciar metrónomo** (arranca el pulso y el cronómetro), al terminar presiona **Pausar** y hace clic en **Marcar completado**.
- **Barra de progreso y puntos:** cada ensayo completado suma puntos, actualiza la barra de progreso de la rutina, sube el nivel musical (*Aprendiz → Pianista → Intérprete → Concertista → Virtuoso*) y queda guardado en el **Historial**.
- **Material de apoyo:** soporte para enlaces a **PDF/partituras** (Google Drive o archivos subidos a tu propio repositorio) y **videos de YouTube** (incluso *No listados*), que se reproducen integrados dentro de la app.
- **Modo Profesor + enlace compartible:** escribe o edita ensayos con sus BPM y puntos, y genera un **enlace compartible** para enviárselo por WhatsApp o correo a cada alumno con su rutina ya cargada.

## Cómo publicarla en GitHub Pages (en 2 minutos)
1. Crea un repositorio nuevo en [GitHub](https://github.com/new) (por ejemplo, `atelier-piano`) y déjalo como **Public**.
2. Sube el contenido de esta carpeta (`index.html`, `styles.css`, `app.js`, `.nojekyll`, `README.md`) a la rama `main`.
3. En tu repositorio ve a **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` y carpeta `/ (root)` → **Save**.
4. En ~1 minuto tu app estará publicada en `https://TU-USUARIO.github.io/atelier-piano/`.

## Cómo usarla con tus alumnos
1. Abre tu página publicada y entra a la pestaña **Profesor**.
2. Agrega los ensayos de la semana (nombre, BPM objetivo, compás, puntos, indicaciones y enlaces opcionales de PDF o YouTube).
3. Opcionalmente escribe el nombre del alumno y haz clic en **Copiar enlace de rutina**.
4. Envía ese enlace a tu alumno: al abrirlo en su celular, iPad o computadora, tendrá su rutina lista para ensayar y sumar puntos.
