import { Page, Locator, expect } from '@playwright/test';

export interface PurchaseConfirmation {
  id: string;
  amount: number;
  card: string;
  name: string;
  date: string;
}

/** Modal SweetAlert "Thank you for your purchase!". */
export class ConfirmationDialog {
  readonly root: Locator;
  readonly title: Locator;
  readonly details: Locator;
  readonly okButton: Locator;

  constructor(private readonly page: Page) {
    this.root = page.locator('.sweet-alert');
    this.title = this.root.locator('h2');
    this.details = this.root.locator('p.lead');
    this.okButton = this.root.locator('button.confirm');
  }

  /**
   * SweetAlert agrega la clase `visible` recién al terminar la animación de apertura.
   * Si se hace click en OK antes, el diálogo se cierra SIN ejecutar el callback que
   * redirige a la home, así que se espera ese estado explícitamente.
   */
  async waitForOpen(): Promise<void> {
    await expect(this.root).toHaveClass(/\bvisible\b/);
  }

  /** Parsea el texto multilínea "Id: ...\nAmount: ... USD\nCard Number: ...\nName: ...\nDate: d/m/yyyy". */
  async getData(): Promise<PurchaseConfirmation> {
    const text = await this.details.innerText();
    const field = (label: string) => text.match(new RegExp(`${label}: (.*)`))?.[1]?.trim() ?? '';
    return {
      id: field('Id'),
      amount: Number(field('Amount').replace('USD', '').trim()),
      card: field('Card Number'),
      name: field('Name'),
      date: field('Date'),
    };
  }

  /** Click en OK: el sitio redirige a la home. */
  async confirm(): Promise<void> {
    await this.waitForOpen();
    await this.okButton.click();
    await expect(this.page).toHaveURL(/\/index\.html$/);
  }
}
