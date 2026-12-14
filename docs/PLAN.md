# 🏆 The Modscars: plan de desarrollo

> Estado: **v3 — construido y probado**. Ver [PENDIENTES.md](PENDIENTES.md) para lo que falta configurar.

## 1. Decisiones ya tomadas

| Tema | Decisión |
|---|---|
| Hosting | GitHub Pages (repo público, $0) |
| Tiempo real | Firebase plan Spark ($0): Realtime Database + Auth. Hasta 100 conexiones simultáneas |
| Admin | Contraseña simple (ver §4: por dentro será una cuenta de Firebase, así no se puede saltar desde el código) |
| Identidad | Por confianza: cada quien elige su nombre de la lista o entra como invitado |
| 2do ausente | El admin puede elegir el premio por él |
| Empates | Cualquier tipo: en cualquier puesto, de 2 o más personas (incluso 4+ empatados en 3ro) |
| Historial | Sí, con salón de la fama y **medallero** (oros → platas → bronces) |
| Audio | Base sintetizada en el navegador (el entorno donde programo no puede descargar de Freesound/Pixabay) + `audio.config.json` para reemplazar cualquier sonido por un MP3 tuyo |
| Estética | Premiación nocturna estilo *The Game Awards*: neón, láseres, cromo, hologramas (diseño propio, sin logos ni marca de ese evento ni de Fortnite). Estatuilla propia: **el Modscar**, un moderador dorado con martillo de baneo |
| Ritmo | Automático + control: corre solo, el admin puede pausar, adelantar o repetir escena |
| Público | Reacciones flotantes anónimas tipo Meet/Zoom (sin nombres) + predicción de quién gana el 1er lugar (sin reconocimientos: sólo se muestra cómo votó el público) |
| Ruletas | Las gira el ganador desde su PC (el admin puede girar por él) |
| Datos por edición | Solo lugares y empates. Todos los participantes activos son nominados |

## 2. Stack técnico

- **Vite + TypeScript** (sin framework pesado): build estático que GitHub Pages sirve tal cual.
- **GSAP** para las líneas de tiempo cinematográficas (gratis, incluso plugins).
- **Canvas/WebGL propio** para el fondo vivo: shader de niebla volumétrica, láseres, partículas de emoji. Nada de colores planos: todo con gradientes que se mueven, bloom, grano y aberración cromática.
- **Howler.js** para el audio (música de fondo con *ducking*, efectos, volumen global y botón de silencio).
- **Emojis como imágenes** (Noto Color Emoji, licencia Apache 2.0). **Importante:** Windows NO dibuja banderas 🇦🇷 🇮🇱 (salen letras "AR", "IL") y 🫃 no se ve en sistemas viejos. Con imágenes, todos ven lo mismo.
- **Firebase JS SDK** (Realtime Database + Auth anónima + Auth email/contraseña para admin).
- **GitHub Actions** → build y deploy automático a Pages en cada push a `main`.
- **Playwright + emulador de Firebase** para probar con varias "PCs" a la vez (admin + 3 espectadores) antes de cada release.

## 3. Pantallas

1. **Entrada ("Alfombra roja")**: "¿Quién eres?" Grid con los participantes (emoji + apodo) + botón "Soy invitado". Este clic también desbloquea el audio (los navegadores no dejan sonar nada sin un clic previo).
2. **Escenario (en vivo)**: la ceremonia, igual para todos. Barra inferior: reacciones, volumen, quién está conectado.
3. **Panel admin** (`/#/admin`, con contraseña):
   - Participantes: agregar / editar (apodo + emojis) / desactivar / eliminar.
   - Nueva edición: número automático, fecha y resultados (arrastrar a 1ro/2do/3ro; marcar empates agrupando).
   - Control del show: Iniciar, Pausa, Siguiente escena, Repetir escena, "Elegir por el 2do", "Girar por el ganador", Reiniciar edición.
   - Editar o borrar ediciones pasadas del historial.
4. **Salón de la fama** (`/#/salon`): medallero acumulado, ediciones pasadas y premios ganados por persona.

## 4. Arquitectura en vivo (cómo se sincroniza)

- Un único documento `show/` en Firebase con la **escena actual + la marca de tiempo del servidor** de cuándo empezó. Cada navegador calcula en qué segundo de la animación va. Así todos ven lo mismo al mismo tiempo, y quien entra tarde cae justo en el punto actual.
- **Sorteos (desempates y ruletas)**: el resultado se calcula una sola vez con `crypto.getRandomValues` (aleatorio criptográfico, probabilidades exactamente iguales) y se guarda con una transacción. Después, todos animan hacia ese resultado. Nadie puede "girar dos veces".
- **Seguridad**: el admin escribe la contraseña; por dentro es una cuenta de Firebase (el correo va fijo en el código). Las reglas de la base de datos sólo dejan a esa cuenta cambiar resultados y escenas. Los espectadores (auth anónima) sólo pueden escribir su presencia, sus reacciones, su predicción y, si es su turno, la elección del 2do lugar o el botón de girar.
- **Presencia**: `.info/connected` + `onDisconnect`, para mostrar quién está en las "butacas".
- **Reacciones**: con límite de frecuencia por usuario, para que nadie sature la pantalla.

### Estructura de datos (borrador)
```
participants/{id}: { name, emojis[], active, order }
editions/{n}: { date, results: [[idA],[idB,idC],...] (grupos ordenados; un grupo con más de uno = empate),
                tiebreaks, final: {first, second, third}, prizes: {...}, predictions: {...} }
show: { edition, scene, sceneStartedAt, paused, pausedAt, payload }
presence/{uid}: { as: participantId | "guest", guestName?, online }
reactions/{pushId}: { uid, emoji, at }      (se limpian solas)
```

## 5. Guion de la ceremonia (propuesto, por confirmar)

| # | Escena | Qué pasa |
|---|---|---|
| 0 | **Pre-show** | Cuenta regresiva, butacas llenándose con emojis, predicciones abiertas, música de ambiente |
| 1 | **Apertura** | Apagón → láseres → el logo "THE MODSCARS" se arma en cromo/neón. "Edición #N" |
| 2 | **Nominados** | Cada participante entra con su efecto de emoji (ver §6) y un golpe de sonido. Se cierran las predicciones |
| 3 | **Empate (si hay)** | "⚠️ EMPATE DETECTADO". Duelo animado entre los empatados (sus emojis chocan, tragamonedas, moneda al aire) que decide el orden |
| 4 | **3er lugar** | Redoble → revelación → lluvia de su emoji |
| 5 | **2do lugar** | Revelación → **elige su premio** desde su PC (el admin puede elegir por él) |
| 6 | **Ruleta del 3ro** | Ruleta con los premios del 2do, menos el que ya eligió el 2do. La gira el 3ro |
| 7 | **1er lugar** | Apagón total, foco, redoble largo → revelación épica → trofeo + "+15 min de break" |
| 8 | **Ruleta del 1ro** | 6 premios con la misma probabilidad. La gira el 1ro. Animación propia por premio |
| 9 | **El público votó** | Barras con el % de votos por participante para el 1er lugar (anónimo) |
| 10 | **Créditos** | Resumen del podio + medallero actualizado. Fin |

## 6. Efectos por participante (propuesta)

| Participante | Emoji | Efecto de entrada |
|---|---|---|
| El Pelafustan | 🍦 | Helado que gotea y derrite el texto |
| Iguano | 🦎 | Iguana que trepa por la tarjeta; ondas de calor |
| Mr. Crown | 👑 | Corona que cae y rebota sobre el nombre, destellos |
| Pastiseta | 🍪🇦🇷 | Lluvia de galletas con cielo celeste y blanco y sol de mayo |
| Ivanobitch | 🫃 | Panza que se infla en pulsos, "latido" en el audio |
| El Twink | 🦈 | Aleta de tiburón que cruza la pantalla, olas de neón |
| An OrfAnita | 🐰🍌 | Conejo que rebota entre plátanos |
| Golden Rocha | 🧰🪙 | El cofre se abre y lanza monedas doradas |
| El Isreali | 🇮🇱✡️ | Estrella que gira y lanza rayos azules y blancos |
| Lucifer | 🚬♋ | Humo de cigarro que forma el ♋, brasas |

Los participantes nuevos que agregue el admin usan un efecto genérico (explosión o lluvia de su emoji), salvo que se programe uno propio.

## 7. Premios

**1er lugar (fijo):** +15 min de break · Trofeo simbólico · **Ruleta** (1/6 cada uno):
| Premio | Animación |
|---|---|
| Pizza Little Caesars | 🍕 lluvia de rebanadas, queso estirándose |
| $100 MXN | 💵 billetes volando, contador de caja registradora |
| 2x1 boletos de cine | 🎬🍿 claqueta + palomitas explotando |
| 'Cachibache' de Olguin | 🧸🌀 fidget toys girando y rebotando (spinners, resortes, cubos) |
| Café + postre | ☕🍰 vapor + rebanada de pastel |
| Juntar lunch y break | 🥪⏰ los dos bloques se fusionan en uno largo |

**2do lugar (elige):** 15 min de break · Un snack extra · Elegir fecha y temática del Dose (la hora de convivencia) · 10 a 20 min de silencio en la oficina (el ganador decide cuánto al usarlo).
**3er lugar (ruleta):** los mismos del 2do, menos el que eligió el 2do (3 opciones con la misma probabilidad).

## 8. Audio

- Música: loop de ambiente para el pre-show, tema de apertura, cama de tensión para las revelaciones y fanfarria para el 1ro.
- Efectos: redoble, golpe de platillo, *whoosh*, láser, tic de ruleta (con desaceleración real), aplausos, el sonido propio de cada premio.
- Fuente: Freesound y Pixabay (CC0 o licencia libre), con los créditos en el repo. Carpeta `public/audio/custom/` y un archivo `audio.config.json` para que reemplaces o agregues los tuyos sin tocar código.
- Respaldo: si un archivo no carga, se usa un sonido sintetizado.

## 9. Fases de trabajo

1. **Setup**: repo, Vite/TS, workflow de Pages, proyecto Firebase (tú lo creas y yo te guío), reglas de seguridad.
2. **Datos + admin**: CRUD de participantes, captura de edición y empates, lógica de desempate con pruebas unitarias.
3. **Motor en vivo**: máquina de escenas sincronizada, presencia, pausa/adelantar/repetir.
4. **Escenario visual**: fondo WebGL, tipografía, transiciones y las 10 escenas.
5. **Interacciones**: elección del 2do, ruletas, reacciones, predicciones.
6. **Audio**: integración y mezcla.
7. **Salón de la fama**.
8. **Ensayo general**: pruebas en varias ventanas a la vez, Chrome/Edge/Firefox, rendimiento en laptops modestas, deploy.

## 10. Pendiente de tu lado
1. Crear un repo vacío y público en GitHub y conectar GitHub en claude.ai/connect-github.
2. Crear el proyecto de Firebase (te guío; la contraseña de admin la registras tú, nunca por chat).

Mientras tanto la app funciona en **modo local**: sin Firebase, sincroniza pestañas del mismo navegador, para ensayar.
