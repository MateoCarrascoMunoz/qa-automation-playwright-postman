import { Page, Locator, expect } from '@playwright/test';
import type { OrderData } from '@data/orders';

export class PlaceOrderModal {
  readonly root: Locator;
  readonly total: Locator;
  readonly purchaseButton: Locator;

  constructor(private readonly page: Page) {
    this.root = page.locator('#orderModal');
    this.total = page.locator('#totalm');
    this.purchaseButton = this.root.getByRole('button', { name: 'Purchase' });
  }

  async waitForOpen(): Promise<void> {
    await expect(this.root).toBeVisible();
  }

  async getTotal(): Promise<number> {
    return Number((await this.total.innerText()).replace('Total:', '').trim());
  }

  async fill(data: Partial<OrderData>): Promise<void> {
    const fields: Record<keyof OrderData, string> = {
      name: '#name', country: '#country', city: '#city', card: '#card', month: '#month', year: '#year',
    };
    for (const [key, selector] of Object.entries(fields) as [keyof OrderData, string][]) {
      if (data[key] !== undefined) await this.root.locator(selector).fill(data[key]!);
    }
  }

  async purchase(): Promise<void> {
    await this.purchaseButton.click();
  }

  /** Click en Purchase esperando un alert nativo (validación); devuelve el mensaje. */
  async purchaseExpectingAlert(): Promise<string> {
    // El alert se dispara de forma sincrónica en el onclick: hay que aceptarlo dentro del
    // handler, si no el click queda bloqueado esperando que se cierre el diálogo.
    const message = new Promise<string>(resolve =>
      this.page.once('dialog', async alert => {
        resolve(alert.message());
        await alert.accept();
      }),
    );
    await this.purchaseButton.click();
    return message;
  }
}
