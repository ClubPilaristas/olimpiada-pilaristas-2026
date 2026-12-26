# Club Pilaristas · 47 Olimpiada Marianista (Vitoria-Gasteiz 2026)

Aplicación web sencilla, limpia y responsive para familias y entrenadores con los horarios, sedes y resultados de la **47 Olimpiada Marianista (Vitoria-Gasteiz 2026)** exclusivamente para los **13 equipos** del **Colegio Nuestra Señora del Pilar de Madrid (Club Pilaristas)**.

## Equipos incluidos (13)
- **Baloncesto (6):** Alevín F/M, Cadete F/M, Juvenil F/M.
- **Fútbol 7 (4):** Alevín M, Cadete M, Juvenil M y Juvenil F.
- **Voleibol (3):** Alevín F, Cadete F, Juvenil F.

## Estructura del proyecto
- `index.html`, `styles.css`, `app.js`: Aplicación web estática (sin compilación ni dependencias).
- `assets/`: Escudo del Colegio Nuestra Señora del Pilar, escudo del Club Pilaristas y logo oficial de la 47 Olimpiada.
- `data/partidos.json`: Datos oficiales de El Pilar (`favoritos=MAD`), actualizados por `scraper.js`.
- `data/partidos-fallback.js`: Copia de respaldo solo para apertura local directa (`file://`). En GitHub Pages/servidor siempre se lee `data/partidos.json`.
- `scraper.js`: Script Node.js (>= 18, sin dependencias externas ni Playwright) que descarga el bloque oficial `#olwp-portada-data` y el índice de fases/cruces (`016-buscador-datos.php`).
- `.github/workflows/actualizar.yml`: Workflow de GitHub Actions con `workflow_dispatch` para actualizar `data/partidos.json` bajo demanda.

## Puesta en marcha en GitHub Pages
1. Sube esta carpeta a un repositorio de GitHub.
2. Ve a **Settings → Pages** y elige `Deploy from a branch` → rama `main` → carpeta `/ (root)`.
3. Ve a **Settings → Actions → General** y asegúrate de que en *Workflow permissions* esté activado **Read and write permissions**.
4. Tu web quedará publicada en `https://<usuario>.github.io/<repositorio>/`.

## Cómo actualizar los resultados y cruces (Panel de Administrador)
- Para las familias y entrenadores la interfaz no muestra botones técnicos.
- Para entrar al panel:
  - Pulsa el pequeño **icono de candado** en el pie de página, **o**
  - Añade `?admin=1` al final de la URL.
- Introduce el **PIN** (por defecto `2026`). Puedes cambiarlo en la parte superior de `app.js`:
  ```js
  const CONFIG = {
    ADMIN_PIN: '2026',
    ...
  };
  ```
- **Opción recomendada (GitHub Actions):**
  1. Crea en GitHub un *Fine-grained Personal Access Token* limitado a este repositorio con permiso **Actions: Read and write**.
  2. Despliega *Configuración de GitHub Actions* dentro del panel, rellena usuario, repositorio, rama (`main`), workflow (`actualizar.yml`) y tu token.
  3. Se guarda **únicamente en el `localStorage` de tu navegador**, nunca en el código público.
  4. Al pulsar **«Actualizar desde la web oficial»**, se lanza el workflow remoto que ejecuta `node scraper.js` y hace commit en `data/partidos.json` para todas las familias.
- **Opción de respaldo (Proxy CORS):** si no has configurado GitHub Actions (o si la API falla), el panel prueba proxies CORS públicos, actualiza la vista inmediatamente en tu navegador y habilita **«Descargar partidos.json»** por si quieres subirlo manualmente.

## Seguridad de `scraper.js`
- Si la web oficial devuelve un error HTTP, se agota el tiempo de espera, no aparece el bloque JSON esperado o el resultado viene vacío, `scraper.js` **no sobrescribe** `data/partidos.json` y finaliza con código de error.
- También protege contra caídas bruscas de partidos (>50%). Para forzar una actualización en ese caso puntual, se puede ejecutar con `FORCE_UPDATE=1 node scraper.js`.
- Los nuevos cruces clasificatorios y fases finales (Cuartos, Semifinal, Final, etc.) que publique la web oficial a partir del día 28 se detectan y etiquetan automáticamente.

## Ejecución manual en local
```bash
node scraper.js
```
Para previsualizar la app en local, sirve la carpeta con cualquier servidor estático (por ejemplo, `npx serve .` o Live Server) o abre `index.html` directamente.
