# MOBI frontend

Monorepo con npm workspaces.

```
apps/
  citizen-app/       App ciudadana: Expo (React Native) + Expo Router + TanStack Query
  admin-panel/       (por crear) Vue 3 + Vite
packages/
  design-tokens/     Colores, tipografia, espaciado. Lo UNICO compartido entre las apps
```

## citizen-app: primera vista

Pantallas: iniciar sesion, crear cuenta, confirmar correo; Inicio (buses en circulacion desde el
feed publico, estado del servidor, "Planear viaje" como proximamente); Mi accesibilidad (perfil +
consentimiento); Mi cuenta (datos, idioma, consentimientos, cerrar sesion). El alto contraste del
perfil cambia los colores de toda la app.

### Arranque

1. Backend corriendo (`npm run start:dev` o `npm run docker:full` en `mobi_backend`). Para ver buses,
   la ingesta debe estar publicando (`npm run docker:full`).
2. Variables:
   ```powershell
   cd apps/citizen-app
   copy .env.example .env.local
   ```
   Completar `EXPO_PUBLIC_COGNITO_REGION` y `EXPO_PUBLIC_COGNITO_CLIENT_ID` con los valores de
   `COGNITO_REGION` y `COGNITO_APP_CLIENT_ID` del `.env` del backend.
3. Desde la raiz de `mobi_frontend`:
   ```powershell
   npm install
   npm run citizen
   ```
4. En el celular, instalar **Expo Go** y escanear el QR. El celular y el PC deben estar en la misma wifi.

### Conexion celular -> backend

- Sin `EXPO_PUBLIC_API_URL`, la app llama a `http://<IP del PC>:3000` (la misma IP que usa Expo Go).
- El Firewall de Windows debe permitir conexiones entrantes al puerto 3000 (red privada).
- Emulador de Android: `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000`.
- Vista web: `npm run web -- --port 8082` (el 8081 lo ocupa `ingestion-receiver` del backend). El
  backend permite CORS desde `http://localhost:8082` (variable `CORS_ORIGINS`).

## Mapa: origen y destino

En la pestana Mapa se eligen buscando por nombre o tocando el mapa (o un paradero). Usa
`GET /journeys/places/search` y `/reverse`; la busqueda necesita Photon (ver
`mobi_backend/src/modules/journeys/README.md`). Tocar un punto vacio del mapa muestra su
direccion y permite usarlo como origen o destino. Aun no se planea la ruta entre ambos.

## Registro

Bienvenida (inicio de sesion) → Terminos y politica de datos (obligatorios) → Perfil de
accesibilidad (opcional, "Prefiero no compartirlo") → Correo y contrasena → Codigo. Las respuestas
viven solo en memoria (`src/registration/registration-draft.tsx`): nada llega al backend hasta que
la cuenta existe. Al confirmar el codigo la app inicia sesion y `RegistrationGate` envia
`POST /me/registration` y, si hay perfil, `PUT /me/accessibility-profile`. Si alguien inicia sesion
sin haber completado el registro (cerro la app a mitad, o cuentas anteriores a este cambio), la
app le vuelve a pedir terminos y perfil antes de mostrar Inicio.

### Autenticacion (provisional)

`src/auth/cognito.ts` llama a la API de Cognito con `fetch` y el flujo `USER_PASSWORD_AUTH`, que el
app client solo tiene habilitado en desarrollo (`enable_dev_auth_flow`). Asi la app corre en Expo Go.
Para el piloto se reemplaza ese archivo por Amplify Auth (flujo SRP) en un development build; el resto
de la app no cambia. El refresh token se guarda en el llavero/Keystore (`expo-secure-store`); el access
token solo en memoria.

### Verificar

```powershell
npm run typecheck
npx expo-doctor
```
