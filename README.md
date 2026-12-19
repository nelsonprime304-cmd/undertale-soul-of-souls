# UNDERTALE: SOUL OF SOULS *(Las Ruinas · Determinación Viral)*

> **Un híbrido 3D en Three.js entre RTS de Infección y Undertale Clásico ambientado únicamente en las Ruinas, donde la Determinación es contagiosa y Frisk porta el *Alma de las Almas* (roja con rojo encima y halo carmesí alrededor que se vuelve más fuerte con cada minuto y cada combate).**

---

## El Giro al Canon de Toby Fox: Determinación Viral
En esta línea temporal modificada, **la Determinación es un fenómeno contagioso**. Al caer Frisk sobre la cama de Flores Doradas con el **Alma de las Almas**, el exceso de Determinación reacciona con el polen dorado y el polvo antiguo de las Ruinas, despertando una **Amalgamación Temprana Viral**:
- **Flowey** descubre horrorizado que tu Alma sobrescribió su archivo `SAVE` solo con respirar; sus raíces comienzan a beber la Determinación derretida en las sombras.
- **Toriel** sella la Puerta Pesada y convierte su Hogar en el último santuario mientras lucha entre temer el sol carmesí sobre tu pecho y esperar que puedas salvar a las Ruinas.
- **Napstablook**, incorpóreo, resiste el derretimiento físico y actúa como testigo melancólico de tus actos.

---

## Características Principales

### 1. Diorama 3D Vivo de las 8 Cámaras de las Ruinas (`Three.js` WebGL)
- **8 salas icónicas interconectadas en un solo mundo continuo 3D**:
  1. **Cama de Flores Doradas** (rayo de luz volumétrico, encuentro con Flowey, `SAVE ★`).
  2. **Entrada de las Ruinas** (escalinata doble morada, pila de hojas rojas, inscripción antigua y **Maniquí Amalgama**).
  3. **Sala de Interruptores y Púas** (acertijo clásico funcional: elevar púas bloquea y daña oleadas infectadas).
  4. **Salón de Froggit y Caramelos** (**Froggit Anciano**, cuenco interactivo de Caramelos Monstruo y encrucijada táctica).
  5. **Claro de Napstablook** (notas musicales flotantes, duelo/alianza con **Napstablook** y **Cinta Descolorida**).
  6. **Venta de Arañas** (puesto de Donas y Sidra de Araña, **Enviada Arácnida** y telarañas defensivas).
  7. **Mirador de Pilares Antiguos** (abismo con la silueta iluminada de la **Ciudad Antigua**, **Cuchillo de Juguete**, `SAVE ★` y Colmena Viral).
  8. **Hogar de Toriel y Sótano de la Puerta Pesada** (árbol oscuro otoñal, cabaña iluminada, **Tarta de Caramelo y Canela**, duelo con **Toriel** y confrontación final frente a la **Puerta Pesada**).
- **Sombreado y Ambientación**: texturas procedurales pixel-crisp con `bumpMap` y `roughnessMap`, sombras suaves (`PCFSoftShadowMap`), iluminación claroscuro dinámica por ruta, sombras de contacto (AO), halos parpadeantes en antorchas, hojas otoñales cayendo en 3D, neblina en el abismo y **recorte transparente dinámico de muros (cutaway)** para que Frisk y el Alma nunca queden ocultos.

### 2. El Alma de las Almas (OP y Evolutiva)
- Renderizada tanto en **3D** (corazón escarlata interno + corazón carmesí translúcido superpuesto + 2 a 7 anillos orbitales y estela luminosa carmesí) como dentro de la **Caja de Combate**.
- **Escala continua infinita**: crece pasivamente cada segundo, recibe una **Oleada Permanente cada 60 segundos** y salta tras cada duelo, purificación o eliminación.
- **3 Poderes OP adaptativos por ruta (`1`, `2`, `3`) + Golpe/Calma directo (`F`) + Dash (`Shift`)**:
  - **Pacifista**: *Pulso de Purificación*, *Cúpula de Empatía*, *Resonancia de Salvación*.
  - **Neutral**: *Pulso Carmesí*, *Barrera de Contención*, *Juicio de Equilibrio*.
  - **Genocida**: *Tajo Carmesí*, *Devorar Determinación*, *Aniquilación Carmesí*.

### 3. RTS de Infección Vivo + Todas las Mecánicas Base de Undertale
- **Contagio real en tiempo real**: los monstruos sanos expuestos acumulan *Carga de Determinación (`0–100%`)*, tiemblan, gotean y **mutan en vivo en Amalgamas** si no son purificados o evacuados.
- **Órdenes RTS sin HUD invasivo**: Reagrupar (`R`), Evacuar al Hogar de Toriel (`T`), construir en Pedestales (`B` — *Hoguera de Calma*, *Barricada de Púas*, *Telar de Seda*, *Pira Carmesí*) y Cámara Lenta Táctica (`Espacio`).
- **Caja de Combate Clásica de Undertale (`E` o clic en Jefes/Élites)**: `LUCHAR` (barra de precisión con multi-tajo carmesí OP), `ACTUAR` (acciones únicas que vuelven amarillo el nombre), `OBJETO` (inventario clásico), `PIEDAD` (`PERDONAR` purifica y recluta en el mapa 3D; matar entrega LV/EXP) y esquiva bullet-hell con **Resonancia Carmesí (`Espacio`/`Shift`)**.
- **3 Rutas Clásicas y Finales Completos**: **Pacifista** (*Amanecer en el Polvo*), **Neutral** (*Cicatriz de Piedra Morada* con permutaciones según sobrevivientes) y **Genocida** (*El Corazón Sobre Todos*).

### 4. HUD Ultra-Minimalista y Audio Procedural Web Audio
- Más del **95% de pantalla pura 3D**, sin pestañas ni paneles intrusivos: indicadores flotantes con degradado suave, íconos fantasma en esquina superior y minimapa plegable (`M`).
- Banda sonora procedural adaptativa (7 estados musicales + cama ambiental de caverna + voces de personajes y 14 efectos Web Audio sin archivos externos).

---

## Controles

| Acción | Tecla / Ratón |
|---|---|
| Mover a Frisk | `WASD` / Flechas / `Click Izq` |
| Interactuar / Guardar `★` / Iniciar Duelo | `E` / `Click Izq` |
| Golpe / Calma rápida del Alma | `F` |
| Poderes OP del Alma de las Almas | `1` · `2` · `3` |
| Impulso Carmesí (Dash) | `Shift` |
| Reagrupar aliados / Evacuar a Toriel | `R` / `T` (o `Click Der` baliza) |
| Construir en Pedestal cercano | `B` |
| Cámara 3D (orbitar / zoom / centrar) | Arrastrar `Click Der` / `Q` / Rueda / `C` |
| Cámara Lenta Táctica | `Espacio` |
| Mapa de Ruinas / Hoja del Alma e Inventario | `M` / `I` |
| Combate Clásico Undertale | Flechas/`WASD` · `Z`/`Enter`/Click Confirmar · `X` Volver · `Espacio`/`Shift` Resonancia |

---

## Ejecutar y Construir

```bash
npm install          # Instalar dependencias
npm run dev          # Servidor local Vite (http://127.0.0.1:5176)
npm test             # Suite automatizada Vitest (33 pruebas)
npm run typecheck    # Verificación estricta de TypeScript
npm run build        # Build de producción (dist/)
npm run build:single # Archivo HTML autocontenido portátil (dist-single/index.html)
```

Ver también [docs/LORE_AND_DESIGN.md](docs/LORE_AND_DESIGN.md).
