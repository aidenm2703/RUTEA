---
name: RUTEA Bitácora de Naturaleza
colors:
  surface: '#F4F9F7'
  surface-dim: '#D2EADB'
  surface-bright: '#FCFDFE'
  surface-container-lowest: '#FCFDFE'
  surface-container-low: '#EFF7F3'
  surface-container: '#E7F2EC'
  surface-container-high: '#DCF0DF'
  surface-container-highest: '#D5C8B8'
  on-surface: '#173F4A'
  on-surface-variant: '#46616A'
  inverse-surface: '#173F4A'
  inverse-on-surface: '#FCFDFE'
  outline: '#46616A'
  outline-variant: '#D5C8B8'
  surface-tint: '#2F6E49'
  primary: '#2F6E49'
  on-primary: '#FFFFFF'
  primary-container: '#215236'
  on-primary-container: '#DCF0DF'
  secondary: '#5B9667'
  on-secondary: '#FFFFFF'
  secondary-container: '#DCF0DF'
  on-secondary-container: '#215236'
  tertiary: '#2A7992'
  on-tertiary: '#FFFFFF'
  tertiary-container: '#19566B'
  on-tertiary-container: '#EAF5FA'
  error: '#BA1A1A'
  on-error: '#FFFFFF'
  error-container: '#FFDAD6'
  on-error-container: '#93000A'
  background: '#F4F9F7'
  on-background: '#173F4A'
typography:
  display-lg:
    fontFamily: Epilogue
    fontSize: 56px
    fontWeight: '800'
    lineHeight: 64px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Epilogue
    fontSize: 36px
    fontWeight: '800'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Epilogue
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Epilogue
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Epilogue
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Epilogue
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 30px
    letterSpacing: 0em
  title-lg:
    fontFamily: Epilogue
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: 0em
  title-md:
    fontFamily: Epilogue
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
    letterSpacing: -0.005em
  body-md:
    fontFamily: Inter
    fontSize: 15px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-sm:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Epilogue
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.04em
  label-md:
    fontFamily: Epilogue
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.06em
  label-sm:
    fontFamily: Inter
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.08em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 1rem
  margin: 2rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

> Fuente de verdad: los tokens de `Frontend/src/index.css` (`:root`). Este documento describe lo que la app usa hoy. Si cambias un color en el código, actualiza esta ficha.

## Brand & Style

Bitácora de naturaleza: un cuaderno de campo digital para eco-viajeros, naturalistas y viajeros conscientes en Costa Rica. La interfaz evoca papel de cuaderno editorial, sellos postales, cartografía y registros de campo, con una utilidad digital clara.

### Aesthetic Foundation
- **Papel editorial:** superficies claras de papel mint y marfil, con una textura sutil de grano. No se usan fondos planos y estériles.
- **Cartografía archivística:** sellos, notas de coordenadas, márgenes con datos de latitud y longitud, y fichas catalogadas.
- **Notas de campo:** títulos expresivos en Epilogue, cuerpo legible en Inter y anotaciones manuscritas en Caveat para observaciones puntuales.

## Colors

La paleta sale de los biomas de Costa Rica: bosques de Monteverde, lagunas, cielos del Pacífico y tierra volcánica.

### Strategic Color Roles
- **Primary `#2F6E49` (Bosque):** navegación principal, acciones principales y botones de acción. Hover y énfasis fuerte usan `#215236`.
- **Secondary `#5B9667` (Musgo):** taxonomías de flora, insignias ecológicas y estados de conservación. Acentos frescos: `#8CC47D`.
- **Tertiary `#2A7992` (Laguna):** agua, rutas GPS, puntos náuticos y controles hidrográficos. Versión profunda: `#19566B`.
- **Sage `#DCF0DF`:** chips suaves, pastillas de metadatos y callouts sutiles.
- **Mist `#89C2D4` y Sky `#C8E7F4` / `#EAF5FA`:** atmósfera, clima y fondos de información meteorológica.
- **Earth `#946B49`:** bordes de sellos, separadores tipo costura y detalles de encuadernación.
- **Terracotta `#B8603C`:** acento cálido de llamada a la acción secundaria y foco de atención.
- **Paper `#F4F9F7`:** lienzo principal, con fondo degradado mint y celeste en `body`.
- **Ivory `#FCFDFE`:** tarjetas elevadas, fichas de especímenes y campos de entrada.
- **Sand `#D5C8B8`:** divisores, pliegues de mapa, pistas de barras segmentadas y bordes de tablas.
- **Night `#173F4A`:** tinta principal para títulos, texto de alto contraste y encabezados estructurales.

### Modo nocturno
Se activa con `data-theme="dark"`. Usa tonos de noche en lugar del papel claro (`--rutea-night` `#173F4A`, `#0E2931` como base y `#386641` como primario, ver `DarkTheme.css`).

## Typography

- **Epilogue (títulos y etiquetas):** carácter editorial y de expedición. Pesos 600 a 800.
- **Inter (cuerpo y datos):** legibilidad para notas, descripciones y tablas de altitud.
- **Caveat (anotaciones manuscritas):** solo para observaciones puntuales. Se usa en cursiva con tono `#2A7992` o `#946B49`.

## Layout & Spacing

El diseño se basa en una cuadrícula editorial que recuerda a un cuaderno abierto.

### Grid & Breakpoints
- **Escritorio (1024px+):** cuadrícula fluida de 12 columnas, `margin: 2rem`, `gutter: 1.5rem`. Ancho máximo de contenido: 1280px.
- **Tableta (768px - 1023px):** 8 columnas, `margin: 1.5rem`, `gutter: 1.25rem`.
- **Móvil (< 768px):** 4 columnas, `margin-sm: 1rem`. Las postales ocupan todo el ancho.

### Spacing Rhythm
Múltiplos de 8px (0.5rem) para intervalos macro y de 4px (0.25rem) para ajustes finos en insignias y sellos.

## Elevation & Depth

Sin sombras digitales duras. Se usa apilado de materiales: papel sobre papel, bordes impresos y reglas en relieve.

### Material Stacking
1. **Base (cuaderno):** `#F4F9F7` con grano de papel.
2. **Divisores y pliegues:** `#D5C8B8` para pestañas laterales, secciones plegables y márgenes de metadatos.
3. **Tarjetas y fichas:** `#FCFDFE`, con sombra de papel: `0 2px 8px -1px rgba(23, 63, 74, 0.08), 0 1px 3px 0 rgba(23, 63, 74, 0.04)`.
4. **Elevado (arrastre o activo):** `0 12px 28px -6px rgba(23, 63, 74, 0.16), 0 4px 10px -2px rgba(23, 63, 74, 0.06)`.
5. **Sellos y badges:** borde de 1px en `#946B49` al 40% o en `#5B9667` al 30%.

### Movimiento
Curva principal `cubic-bezier(0.22, 1, 0.36, 1)`. Con `prefers-reduced-motion: reduce` las animaciones se reducen a su estado final.

## Shapes

Geometría suave y recortada: radio base `0.25rem`, tarjetas `0.5rem`, contenedores prominentes `0.75rem`. Los círculos y las pastillas se reservan para sellos circulares, indicadores taxonómicos y chips.

## Components

### Buttons & Interactive Controls
- **Primario:** fondo `#2F6E49` con texto `#FCFDFE`, radio `0.25rem`. Al presionar escala a 0.97.
- **Secundario:** borde de 1.5px en `#946B49` sobre `#FCFDFE`, texto `#173F4A`. Al pasar el cursor, tinte `#DCF0DF`.
- **Controles de ruta:** `#2A7992` con bordes de pastilla para navegación en mapa.
- **Foco:** contorno de 2.5px en `#2F6E49` con anillo `#DCF0DF`.

### Chips & Taxa Badges
- **Estado y bioma:** fondo `#DCF0DF` con texto `#2F6E49`, `label-sm` en mayúsculas.
- **Elevación y ríos:** fondo `#89C2D4` al 20% con texto `#2A7992`.

### Cards & Collectible Postcards
- **Ficha de espécimen y ruta:** `#FCFDFE` con borde de 1px `#D5C8B8`, margen superior reservado para IDs de catálogo (`#CR-NAT-104`).
- **Postal:** marco dentado o de doble línea en `#946B49`, sellos de tinta simulados.
- **Énfasis lateral:** no se usan barras laterales de acento sobre cajas redondeadas. El énfasis se logra con borde completo y un fondo tintado.

### Form Inputs & Text Fields
- **Campos:** `#FCFDFE` con borde de 1px `#D5C8B8`. En foco: borde de 1.5px `#2F6E49` y anillo `#DCF0DF`.
- **Placeholder:** tono tinta atenuado (`#46616A`).

### Checkboxes & Radios
- **Checkbox:** cuadrado con radio `0.15rem`, borde de 1.5px `#946B49`. Activo: relleno `#2F6E49` con check `#FCFDFE`.
- **Radio:** círculo con punto interior `#5B9667`.

### Domain-Specific Components
- **Bloque de nota de campo:** contenedor con borde izquierdo punteado `2px dashed #946B49`, fondo arena y texto en cursiva.
- **Cajón de cartografía plegable:** pestañas `#D5C8B8` y contornos topográficos en `#2A7992`.
