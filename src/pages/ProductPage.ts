import { Page, Locator, expect } from '@playwright/test';

export class ProductPage {
  readonly name: Locator;
  readonly price: Locator;
  readonly addToCartButton: Locator;

  constructor(private readonly page: Page) {
    this.name = page.locator('#tbodyid .name');
    this.price = page.locator('#tbodyid .price-container');
    this.addToCartButton = page.getByRole('link', { name: 'Add to cart' });
  }

  /** Precio numérico mostrado en el detalle ("$360 *includes tax" -> 360). */
  async getPrice(): Promise<number> {
    const text = await this.price.innerText();
    return Number(text.match(/\$(\d+)/)?.[1]);
  }

  /** Agrega al carrito y valida el alert nativo "Product added" y la llamada a la API. */
  async addToCart(): Promise<void> {
    const dialog = this.page.waitForEvent('dialog');
    const response = this.page.waitForResponse(r => r.url().includes('/addtocart') && r.request().method() === 'POST');
    await this.addToCartButton.click();
    expect((await response).ok(), 'POST /addtocart responde 2xx').toBeTruthy();
    const alert = await dialog;
    expect(alert.message()).toBe('Product added');
    await alert.accept();
  }
}
