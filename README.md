# Camerapp

Microaplicación web de cámara con sello de tiempo, fecha capitalizada, geolocalización inversa (GPS), nota opcional y marca de agua estampada directamente en el archivo JPG.

- **Demo en vivo:** https://camarahenry.vercel.app
- **Repositorio:** `henry04/microapp-camara`
- **Autor:** Henry Flores (`Desarrollado por: Henry :)`)

## Características

- **Sello moderno en vivo y en captura:** hora compacta (`HH:MM`), divisor vertical, fecha corta con día y mes en mayúscula inicial (ej. `27 de Dic 2026` / `Dom`), franjas oscuras semitransparentes para nota y dirección, y coordenadas debajo.
- **Geolocalización automática y refrescable:** obtiene latitud/longitud con la API de Geolocalización del navegador y resuelve la dirección mediante Nominatim (OpenStreetMap).
- **Nota opcional en tiempo real:** campo de texto para etiquetas o reportes (ej. `Lab 3`, inspección, etc.) reflejado en la vista previa y en el `<canvas>`.
- **Cambio de cámara:** alterna entre cámara trasera (`environment`) y frontal (`user`).
- **Adaptación a retrato y horizontal (`landscape`):** reorganiza controles, etiquetas y modal de vista previa para no tapar el encuadre al girar el dispositivo.
- **Exportación local:** renderiza la foto final en `<canvas>` con marca de agua en la esquina superior derecha y descarga un JPG (`foto-sello-<timestamp>.jpg`).

## Estructura del proyecto

Los archivos se mantienen en la raíz del repositorio para simplificar el despliegue estático:

```text
microapp-camara/
├── index.html   # Estructura de cámara, sello (.overlay), controles y modal de vista previa
├── styles.css   # Estilos base, diseño del sello, vista previa y media queries landscape
└── app.js       # Cámara, reloj/fecha, GPS + Nominatim, renderizado en Canvas y descarga
