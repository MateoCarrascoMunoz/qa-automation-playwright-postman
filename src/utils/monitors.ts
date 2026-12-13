import type { Page, TestInfo } from '@playwright/test';

/** Host de la API propia del sitio: un 4xx/5xx acá durante el flujo es un defecto. */
const APP_API = /^https:\/\/api\.demoblaze\.com\//;

/**
 * Monitorea el flujo y devuelve los problemas encontrados:
 * - `pageerror`: excepciones JS no capturadas del sitio.
 * - Respuestas >= 400 de la API propia (`api.demoblaze.com`).
 * El ruido de terceros (video del carrusel, CDNs) queda fuera a propósito.
 */
export function monitorPage(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(`[pageerror] ${error.message}`));
  page.on('response', response => {
    if (APP_API.test(response.url()) && response.status() >= 400) {
      problems.push(`[api ${response.status()}] ${response.request().method()} ${response.url()}`);
    }
  });
  return {
    async report(testInfo: TestInfo): Promise<string[]> {
      if (problems.length) {
        await testInfo.attach('errores-consola-red', { body: problems.join('\n'), contentType: 'text/plain' });
      }
      return problems;
    },
  };
}
