# ✅ Pendientes para poner The Modscars en línea

Todo esto se puede hacer **desde el navegador**, sin instalar nada ni usar Claude.

## Estado actual
- ✅ App completa: escenario en vivo, ceremonia animada, cabina de admin, salón de la fama, chat.
- ✅ Pages y Firebase conectados; primer ensayo hecho.
- ✅ 11 pruebas automáticas de la lógica (empates, premios, probabilidades, texto del chat).

## ⚠️ Después de las actualizaciones del chat y los premios: vuelve a publicar las reglas
El chat y los premios editables necesitan las reglas nuevas en Firebase. **Sin este paso, el chat no deja enviar mensajes, la pestaña Premios no guarda y nadie puede elegir ni girar premios.**
1. [console.firebase.google.com](https://console.firebase.google.com) → proyecto **the-modscars** → **Realtime Database** → pestaña **Reglas**.
2. Borra todo y pega el contenido actual de [`database.rules.json`](../database.rules.json) → **Publicar**.

---

## Paso 1 · Activar GitHub Pages (2 min)
1. En este repo: **Settings → Pages**.
2. En **Build and deployment → Source** elige **GitHub Actions**.
3. Ve a la pestaña **Actions → "Publicar en GitHub Pages" → Run workflow** (el primer intento pudo fallar porque Pages aún no estaba activo; es normal).
4. Cuando termine (≈1 min, palomita verde), la página queda en **https://justrab.github.io/the-modscars/**.

> Sin Firebase, la página publicada funciona en **modo local**: cada PC va por su cuenta y **no se sincroniza**. Sirve para ver cómo se ve, pero el evento en vivo necesita el Paso 2.

## Paso 2 · Firebase (≈10 min, gratis)
1. Entra a <https://console.firebase.google.com> con tu cuenta de Google → **Agregar proyecto** → nombre `the-modscars` → puedes desactivar Google Analytics.
2. Menú izquierdo **Compilación → Realtime Database → Crear base de datos** → cualquier ubicación → **Comenzar en modo bloqueado**.
3. Pestaña **Reglas** → borra todo → pega el contenido de [`database.rules.json`](../database.rules.json) → **Publicar**.
4. **Compilación → Authentication → Comenzar** → pestaña **Método de acceso**, habilita:
   - **Anónimo**
   - **Correo electrónico/contraseña**
5. Pestaña **Usuarios → Agregar usuario**:
   - Correo: `admin@the-modscars.app` (exactamente así; no necesita existir)
   - Contraseña: la que quieras para la cabina. **No la compartas ni la pongas en el código.**
   - Hazlo de inmediato: las reglas confían en ese correo.
6. Pestaña **Configuración → Dominios autorizados → Agregar dominio** → `justrab.github.io`.
7. ⚙️ **Configuración del proyecto → General → Tus apps → ícono `</>`** → apodo `web` → **NO** marques Hosting → **Registrar app**. Copia los valores de `firebaseConfig`.

## Paso 3 · Pegar la configuración (desde GitHub, en el navegador)
1. En este repo abre [`src/config.ts`](../src/config.ts) → ícono del lápiz ✏️ (Edit).
2. Llena los valores que copiaste, por ejemplo:
   ```ts
   export const firebaseConfig = {
     apiKey: 'AIza...',
     authDomain: 'the-modscars.firebaseapp.com',
     databaseURL: 'https://the-modscars-default-rtdb.firebaseio.com',
     projectId: 'the-modscars',
     storageBucket: 'the-modscars.appspot.com',
     messagingSenderId: '1234567890',
     appId: '1:1234567890:web:abc123',
   };
   ```
   ⚠️ Pega **solo los valores** dentro de `export const firebaseConfig = { … }`. Firebase también te muestra líneas como `import { initializeApp } …` y `const app = initializeApp(…)`: **esas no van**, porque rompen la publicación. *(Ya está hecho y corregido; esto es por si algún día cambias de proyecto.)*
   ⚠️ Asegúrate de que **`databaseURL`** esté. A veces Firebase no lo incluye en el bloque: cópialo de la parte de arriba de la página de Realtime Database.
3. **Commit changes** directo a `main`. GitHub publica solo en ≈1 min (pestaña Actions).

Estos valores **no son secretos**: la seguridad está en las reglas y en la contraseña del admin.

## Paso 4 · Ensayo general (con 2 PCs o PC + celular)
1. PC 1: `https://justrab.github.io/the-modscars/#/admin` → contraseña del Paso 2.5. La primera vez carga sola los 10 participantes.
2. PC 2 / celular: `https://justrab.github.io/the-modscars/` → elige un nombre.
3. En la cabina: **Edición → + Nueva edición** → pon lugares (mismo número = empate) → **📡 Abrir pre-show** → **▶ Iniciar ceremonia**.
4. Revisa: que se vea igual en ambas, que **suene la canción** (sube el volumen; el navegador solo deja sonar audio después del primer clic en la página) y que el 2do lugar pueda elegir desde su PC.
   - El drop de la canción debe caer justo cuando aparece cada nombre (3ro, 2do y 1ro) y cuando sale el logo en la apertura.
   - Prueba pausar con **Espacio** durante una revelación: la canción se calla y al reanudar vuelve sincronizada.
   - Las luces del fondo, los focos de la ruleta y el logo laten **al beat** de la canción; las tarjetas de nominados entran cada 2 compases.
   - **Premios**: en la cabina, pestaña **Premios**, cambia o agrega uno y revisa que salga en la ruleta y en la elección del 2do.
   - **Chat** (💬 abajo a la derecha): escribe desde las 2 PCs; con el panel cerrado los mensajes nuevos asoman unos segundos. En la cabina cada mensaje tiene ✕ para borrarlo y está **Vaciar** para limpiar todo.
5. Al terminar, en **Historial** puedes eliminar la edición de prueba para que no cuente en el medallero.

## Atajos de la cabina
| Tecla | Acción |
|---|---|
| Espacio | Pausar / reanudar |
| → / ← | Siguiente / anterior escena |
| C | Mostrar / ocultar cabina |

## Ideas para después (no hechas)
- Cambiar la canción o los efectos por MP3 propios → [`public/audio/README.md`](../public/audio/README.md).
- Efectos de entrada personalizados para participantes nuevos (hoy usan uno genérico, configurable en la pestaña Participantes).
