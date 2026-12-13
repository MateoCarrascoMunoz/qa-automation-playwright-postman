import { Page, Locator } from '@playwright/test';
import { waitForCartResponse } from './CartPage';

export class HomePage {
  readonly productLinks: Locator;
  readonly cartLink: Locator;

  constructor(private readonly page: Page) {
    this.productLinks = page.locator('#tbodyid .card-title a');
    this.cartLink = page.locator('#cartur');
  }

  /**
   * Siempre se entra por la home: es la página que genera la cookie `user` que identifica
   * el carrito anónimo. Ver BUG-E2E-01 (carrito compartido si se entra directo a cart.html).
   */
  async open(): Promise<void> {
    await this.page.goto('/index.html');
    await this.productLinks.first().waitFor();
  }

  async openProduct(name: string): Promise<void> {
    await this.productLinks.filter({ hasText: name }).first().click();
  }

  async goToCart(): Promise<void> {
    const loaded = waitForCartResponse(this.page);
    await this.cartLink.click();
    await this.page.waitForURL('**/cart.html');
    await loaded;
  }
}
