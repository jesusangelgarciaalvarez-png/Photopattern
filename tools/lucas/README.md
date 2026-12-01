# Carrito de Luca-S

`src/data/lucas-dmc.json` relaciona cada código DMC con su producto en luca-s.com, para que el
botón "Abrir mi carrito en Luca-S" llene el carrito con todos los hilos y la tela del patrón.
Solo se agregan los hilos que estaban disponibles cuando se generó el archivo; los demás se
listan para comprarlos en Amazon.

Actualizar (conviene hacerlo cada semana, la disponibilidad cambia):

    node --use-env-proxy tools/lucas/build-map.mjs   # o simplemente: node tools/lucas/build-map.mjs

Comisión de afiliado: cuando Luca-S te dé tu enlace/código, pon en Cloudflare Pages la variable
`VITE_LUCAS_QUERY` con lo que va después del "?" (por ejemplo `ref=photopattern`).
`VITE_LUCAS=off` oculta el botón.
