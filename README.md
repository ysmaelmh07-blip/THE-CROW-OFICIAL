# THE CROW

Panel del team, conectado a la Realtime Database `tcorganizacion`.

## Publicarlo

En la consola de Firebase (proyecto tcorganizacion):

1. Configuración del proyecto > Tus apps > **Web** (`</>`) > registra la app.
2. **Authentication** > Método de acceso > activa **Google**.

En tu laptop, con Node.js 22 o superior, dentro de esta carpeta:

    npm install -g firebase-tools
    firebase login
    firebase deploy

`firebase deploy` sube la página y **reemplaza las reglas** de la base de datos por las de `database.rules.json`.
No hace falta pegar claves: la página toma la configuración desde Firebase Hosting.

## Ser moderador

1. Abre https://tcorganizacion.web.app, entra con Google y pide unirte.
2. Toca **Soy moderador** y escribe la contraseña.

La contraseña está en `database.rules.json` (aparece dos veces). Para cambiarla, edita ambas y ejecuta `firebase deploy`.
Quien la sepa puede volverse moderador, aunque antes lo hayas quitado. No compartas esa carpeta ni ese archivo con jugadores.

## Quién puede qué

| Moderador | Jugador |
|---|---|
| Edita información y plantilla | Llena y actualiza sus propios datos |
| Aprueba miembros | - |
| Pasa lista | Ve solo su asistencia |
| Ve y borra cualquier partida | Anota y borra las suyas |
| Publica consejos | Ve los del team y los suyos |
| Usa el recomendador | - |

## Notas

- Hay menores en el team: no agregues teléfonos, direcciones, edades ni nombres reales.
- El recomendador es un cálculo con los datos del team, no una IA generativa.
