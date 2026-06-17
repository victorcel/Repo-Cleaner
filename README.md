# GitHub Repo Cleaner

Aplicación web para listar y eliminar repositorios de GitHub en lote. El usuario pega un Personal Access Token (PAT), la app lista **todos** sus repositorios ordenados **del más viejo al más actual**, permite filtrar y seleccionar los que ya no necesita, y los elimina permanentemente a través de la API de GitHub.

> ⚠️ **Irreversible.** La eliminación de un repositorio en GitHub es permanente: se pierden issues, pull requests, stars, forks y el código. La app pide confirmación explícita antes de ejecutar cualquier borrado.

---

## Tabla de contenidos

- [Cómo funciona](#cómo-funciona)
- [Stack tecnológico](#stack-tecnológico)
- [Requisitos del token de GitHub](#requisitos-del-token-de-github)
- [Puesta en marcha](#puesta-en-marcha)
- [Estructura del proyecto](#estructura-del-proyecto)
- [API de la aplicación](#api-de-la-aplicación)
- [Capa de acceso a GitHub](#capa-de-acceso-a-github)
- [Frontend](#frontend)
- [Seguridad y manejo del token](#seguridad-y-manejo-del-token)
- [Manejo de errores](#manejo-de-errores)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Scripts disponibles](#scripts-disponibles)

---

## Cómo funciona

El flujo de usuario es de una sola vista (`/`):

1. **Conexión.** El usuario pega su PAT de GitHub en un campo. La app lo envía a `/api/github/verify`, que llama a `GET /user` de la API de GitHub para validar el token y obtener el perfil del usuario.
2. **Listado.** Tras validar el token, la app llama a `/api/github/repos`, que pagina `GET /user/repos` (100 por página, `sort=created&direction=asc`) hasta recorrer todos los repositorios del usuario. El resultado se ordena de forma ascendente por `created_at` (del más viejo al más actual) y se devuelve al cliente.
3. **Filtrado y selección.** El cliente renderiza la lista con:
   - Búsqueda por texto (nombre, descripción, lenguaje).
   - Filtros por **lenguaje** y **año** de creación (dropdowns generados dinámicamente a partir de los repos cargados, con conteos).
   - Pills de tipo: Todos / Privados / Públicos / Forks / Archivados.
   - Casillas de selección individual y "Seleccionar todos" (que respeta los filtros activos).
4. **Eliminación.** Al pulsar "Eliminar", se abre un diálogo de confirmación con el listado exacto de repositorios a borrar. Tras confirmar, se llama a `/api/github/delete`, que ejecuta `DELETE /repos/{owner}/{repo}` de forma **secuencial** para cada repositorio seleccionado y devuelve un resultado por repositorio (éxito o error con motivo).
5. **Resultado.** Los repos eliminados con éxito se retiran de la lista en cliente. Los que fallaron se muestran con su motivo (token sin permiso `delete_repo`, repo ya inexistente, rate limit, etc.).

---

## Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Framework | **Next.js 16** (App Router, Turbopack) |
| Lenguaje | **TypeScript 5** (strict) |
| Estilos | **Tailwind CSS 4** + **shadcn/ui** (variante New York) |
| Iconos | **lucide-react** |
| Notificaciones | **sonner** (toasts) |
| Runtime de API routes | Node.js (`runtime = "nodejs"`) |
| Persistencia | Ninguna en servidor. El token se guarda en `localStorage` del navegador. |

No se usa base de datos ni caché en servidor: la app es **stateless** y actúa como un proxy autenticado entre el navegador del usuario y la API de GitHub.

---

## Requisitos del token de GitHub

La app funciona con Personal Access Tokens (classic o fine-grained). Los scopes mínimos son:

| Acción | Scope requerido (classic) | Permiso requerido (fine-grained) |
|--------|---------------------------|----------------------------------|
| Listar repos públicos | `public_repo` | `Contents: Read` |
| Listar repos privados | `repo` | `Contents: Read` |
| **Eliminar repos** | **`delete_repo`** | **`Administration: Write`** |

> El scope `delete_repo` **no se solicita por defecto** al crear un token. Sin él, la app lista y filtra con normalidad, pero las eliminaciones devolverán `403`.

Enlaces útiles:
- Crear token classic: `https://github.com/settings/tokens/new?scopes=repo,delete_repo`
- Tokens fine-grained: `https://github.com/settings/personal-access-tokens/new`

---

## Puesta en marcha

Prerrequisitos: [Bun](https://bun.sh) (recomendado) o Node.js 18+.

```bash
# 1. Instalar dependencias
bun install

# 2. (Opcional) Configurar variables de entorno
#    No hay variables obligatorias: la app no guarda el token en el servidor.
cp .env.example .env   # si existe

# 3. Iniciar el servidor de desarrollo (puerto 3000)
bun run dev

# 4. Abrir http://localhost:3000
```

Para verificar calidad de código:

```bash
bun run lint
```

> La app está pensada para ejecutarse en desarrollo. No se incluye configuración de despliegue, pero al usar `output: "standalone"` en `next.config.ts`, `bun run build` genera un servidor autocontenido desplegable en cualquier contenedor Node.js.

---

## Estructura del proyecto

```
src/
├── app/
│   ├── api/
│   │   └── github/
│   │       ├── verify/route.ts   # POST  → valida token contra GitHub
│   │       ├── repos/route.ts    # POST  → lista todos los repos (viejo → actual)
│   │       └── delete/route.ts   # POST  → elimina repos seleccionados en lote
│   ├── layout.tsx                # Root layout (fuentes, toasters, lang=es)
│   ├── page.tsx                  # Vista única: orquesta conexión, lista y borrado
│   └── globals.css               # Tema Tailwind + variables shadcn
│
├── components/
│   ├── github/
│   │   ├── connect-card.tsx      # Formulario de pegado del token
│   │   ├── repo-list.tsx         # Toolbar de filtros + lista + selección
│   │   ├── repo-item.tsx         # Fila individual de un repositorio
│   │   └── delete-dialog.tsx     # Diálogo de confirmación / progreso / resultado
│   └── ui/                       # Componentes shadcn/ui (button, dialog, select…)
│
├── lib/
│   ├── github.ts                 # Cliente server-side de la API de GitHub
│   ├── github-types.ts           # Tipos compartidos cliente/servidor
│   ├── github-format.ts          # Helpers de formato (fechas, colores de lenguaje)
│   ├── utils.ts                  # cn() de Tailwind
│   └── db.ts                     # Cliente Prisma (no usado por esta app)
│
└── hooks/
    ├── use-mobile.ts
    └── use-toast.ts
```

---

## API de la aplicación

La app expone tres API routes internas. Todas reciben el token de GitHub **en el cuerpo** de la petición (`{ "token": "ghp_..." }`) y nunca lo guardan. Todas tienen `runtime = "nodejs"` y `dynamic = "force-dynamic"`.

### `POST /api/github/verify`

Valida un token consultando el perfil del usuario autenticado.

**Request**
```jsonc
{ "token": "ghp_xxxxxxxxxxxx" }
```

**Response 200**
```jsonc
{
  "user": {
    "login": "octocat",
    "id": 583231,
    "name": "The Octocat",
    "avatar_url": "https://avatars.githubusercontent.com/u/583231?v=4",
    "html_url": "https://github.com/octocat",
    "public_repos": 8,
    "bio": null
  }
}
```

**Errores**: `401` (token inválido), `429` (rate limit), `400` (falta token).

### `POST /api/github/repos`

Lista **todos** los repositorios del usuario, ordenados del más viejo al más actual.

**Request**
```jsonc
{ "token": "ghp_xxxxxxxxxxxx" }
```

**Response 200**
```jsonc
{
  "repos": [ /* GitHubRepo[] */ ]
}
```

> Internamente pagina `GET /user/repos?per_page=100&page=N&sort=created&direction=asc&type=all` hasta agotar los resultados (límite de seguridad: 50 páginas = 5000 repos). Después reordena en cliente-servidor por `created_at` ascendente de forma defensiva.

### `POST /api/github/delete`

Elimina uno o varios repositorios. Las llamadas a GitHub son **secuenciales** (no en paralelo) para no saturar el rate limit.

**Request**
```jsonc
{
  "token": "ghp_xxxxxxxxxxxx",
  "repos": [
    { "owner": "octocat", "repo": "old-project", "fullName": "octocat/old-project" }
  ]
}
```

**Response 200**
```jsonc
{
  "results": [
    {
      "fullName": "octocat/old-project",
      "ok": true,
      "status": "deleted"
    },
    {
      "fullName": "octocat/another",
      "ok": false,
      "status": "error",
      "error": "GITHUB_403"
    }
  ]
}
```

> Aunque algún repositorio falle, la petición devuelve `200` con el detalle por repositorio. El cliente decide cómo mostrar los fallos. Un fallo de token global (401) sí devolverá el código HTTP correspondiente.

---

## Capa de acceso a GitHub

Todo el acceso a la API de GitHub vive en [`src/lib/github.ts`](src/lib/github.ts) y se ejecuta **solo en el servidor** (las API routes la importan). El cliente nunca toca `api.github.com` directamente.

Funciones principales:

| Función | Descripción |
|---------|-------------|
| `requireToken(token)` | Valida que el token sea un string no vacío. Lanza `NO_TOKEN` si falla. |
| `verifyToken(token)` | `GET /user` → devuelve `GitHubUser`. |
| `listAllRepos(token, opts?)` | Página `GET /user/repos` y devuelve `GitHubRepo[]` ordenado del más viejo al más actual. `opts.maxPages` por defecto a `50`. |
| `deleteRepo(token, owner, repo)` | `DELETE /repos/{owner}/{repo}`. Devuelve `void` (204). |
| `handleError(err)` | Traduce errores internos a `NextResponse` JSON con mensajes en español. |

### Patron de errores interno

`ghFetch` traduce los códigos HTTP de GitHub a `Error` con mensajes estables que `handleError` mapea después:

| HTTP de GitHub | `Error.message` | Respuesta final |
|----------------|-----------------|-----------------|
| 401 | `GITHUB_401` | 401 — "Token inválido o expirado…" |
| 403 (sin rate limit) | `GITHUB_403` | 403 — "Acción bloqueada… verifica el permiso `delete_repo`" |
| 403 (rate limit) | `GITHUB_RATE_LIMIT` | 429 — "GitHub limitó las solicitudes…" |
| 404 | `GITHUB_404` | 404 — "Recurso no encontrado…" |
| otro | `GITHUB_{status}` | `{status}` — mensaje crudo |

Esto permite que las API routes hagan `try { ... } catch (err) { return handleError(err) }` de forma uniforme.

### Cabeceras enviadas a GitHub

```
Authorization: Bearer <token>
Accept: application/vnd.github+json
X-GitHub-Api-Version: 2022-11-28
```

---

## Frontend

La vista única (`src/app/page.tsx`) es un **client component** que gestiona todo el estado con `useState`/`useEffect` (sin librería de estado global; no hace falta).

### Árbol de componentes

```
<Home />                          # page.tsx — estado global: token, user, repos, selección
├── <ConnectCard />               # formulario de token (con mostrar/ocultar)
├── <RepoList />                  # toolbar + lista
│   ├── <Input /> búsqueda
│   ├── <Select /> lenguaje        # opciones generadas de los repos
│   ├── <Select /> año             # opciones generadas de los repos
│   ├── FilterPill × 5            # Todos/Privados/Públicos/Forks/Archivados
│   └── <RepoItem /> × N          # fila con checkbox, badges, metadatos
├── <DeleteDialog />              # confirmación → progreso → resultados
└── Barra flotante de selección   # contador + botón Eliminar
```

### Estado y flujos

| Estado | Tipo | Propósito |
|--------|------|-----------|
| `token` | `string \| null` | Token en memoria (y espejo en `localStorage`). |
| `user` | `GitHubUser \| null` | Perfil devuelto por `verify`. |
| `repos` | `GitHubRepo[]` | Lista completa de repos (sin filtrar). |
| `selected` | `Set<number>` | IDs de repos seleccionados. |
| `status` | `"idle" \| "connecting" \| "connected" \| "error"` | Estado de conexión. |
| `deletePhase` | `"confirm" \| "deleting" \| "results"` | Fase del diálogo de borrado. |

**Ciclo de vida del token:**
- Al montar, se lee de `localStorage` y se re-conecta automáticamente (`connect(saved, { silent: true })`).
- Al conectar con éxito, se guarda en `localStorage`.
- Al desconectar (botón "Cerrar sesión"), se borra de `localStorage` y se resetea todo el estado.

### Filtrado (todo en cliente)

`RepoList` mantiene cuatro estados de filtro locales y deriva la lista visible con `useMemo`:

```ts
const filtered = repos.filter((r) => {
  // 1. filtro de tipo (all | private | public | forks | archived)
  // 2. filtro de lenguaje (string exacto, o "Sin lenguaje", o "all")
  // 3. filtro de año (String(year) === year, o "all")
  // 4. búsqueda de texto contra name + full_name + description + language
});
```

Las opciones de los `<Select>` de lenguaje y año se calculan con `useMemo` a partir de `repos`, por lo que se actualizan automáticamente si la lista cambia (p. ej. tras un borrado). Cada opción incluye su **conteo** entre paréntesis.

---

## Seguridad y manejo del token

- **El token nunca se loguea ni se persiste en el servidor.** La app es stateless: el token viaja del navegador a la API route en el body de cada petición, y desde ahí directamente a GitHub.
- **El token se guarda en `localStorage`** del navegador para evitar que el usuario lo re-peguue en cada recarga. Esto es deliberado: la app no tiene cuentas de usuario ni sesión en servidor. Si prefieres no persistirlo, basta con eliminar el `useEffect` que lee/escribe `localStorage` en `page.tsx` (clave: `gh-repo-cleaner:token`).
- **CORS.** Las API routes son same-origin; el navegador solo llama a rutas relativas (`/api/github/...`). La comunicación servidor→GitHub no está sujeta a CORS.
- **No hay proxy de terceros.** Las peticiones van directamente a `api.github.com` desde el servidor Next.js.
- **Rate limit.** GitHub aplica 5000 req/hora para PATs autenticados. La app lista con paginación (1 req por cada 100 repos) y elimina de forma secuencial (1 req por repo), por lo que es difícil agotar el límite en uso normal. Cuando se agota, la respuesta se traduce a `429` con un mensaje claro.

---

## Manejo de errores

| Escenario | Comportamiento |
|-----------|----------------|
| Token vacío | El botón "Conectar" queda deshabilitado. |
| Token inválido (401) | Alerta roja en la tarjeta de conexión: "Token inválido o expirado". |
| Rate limit (429) | Alerta: "GitHub limitó las solicitudes…". |
| Error al listar | Panel de error en la lista con botón "Reintentar". |
| Lista vacía | Estado vacío amigable ("No se encontraron repositorios"). |
| Borrado parcial | El diálogo de resultados muestra cuántos se eliminaron y, de los fallidos, el motivo traducido (403 → "falta `delete_repo`", 404 → "ya fue eliminado", etc.). |
| Borrado con token global inválido | La API devuelve 401 y se muestra un toast de error. |

La función `translateError()` en `delete-dialog.tsx` convierte los códigos `GITHUB_*` a mensajes legibles en español para el diálogo de resultados.

---

## Limitaciones conocidas

- **Sin paginación en cliente.** Todos los repos se cargan de golpe en memoria. Para usuarios con miles de repos esto puede ser pesado; el límite de seguridad de `listAllRepos` es 5000 repos.
- **Sin deshacer.** GitHub no permite restaurar repos eliminados. El diálogo de confirmación lista explícitamente qué se va a borrar.
- **Sin soporte para organizaciones.** La app lista `GET /user/repos` (repos del usuario autenticado, incluyendo los de organizaciones a las que pertenece según el scope). No hay vista separada por organización.
- **Filtros de lenguaje/año son del lado del cliente.** Si se añade paginación infinita en el futuro, los conteos de los filtros solo reflejarían los repos cargados, no el total real.
- **Sin i18n formal.** Los textos están en español hardcodeados. `lang="es"` en el `<html>`.

---

## Scripts disponibles

| Script | Descripción |
|--------|-------------|
| `bun run dev` | Servidor de desarrollo en `http://localhost:3000` (Turbopack). |
| `bun run lint` | ESLint + reglas de Next.js. |
| `bun run build` | Build de producción con `output: "standalone"`. |
| `bun run start` | Sirve el build standalone (requiere `bun run build` previo). |
| `bun run db:push` | Aplica el schema de Prisma a la base de datos (no usado por esta app). |

---

## Contribuir

1. Los componentes de UI viven en `src/components/ui/` (shadcn/ui). Edita los de `src/components/github/` para cambiar el comportamiento.
2. La lógica de GitHub está aislada en `src/lib/github.ts`; cualquier nueva operación contra la API debe añadirse ahí y exponerse mediante una API route en `src/app/api/github/`.
3. Mantén los tipos compartidos en `src/lib/github-types.ts` (sin imports de `next/server`) para poder usarlos en cliente y servidor.
4. Ejecuta `bun run lint` antes de commitear.
