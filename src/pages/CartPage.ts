import { Page, Locator, expect } from '@playwright/test';

export interface CartRow { title: string; price: number }

/**
 * El carrito se arma con requests en serie: POST /viewcart y luego un POST /view por producto.
 * En el sitio público cada request puede tardar ~5 s, así que la carga completa supera el
 * timeout por defecto de expect (10 s). Es un timeout acotado a esta carga, no un sleep.
 */
const CART_LOAD_TIMEOUT = 30_000;

/** Espera la respuesta de /viewcart que dispara la carga del carrito. */
export const waitForCartResponse = (page: Page) =>
  page.waitForResponse(r => r.url().includes('/viewcart') && r.request().method() === 'POST', { timeout: CART_LOAD_TIMEOUT });

export class CartPage {
  readonly rows: Locator;
  readonly total: Locator;
  readonly placeOrderButton: Locator;

  constructor(private readonly page: Page) {
    this.rows = page.locator('#tbodyid tr');
    this.total = page.locator('#totalp');
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order' });
  }

  /** Navega al carrito y espera que el backend responda (si no, "0 filas" pasaría antes de cargar). */
  async open(): Promise<void> {
    const loaded = waitForCartResponse(this.page);
    await this.page.goto('/cart.html');
    await loaded;
  }

  /** Espera a que estén todas las filas (cada una requiere su propio POST /view). */
  async waitForItems(count: number): Promise<void> {
    await expect(this.rows).toHaveCount(count, { timeout: CART_LOAD_TIMEOUT });
    if (count > 0) await expect(this.total).not.toBeEmpty();
  }

  async getRows(): Promise<CartRow[]> {
    return this.rows.evaluateAll(trs =>
      trs.map(tr => {
        const tds = tr.querySelectorAll('td');
        return { title: tds[1].textContent!.trim(), price: Number(tds[2].textContent) };
      }),
    );
  }

  async getTotal(): Promise<number> {
    return Number(await this.total.innerText());
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }
}
