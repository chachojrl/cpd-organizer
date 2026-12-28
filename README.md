# CPD organizer

Mapa 3D de un CPD: racks, equipos con sus puertos, cables e IPs. Se construye a mano, colocando modelos del catálogo y conectando puerto con puerto.

## Arrancar

Hace falta Node.js 22 o posterior.

```bash
npm install
```

```bash
npm run dev
```

Abre la dirección que aparece en la terminal. La primera vez verás una sala de ejemplo con datos inventados.

## Uso

- **Añadir equipo:** elige un modelo en el catálogo y haz clic en el hueco del rack.
- **Conectar:** haz clic en un puerto, pulsa «Conectar un cable» y haz clic en el puerto de destino. En verde, los que encajan.
- **Seguir un cable:** haz clic en él y pulsa «Seguir el cable».
- **Tarjetas:** en la ficha del equipo se elige qué hay en cada ranura; sus puertos aparecen en el modelo.
- **Etiquetas:** en amarillo lo que está sin verificar; en blanco lo comprobado.
- **Excel de IPs:** en Archivo se puede importar como borrador. Las columnas de usuario y contraseña se descartan.

## Ping

En «Direcciones IP», el botón de ping sale del ordenador donde se ejecuta `npm run dev`, así que hay que estar conectado a la VPN en ese mismo ordenador. No funciona en la copia de un solo archivo.

## Datos

El proyecto se guarda en el navegador. Usa Archivo para guardar una copia `.cpd.json` y abrirla en otro equipo.

**No subas al repositorio el Excel ni copias del CPD real.** `.gitignore` ya excluye `*.xlsx`, `*.xls`, `*.cpd.json` y `/privado`.

## Modelos

Están en `src/catalogo.ts`, en milímetros. La posición de los puertos traseros de servidores y cabinas es aproximada; conviene corregirla con fotos.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm test` | Pruebas |
| `npm run build` | Comprueba tipos y genera `dist` |
| `npm run build:archivo` | Genera un único HTML en `dist-archivo` |
