# Audio

La música de fondo son recortes de **"Feel It" (instrumental) – The Tamperer ft. Maya**,
editados para cada parte de la ceremonia. Los efectos (redoble, aplausos, golpes…)
se generan en el navegador.

## Los recortes de la canción

| Archivo | Parte de la canción | Dónde suena |
|---|---|---|
| `musica-lobby.mp3` | groove de 0:45 (loop de 60 s) | Espera, nominados, elección del 2do, votos |
| `musica-apertura.mp3` | 1:27 → 1:52; el drop cae en el segundo 3.3 | Apertura: el drop golpea justo cuando sale el logo |
| `musica-tension.mp3` | intro de 0:04 (loop de 7.5 s) | Empates y giro de las ruletas |
| `musica-revelacion.mp3` | 0:10 → 0:37; el drop cae en el segundo 5.3 | Revelación del 3ro y del 2do: el drop cae al decir el nombre |
| `musica-primer-lugar.mp3` | 2:12 → 2:52; el drop final cae en el segundo 10 | Revelación del 1er lugar: el drop final cae al decir el nombre |
| `musica-triunfo.mp3` | drop final de 2:22 (loop de 30 s) | Ruleta del campeón y premio ganado en la ruleta |
| `musica-creditos.mp3` | 1:52 → final (83 s) | Créditos |

Los recortes que no se repiten (apertura, revelaciones, créditos) van **amarrados a la
escena**: si alguien entra tarde, la canción arranca en el punto exacto en el que va;
si el admin pausa, se calla, y al reanudar vuelve a entrar sincronizada. El "drop"
coincide con el momento en que aparece el nombre del ganador.

## Cambiar un audio

1. Copia el archivo (MP3/OGG/WAV) a esta carpeta (`public/audio/`).
2. Regístralo en `audio.config.json` con el nombre del cue. Hay dos formas:

```json
{
  "drumroll": "redoble.mp3",
  "music-lobby": { "file": "musica-lobby.mp3", "loop": true, "loopEnd": 60, "gain": 0.75 },
  "music-reveal": { "file": "musica-revelacion.mp3", "loop": false }
}
```

- `"loop"`: `true` = se repite (por defecto). `false` = suena una vez, sincronizada con la escena.
- `"loopEnd"`: segundo en el que el loop regresa al inicio (opcional).
- `"gain"`: volumen relativo (1 = normal).

Si quitas un cue `music-*` del archivo, esa parte vuelve a la música sintetizada.
En `music-reveal`, el golpe de la escena cae en el segundo **5.3** del archivo; en
`music-reveal1` (1er lugar), en el **10**; y en `music-opening`, en el **3.3**.
Si cambias esos archivos, haz que el drop caiga ahí.

## Cues disponibles

| Cue | Cuándo suena |
|---|---|
| `music-lobby` | Música de espera, nominados, votos (en loop) |
| `music-tension` | Cama de tensión antes de cada revelación (en loop) |
| `music-triumph` | Ruleta del campeón y después de cada giro (en loop) |
| `music-opening` | Apertura (una vez, sincronizada) |
| `music-reveal` | Revelación del 3ro y del 2do (una vez, sincronizada) |
| `music-reveal1` | Revelación del 1er lugar (una vez, sincronizada) |
| `music-credits` | Créditos finales |
| `riser` | Subida antes del logo y del 1er lugar |
| `impact` / `boom` | Golpe de revelación (boom = 1er lugar) |
| `drumroll` | Redoble |
| `fanfare` | Fanfarria del ganador / premio |
| `sting` | Golpe de metales al anunciar un lugar |
| `applause` | Aplausos |
| `crash` | Platillo |
| `heartbeat` | Latido antes del 1er lugar |
| `whoosh` | Transiciones |
| `stamp` | Sellos del 1er lugar, entrada de nominados |
| `sparkle` | Brillos |
| `glitch` | Texto que se descifra |
| `buzz` | Alarma de empate |
| `tick` | Ruleta y desempate (cada segmento) |
| `select` | Clic en botones |
| `pop` | Reacciones del público |
