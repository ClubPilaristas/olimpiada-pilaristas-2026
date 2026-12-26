# NS Pilar - 47 OM · Club Pilaristas

Aplicación web progresiva (**PWA**) limpia, rápida y responsive para familias y entrenadores con los horarios, sedes, **encuentros cruce**, clasificaciones y resultados de la **47 Olimpiada Marianista (Vitoria-Gasteiz 2026)** exclusivamente para los **13 equipos** del **Colegio Nuestra Señora del Pilar de Madrid (Club Pilaristas)**.

- **App pública:** https://clubpilaristas.github.io/olimpiada-pilaristas-2026/
- **Panel de administración (PIN `2026`):** https://clubpilaristas.github.io/olimpiada-pilaristas-2026/?admin=1
- **Repositorio:** https://github.com/ClubPilaristas/olimpiada-pilaristas-2026

## Equipos incluidos (13)
- **Baloncesto (6):** Alevín F/M, Cadete F/M, Juvenil F/M.
- **Fútbol 7 (4):** Alevín M, Cadete M, Juvenil M y Juvenil F.
- **Voleibol (3):** Alevín F, Cadete F, Juvenil F.

## Funcionalidades principales
- **Próximos partidos / En juego:** carrusel superior con los partidos en directo y la próxima franja horaria completa (sin cortar partidos simultáneos), con filtro rápido para *Solo mis equipos*.
- **Tira de balance reactiva:** muestra **Victorias**, **Empates**, **Derrotas** y **Pendientes** recalculándose automáticamente según los filtros activos (solo contabiliza partidos oficiales finalizados).
- **Calendario diario y Encuentros cruce:** dos pestañas principales:
  - *Calendario diario:* integra los partidos oficiales y los **8 encuentros cruce** de El Pilar (Madrid) ordenados cronológicamente.
  - *Encuentros cruce:* vista dedicada con tarjetas turquesa diferenciadas, indicando la clase en Santa María Ikastetxea y los colegios con los que se comparte.
- **Filtros compactos para móvil:**
  - Selector de equipo exacto (13 equipos) + botón **`★ Mis equipos`** (favoritos guardados en el dispositivo mediante `localStorage`).
  - Chips compactos de **Deporte** (`Todos`, `Balonc.`, `Fútbol 7`, `Vóley`), **Categoría** (`Todas`, `Alevín`, `Cadete`, `Juvenil`), **Género** (`M/F`, `Masc.`, `Fem.`) y **Día** (`Todos`, `Dom 27`, `Lun 28`, `Mar 29`, `Mié 30`).
- **Acciones rápidas en cada tarjeta:**
  - **Cómo llegar** (enlace directo a Google Maps de la sede).
  - **Calendario** (descarga `.ics` con horario, dirección y enlace oficial).
  - **Compartir** (menú nativo del móvil o copia lista para WhatsApp).
  - Estrella **★** para guardar el equipo en *Mis equipos*.
- **Desplegables compactos (lado a lado en móvil):**
  - *Info de interés:* Santa María Ikastetxea - Marianistas (`C/ Luis Heintz, 5`), Hotel NH Canciller Ayala Vitoria (`C/ Ramón y Cajal, 5`), inauguración en **Iradier Arena**, **aviso y calendario de lluvia oficial**, **Olimpiada Paralela** (`iktmarias.org/47olimpiada`), resto de sedes y web oficial (`favoritos=MAD`).
  - *Clasificaciones:* acceso directo a la tabla oficial de cada uno de los 13 equipos y estrella para marcar favoritos.
- **Instalable en el móvil (PWA):** nombre corto **`NS Pilar - 47 OM`** e icono de la 47 Olimpiada sobre fondo blanco. Funciona con caché offline (*network-first* para datos y *cache-first* para iconos/logos).
  - Botón **«Instalar app»** (nativo en Android/Chrome y guía de 2 pasos en iPhone Safari).
  - Botón **«Compartir»** con **código QR** (`assets/qr-app.png`), envío por WhatsApp, compartir nativo y copiar enlace.

## Actualización automática y panel de administrador
- **Automática cada 15 minutos:** el workflow `.github/workflows/actualizar.yml` ejecuta `node scraper.js` del **26 al 30 de diciembre** (`*/15 * 26-30 12 *`). Si hay cambios en los datos oficiales, actualiza `data/partidos.json` y GitHub Pages se reconstruye automáticamente.
- **Manual bajo demanda (sin tokens ni plugins):** abre `?admin=1` (o pulsa el icono de candado en el pie de página), introduce el PIN (`2026`, editable en `CONFIG.ADMIN_PIN` dentro de `app.js`) y usa:
  - **«Ejecutar actualización en GitHub ↗»** para lanzar `actualizar.yml` con un toque desde el móvil o PC (`Run workflow`).
  - **«Recargar datos publicados ahora»** para refrescar `data/partidos.json` al momento.
- **Protección de datos:** si la web oficial falla o devuelve datos vacíos/incompletos (>50% de caída), `scraper.js` **no sobrescribe** `data/partidos.json`. Los encuentros cruce están separados en `data/encuentros-cruce.js` para que nunca se borren al actualizar resultados.

## Estructura del proyecto
- `index.html`, `styles.css`, `app.js`: aplicación web estática (sin compilación ni dependencias).
- `manifest.webmanifest`, `sw.js`: configuración PWA y Service Worker (*network-first*, versión actual `ns-pilar-47om-v6`).
- `assets/`: escudos (Colegio y Club Pilaristas), logo de la 47 Olimpiada, iconos PWA (`192`, `512`, `maskable`, `apple-touch-icon`) y `qr-app.png`.
- `data/partidos.json`: partidos oficiales de El Pilar (`favoritos=MAD`), mantenidos por `scraper.js`.
- `data/encuentros-cruce.js`: los 8 encuentros cruce oficiales de El Pilar (página 5 del PDF oficial).
- `data/partidos-fallback.js`: copia local de respaldo solo para apertura directa con `file://`.
- `scraper.js`: extractor Node.js (>= 18, sin dependencias externas) del bloque oficial `#olwp-portada-data` y del índice de fases/cruces (`016-buscador-datos.php`).
- `.github/workflows/actualizar.yml`: workflow programado (`schedule`) y manual (`workflow_dispatch`).

## Ejecución manual en local
```bash
node scraper.js
```
