# Audios propios

Toda la música y los efectos se generan en el navegador. Para reemplazar cualquiera
por un archivo tuyo (MP3/OGG/WAV):

1. Copia el archivo a esta carpeta (`public/audio/`).
2. Agrégalo en `audio.config.json` con el nombre del cue:

```json
{
  "drumroll": "redoble.mp3",
  "fanfare": "fanfarria.mp3",
  "music-lobby": "musica-espera.mp3"
}
```

## Cues disponibles

| Cue | Cuándo suena |
|---|---|
| `music-lobby` | Música de espera, nominados, votos (en loop) |
| `music-tension` | Cama de tensión antes de cada revelación (en loop) |
| `music-triumph` | Apertura, 1er lugar, ruletas (en loop) |
| `music-credits` | Créditos finales (en loop) |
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
