import { test as base, expect } from '@playwright/test';
import { monitorPage } from '@utils/monitors';
import { HomePage } from '@pages/HomePage';
import { ProductPage } from '@pages/ProductPage';
import { CartPage } from '@pages/CartPage';
import { PlaceOrderModal } from '@pages/PlaceOrderModal';
import { ConfirmationDialog } from '@pages/ConfirmationDialog';

type Pages = {
  /** Fixture automática: falla el test si hubo errores JS o de la API del sitio. */
  pageHealth: void;
  home: HomePage;
  product: ProductPage;
  cart: CartPage;
  orderModal: PlaceOrderModal;
  confirmation: ConfirmationDialog;
};

export const test = base.extend<Pages>({
  page: async ({ page }, use) => {
    // El video del carrusel (hls.demoblaze.com) no forma parte del flujo y genera ruido/latencia.
    await page.route(/hls\.demoblaze\.com/, route => route.abort());
    await use(page);
  },
  pageHealth: [
    async ({ page }, use, testInfo) => {
      const monitor = monitorPage(page);
      await use();
      const problems = await monitor.report(testInfo);
      expect(problems, 'Errores de JS o de api.demoblaze.com durante el flujo').toEqual([]);
    },
    { auto: true },
  ],
  home: async ({ page }, use) => use(new HomePage(page)),
  product: async ({ page }, use) => use(new ProductPage(page)),
  cart: async ({ page }, use) => use(new CartPage(page)),
  orderModal: async ({ page }, use) => use(new PlaceOrderModal(page)),
  confirmation: async ({ page }, use) => use(new ConfirmationDialog(page)),
});

export { expect };
