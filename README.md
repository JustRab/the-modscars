# 🏆 The Modscars

La premiación quincenal de los moderadores: una ceremonia **en vivo** con revelaciones, desempates sorteados al azar, ruletas de premios, reacciones y chat del público, música al beat y un salón de la fama.

Todos entran desde su PC, dicen quién son (o entran como invitados) y ven exactamente lo mismo al mismo tiempo. El admin captura los resultados y dirige el show desde la **cabina**.

> **¿Primera vez aquí?** Sigue [`docs/PENDIENTES.md`](docs/PENDIENTES.md): activar Pages y conectar Firebase, todo desde el navegador.
> El plan de diseño está en [`docs/PLAN.md`](docs/PLAN.md).

| | | |
|---|---|---|
| ![Entrada](docs/capturas/01-entrada.jpg) | ![Desempate](docs/capturas/05-desempate.jpg) | ![1er lugar](docs/capturas/08-primer-lugar.jpg) |
| ![Ruleta](docs/capturas/07-ruleta.jpg) | ![Créditos](docs/capturas/11-creditos.jpg) | ![Cabina](docs/capturas/12-cabina-show.jpg) |

Más en [`docs/capturas/`](docs/capturas/).

## Cómo se usa

| Página | URL |
|---|---|
| Escenario (todos) | `https://<usuario>.github.io/<repo>/` |
| Cabina del admin | `https://<usuario>.github.io/<repo>/#/admin` |
| Salón de la fama | `https://<usuario>.github.io/<repo>/#/salon` |

### Una edición, paso a paso
1. Entra a `#/admin` con la contraseña.
2. **Edición → + Nueva edición**. Asigna el lugar de cada quien. **Mismo número = empate**: el orden se sortea en vivo, con probabilidades exactamente iguales, al iniciar la ceremonia. Quien quede detrás de un empate baja de lugar (ej. dos empatados en 1ro → el siguiente queda 3ro).
3. **📡 Abrir pre-show**: todos ven la sala de espera, quién está conectado y pueden predecir quién gana el 1er lugar.
4. **▶ Iniciar ceremonia**: apertura → nominados → (desempates) → 3ro → 2do → el 2do elige premio → ruleta del 3ro → 1ro (trofeo + 15 min de break) → ruleta del 1ro → cómo votó el público → créditos.
5. La ceremonia avanza sola. Desde la pestaña **Show** puedes pausar (barra espaciadora), adelantar (→), regresar (←), repetir una escena o saltar a cualquiera. Con la tecla **C** ocultas o muestras la cabina.
6. Si el 2do lugar no está conectado, el admin elige por él tocando la tarjeta del premio en el escenario. Igual con el botón **GIRAR** de las ruletas.

### Participantes
En **Participantes** puedes agregar, editar (apodo, emojis, efecto de entrada), reordenar, desactivar (deja de competir) o eliminar a alguien. El historial conserva a quien elimines.

### Premios
En la cabina, pestaña **Premios**: edita la **ruleta del 1er lugar** (2 a 10 premios) y los **premios del 2do lugar** (2 a 8; el 3ro gira con los que queden). Cada premio tiene emoji, nombre y un texto corto para la ruleta; se pueden agregar, borrar y reordenar, y hay un botón para volver a los originales. Todos los premios de una ruleta tienen la misma probabilidad.

Los premios se congelan al presionar **Iniciar ceremonia**: editarlos a media ceremonia no la cambia, y el historial conserva los premios entregados aunque después los borres. Los premios nuevos celebran con una lluvia de su emoji.

## Puesta en marcha (una sola vez)

### 1. Firebase (gratis, plan Spark)
1. Entra a <https://console.firebase.google.com> → **Agregar proyecto** (puedes desactivar Analytics).
2. **Compilación → Realtime Database → Crear base de datos** (la ubicación da igual) → modo bloqueado.
3. En la pestaña **Reglas**, pega el contenido de [`database.rules.json`](database.rules.json) → **Publicar**.
4. **Compilación → Authentication → Comenzar** y en **Método de acceso** habilita:
   - **Anónimo**
   - **Correo electrónico/contraseña**
5. En **Authentication → Usuarios → Agregar usuario**: correo `admin@the-modscars.app` y **la contraseña que quieras para la cabina**. Hazlo de inmediato: las reglas confían en ese correo.
6. **Configuración del proyecto (⚙️) → Tus apps → `</>` (Web)** → registra la app (sin Hosting) y copia el objeto `firebaseConfig` en [`src/config.ts`](src/config.ts). Esa configuración no es secreta; la seguridad está en las reglas.
7. **Authentication → Configuración → Dominios autorizados → Agregar dominio**: `<usuario>.github.io`.

### 2. GitHub Pages
1. En el repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Cada `push` a `main` compila, corre las pruebas y publica automáticamente (pestaña **Actions**).

## Desarrollo local

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # pruebas de la lógica de empates y premios
npm run build
```

Ensayo automático (cabina + 2 espectadores, guarda capturas): ver instrucciones al inicio de [`scripts/e2e.cjs`](scripts/e2e.cjs).

Si `apiKey` en `src/config.ts` está vacío, la app corre en **MODO LOCAL**: sin Firebase, sincroniza pestañas del mismo navegador (contraseña de admin: `modscars`). Sirve para ensayar abriendo `#/admin` en una pestaña y el escenario en otras.

## Personalizar
- **Audio**: la música de fondo son recortes de "Feel It" (The Tamperer ft. Maya), uno por cada parte de la ceremonia, con los drops sincronizados a las revelaciones. Los efectos se sintetizan en el navegador. Detalles y cómo cambiarlos: [`public/audio/README.md`](public/audio/README.md).
- **Premios**: `src/logic.ts` (`FIRST_WHEEL`, `SECOND_POOL`). Si cambias los ids, actualiza también las reglas.
- **Efectos por participante**: `personFx` en `src/lib/particles.ts`.

## Estructura
```
src/
  backend.ts      Firebase o modo local (misma interfaz)
  logic.ts        empates, guion de la ceremonia, premios, medallero (+ pruebas)
  stage.ts        sincronización de escenas + "director" que corre en la cabina
  scenes/         cada escena de la ceremonia (GSAP)
  lib/            fondo WebGL, partículas, audio, estatuilla, emojis
  hud.ts          entrada, reacciones, predicción
  chat.ts         chat en vivo (panel plegable; la cabina puede borrar)
  admin.ts        cabina
  salon.ts        salón de la fama
database.rules.json  reglas de seguridad de Firebase
```

## Créditos
- Emojis: [Twemoji](https://github.com/jdecked/twemoji), © Twitter/X y colaboradores, licencia CC-BY 4.0. Se usan como imágenes para que todos los vean igual (Windows no dibuja banderas).
- Tipografías: Unbounded y Chakra Petch (SIL Open Font License), vía Fontsource.
- Animación: GSAP.
