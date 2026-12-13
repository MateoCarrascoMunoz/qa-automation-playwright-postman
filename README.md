# QA Engineer Challenge – Conexa

Este repositorio tiene la parte automatizable del challenge:

| Parte | Qué hay | Herramienta | Dónde |
|---|---|---|---|
| 1 – API Testing | Colección sobre el recurso `/pet` de [Swagger PetStore](https://petstore.swagger.io/) | Postman (+ Newman para correrla por consola/CI) | [`postman/`](postman) |
| 2 – Automation (Opción A, E2E) | Flujo de compra de [Demoblaze](https://www.demoblaze.com/) | Playwright + TypeScript | [`tests/e2e/`](tests/e2e), [`src/`](src) |
| 3 – QA + IA | Casos, revisión crítica, bugs y uso de IA | — | Informe PDF de la entrega (fuente en [`docs/`](docs)) |

---

## Requisitos

- Node.js 18 o superior
- (Opcional) Postman Desktop para abrir la colección

```bash
npm ci
npx playwright install chromium firefox
```

## Cómo ejecutar

| Comando | Qué hace |
|---|---|
| `npm run test:e2e` | Corre la suite E2E en Chromium y Firefox |
| `npm run test:e2e:chromium` | Solo Chromium |
| `npm run test:e2e:headed` | Chromium con el navegador visible |
| `npm run test:smoke` | Solo los tests con tag `@smoke` |
| `npm run report` | Abre el reporte HTML de Playwright (trace, video y screenshots de fallos) |
| `npm run test:api` | Corre la colección de Postman con Newman y genera `reports/newman-report.html` |
| `npm run typecheck` | Chequeo de tipos de TypeScript |
| `npm run lint` | ESLint con `eslint-plugin-playwright` (bloquea `waitForTimeout`, `force`, `networkidle`, tests sin aserciones, etc.) |
| `npm run check` | Typecheck + lint |

---

## Parte 1 – Colección Postman (PetStore `/pet`)

**Archivos:**
- `postman/Challenge - API - Mateo Carrasco Muñoz.postman_collection.json` → colección **"Challenge – API – Mateo Carrasco Muñoz"**
- `postman/PetStore.postman_environment.json` → entorno (`baseUrl`, `apiKey`, `maxResponseTimeMs`)
- `postman/files/pet.png` → imagen para el caso de `uploadImage`

**Importar en Postman:** *Import* → seleccionar los dos JSON → elegir el entorno *PetStore - Público* → *Run collection*. Para el caso `uploadImage`, configurar la carpeta `postman/` como *Working Directory* (Settings → General) o volver a seleccionar el archivo en el body.

**Diseño de la colección:**
- **19 casos sobre 7 endpoints, máximo 3 por endpoint.** Cada endpoint tiene un camino feliz y uno o dos casos negativos/borde.
- **Flujo encadenado:** el `petId` se genera en el pre-request de TC-01 (único por ejecución, para no chocar con datos de otros usuarios del sandbox) y se reutiliza: crear → consultar → actualizar → buscar → actualizar por form → subir imagen → borrar → verificar borrado.
- **El resultado esperado sale del contrato Swagger**, no del comportamiento observado. Los casos marcados `[DEFECTO]` fallan a propósito y documentan defectos reales de la API.
- **Scripts a nivel colección:** tiempo de respuesta y `Content-Type` JSON en todas las requests.
- **Validación de JSON Schema** (`Pet` y `ApiResponse`) guardada en variables de colección.
- **Verificación de persistencia** con `pm.sendRequest` (GET posterior a PUT, form y DELETE).
- **Limpieza:** se borran los recursos que la API crea por error en los casos negativos.
- **Datos dinámicos** con variables de Postman (`{{$randomFirstName}}`, `{{$randomAnimal}}`).

| Endpoint | Casos |
|---|---|
| `POST /pet` | TC-01 alta válida · TC-02 JSON malformado · TC-03 sin campos obligatorios **[DEFECTO]** |
| `GET /pet/{petId}` | TC-04 existente · TC-05 inexistente (404) · TC-06 id no numérico **[DEFECTO]** |
| `PUT /pet` | TC-07 actualización + persistencia · TC-08 JSON malformado · TC-09 id inexistente **[DEFECTO]** |
| `GET /pet/findByStatus` | TC-10 `sold` incluye la mascota del flujo · TC-11 varios estados · TC-12 estado inválido **[DEFECTO]** |
| `POST /pet/{petId}` (form) | TC-13 actualización + persistencia · TC-14 id inexistente |
| `POST /pet/{petId}/uploadImage` | TC-15 imagen válida · TC-16 sin archivo **[DEFECTO]** |
| `DELETE /pet/{petId}` | TC-17 borrado + verificación · TC-18 borrar de nuevo (404) · TC-19 id no numérico **[DEFECTO]** |

> `GET /pet/findByTags` quedó fuera a propósito: Swagger lo marca como *deprecated*.

**Resultado de la última ejecución:** 79 aserciones, 70 OK y 9 fallidas. Las 9 fallas corresponden a los 5 defectos de la API:

| ID | Defecto | Casos |
|---|---|---|
| DEF-API-01 | `POST /pet` crea una mascota sin `name` ni `photoUrls`, que son obligatorios en el schema (200 en lugar de 405) | TC-03 |
| DEF-API-02 | Un id no numérico devuelve 404 en lugar de 400 *Invalid ID supplied*, y el mensaje expone `java.lang.NumberFormatException` | TC-06, TC-19 |
| DEF-API-03 | `PUT /pet` con un id inexistente crea la mascota (upsert) en lugar de devolver 404 | TC-09 |
| DEF-API-04 | `findByStatus` con un estado fuera del enum devuelve 200 `[]` en lugar de 400 | TC-12 |
| DEF-API-05 | `uploadImage` sin archivo devuelve 500 con una página HTML de Jetty en lugar de un 4xx JSON | TC-16 |

Observación menor: `DELETE` de un id ya borrado devuelve 404 **sin body**. El resto de los errores sí devuelve `ApiResponse`.

---

## Parte 2 – Automatización E2E (Opción A: Demoblaze)

**Flujo automatizado:** compra como usuario anónimo.
Home → detalle de producto → *Add to cart* → *Cart* → *Place Order* → *Purchase* → confirmación → vuelta a la home con el carrito vacío.

### Estructura

```
src/
  pages/              Page Objects (un archivo por pantalla/componente)
    HomePage.ts
    ProductPage.ts
    CartPage.ts
    PlaceOrderModal.ts
    ConfirmationDialog.ts
  data/orders.ts      Datos de prueba y escenarios (data-driven)
  fixtures/test.ts    Fixtures de Playwright: Page Objects + monitor automático de errores
  utils/monitors.ts   Captura excepciones JS y respuestas 4xx/5xx de api.demoblaze.com
tests/e2e/
  purchase.spec.ts    Specs del flujo de compra
playwright.config.ts
eslint.config.mjs   ESLint + eslint-plugin-playwright
.github/workflows/tests.yml   CI: typecheck + lint + E2E + Newman en cada push y un smoke diario
```

### Tests

| Test | Tags | Qué valida |
|---|---|---|
| Compra exitosa de un producto | `@smoke @regression` | Alert *Product added* y `POST /addtocart` 2xx, contenido y precio en el carrito, total del carrito = total del modal = *Amount* de la confirmación, datos de tarjeta y nombre, redirección y carrito vacío después de comprar |
| Compra exitosa de varios productos (teléfono + notebook) | `@smoke @regression` | Lo mismo, con la suma de los precios |
| No permite comprar sin Name y Credit card | `@regression @negative` | Alert *Please fill out Name and Creditcard.*, el modal sigue abierto, no aparece la confirmación y el producto sigue en el carrito |
| La fecha de la confirmación es la fecha actual | `@regression @known-bug` | Marcado con `test.fail()` por **BUG-E2E-02**: pasa mientras el bug exista y avisa cuando se corrija |

### Decisiones técnicas

- **Page Object Model + fixtures:** los tests no tienen selectores, y cada página se inyecta por fixture.
- **Data-driven:** los escenarios de compra están en `src/data/orders.ts`. Para agregar un caso solo hay que agregar datos.
- **`test.step`:** el reporte HTML muestra el flujo paso a paso.
- **Cada test dice qué regresión previene:** anotación `previene` visible en el reporte.
- **Monitor de errores (fixture automática):** si durante el flujo hay una excepción JS del sitio o una respuesta 4xx/5xx de `api.demoblaze.com`, el test falla y adjunta el detalle. El ruido de terceros (video, CDNs) queda fuera a propósito.
- **Precondiciones compartidas:** `openOrderWithOneProduct()` evita repetir el setup en los tests negativos y de defectos.
- **Lint:** `eslint-plugin-playwright` impide reintroducir patrones frágiles (`waitForTimeout`, `force`, `networkidle`, tests sin aserciones).
- **Sin `waitForTimeout`:** todas las esperas son por estado (requests, cantidad de filas, clases CSS).
- **Siempre se entra por la home:** es la página que genera la cookie `user`, que aísla el carrito. Si se entra directo a `cart.html`, se usa un carrito anónimo compartido con otros usuarios (**BUG-E2E-01**).
- **Diálogos nativos:** `Product added` es asíncrono (se espera con `waitForEvent`), pero el alert de validación es sincrónico dentro del `onclick` y hay que aceptarlo en el handler, si no el click queda bloqueado.
- **SweetAlert (excepción documentada):** si se hace click en *OK* antes de que termine la animación de apertura, el diálogo se cierra **sin** redirigir. La librería no expone otro estado que la clase `visible`, así que `ConfirmationDialog.waitForOpen()` la espera. Es la única aserción sobre una clase CSS y está encapsulada en el Page Object, no en los specs.
- **Se bloquea `hls.demoblaze.com`** (el video del carrusel), que no forma parte del flujo y solo agrega latencia y ruido.
- **Evidencia:** trace, video y screenshot se guardan solo en los fallos, y la confirmación se adjunta siempre al reporte.
- **CI:** GitHub Actions corre typecheck + lint + E2E (Chromium y Firefox) + Newman, y sube los reportes como artefactos.

### Defectos encontrados en Demoblaze

| ID | Defecto | Severidad |
|---|---|---|
| BUG-E2E-01 | Si se entra directo a `cart.html` o a un producto sin pasar por la home, no se genera la cookie `user` y se usa un carrito anónimo **compartido entre todos los usuarios**: se ven y se compran productos de terceros, y al comprar se vacía el carrito de todos | Alta |
| BUG-E2E-02 | La fecha de la confirmación muestra el mes anterior (`js/cart.js` usa `date.getMonth()` sin `+1`) | Media |

El detalle completo, con pasos y evidencia, está en el informe PDF.
