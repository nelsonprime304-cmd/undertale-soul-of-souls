# Biblia de Lore y Arquitectura — UNDERTALE: SOUL OF SOULS

## 1. El Punto de Divergencia Canónica: Determinación Viral
En el universo original de Toby Fox, la Determinación permanece confinada al alma humana o a experimentos controlados en el Laboratorio Verdadero.
En **SOUL OF SOULS**, una anomalía precede incluso la llegada a Snowdin:
- Frisk cae al Subsuelo portando un alma imposible: **el Alma de las Almas** (*un núcleo rojo vivo recubierto por una segunda capa carmesí y rodeado por anillos orbitales que absorben tiempo, memoria y conflicto*).
- Al tocar el lecho de Flores Doradas impregnadas por el polvo de Asriel y los rastros temporales de Flowey, la Determinación se desborda en forma contagiosa (**Determinación Viral**).
- Los cuerpos mágicos de las Ruinas comienzan a perder cohesión, derritiéndose en **Amalgamas Tempranas** que avanzan sala por sala hacia el **Hogar de Toriel**.

## 2. Las Tres Rutas en las Ruinas
1. **Ruta Pacifista — *Amanecer en el Polvo***
   - Cero muertes, purificación de cámaras/colmenas y redención en duelo clásico (Maniquí Amalgama, Napstablook, Enviada Arácnida, Toriel y Flowey · Raíz de Determinación).
   - El Alma de las Almas irradia calor estabilizador que devuelve la forma a los monstruos derretidos.
2. **Ruta Neutral — *Cicatriz de Piedra Morada***
   - Elecciones pragmáticas o incompletas entre contención, pérdida y supervivencia.
   - Epílogo dinámico construido a partir de a quién salvaste (Toriel, Napstablook, Arañas, total de salas purificadas y población sobreviviente).
3. **Ruta Genocida — *El Corazón Sobre Todos***
   - Absorción y aniquilación sistemática; los Puntos de Guardado muestran el conteo de almas temblando en las Ruinas hasta llegar a `* Pero nadie vino.`
   - La ambientación 3D, la viñeta y la banda sonora procedural se hunden en un claroscuro carmesí sombrío hasta la confrontación definitiva frente a la Puerta Pesada.

## 3. Arquitectura Técnica
- `src/core/`: contratos estrictos TypeScript (`types.ts`, `constants.ts`, `rng.ts`).
- `src/data/`: geometría y grafo navegable de las 8 cámaras (`chambers.ts`), narrativa literaria en español (`dialogues.es.ts`) y 6 encuentros clásicos (`encounters.ts`).
- `src/sim/`: progresión infinita del Alma (`soulEngine.ts`), contagio y amalgamación viva (`infection.ts`), IA RTS y estructuras (`rtsEngine.ts`), orquestador y guardado `localStorage` (`worldSimulation.ts`).
- `src/battle/`: motor de la Caja de Combate clásica (`battleEngine.ts`) y renderizador 640×480 con escenarios ambientales por jefe (`battleRenderer.ts`).
- `src/render3d/`: diorama 3D Three.js con `bumpMap`/`roughnessMap`, AO de contacto, antorchas con halos, abismo de la Ciudad Antigua, recorte dinámico de muros (`cutawayWalls`), 17 rigs 3D + Alma de las Almas con estela carmesí (`ruinsGeometry.ts`, `entities3d.ts`, `effects3d.ts`, `sceneController.ts`).
- `src/audio/`: sintetizador Web Audio 100% autocontenido (`soundEngine.ts`).
- `src/ui/`: HUD fantasma no invasivo (>95% pantalla libre), caja de diálogo con retratos animados, minimapa plegable y entrada unificada (`hudController.ts`, `inputController.ts`).
- `tests/`: 33 pruebas automatizadas Vitest cubriendo escalado del Alma, contagio/amalgamación, combate clásico, rutas y persistencia.
