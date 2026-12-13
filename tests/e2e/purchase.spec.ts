import { test, expect } from '@fixtures/test';
import { validOrder, purchaseScenarios, defaultProduct } from '@data/orders';
import type { HomePage } from '@pages/HomePage';
import type { ProductPage } from '@pages/ProductPage';
import type { CartPage } from '@pages/CartPage';
import type { PlaceOrderModal } from '@pages/PlaceOrderModal';

/** Deja una regresión documentada en el reporte: qué rompería si este test fallara. */
const prevents = (description: string) => test.info().annotations.push({ type: 'previene', description });

/** Precondición compartida: un producto en el carrito y el modal Place Order abierto. */
async function openOrderWithOneProduct(pages: { home: HomePage; product: ProductPage; cart: CartPage; orderModal: PlaceOrderModal }) {
  await test.step(`Precondición: "${defaultProduct}" en el carrito y Place Order abierto`, async () => {
    await pages.home.openProduct(defaultProduct);
    await pages.product.addToCart();
    await pages.home.goToCart();
    await pages.cart.waitForItems(1);
    await pages.cart.placeOrder();
    await pages.orderModal.waitForOpen();
  });
}

/**
 * Flujo automatizado: compra como usuario anónimo en Demoblaze.
 * Home → detalle de producto → Add to cart → Cart → Place Order → Purchase → confirmación.
 */
test.describe('Flujo de compra - usuario anónimo', () => {
  test.beforeEach(async ({ home }) => {
    await home.open();
  });

  for (const scenario of purchaseScenarios) {
    test(`compra exitosa de ${scenario.title}`, { tag: ['@smoke', '@regression'] }, async ({ home, product, cart, orderModal, confirmation, page }) => {
      prevents('Que el usuario no pueda completar una compra, o que el monto cobrado no coincida con lo que eligió.');
      const expected: { title: string; price: number }[] = [];

      await test.step('Agregar productos al carrito', async () => {
        for (const name of scenario.products) {
          await home.open();
          await home.openProduct(name);
          await expect(product.name).toHaveText(name);
          expected.push({ title: name, price: await product.getPrice() });
          await product.addToCart();
        }
      });

      const expectedTotal = expected.reduce((sum, p) => sum + p.price, 0);

      await test.step('Validar contenido y total del carrito', async () => {
        await home.goToCart();
        await cart.waitForItems(expected.length);
        const rows = await cart.getRows();
        expect(rows.map(r => r.title).sort()).toEqual(expected.map(p => p.title).sort());
        for (const item of expected) {
          expect(rows.find(r => r.title === item.title)?.price, `precio de ${item.title} en el carrito`).toBe(item.price);
        }
        expect(await cart.getTotal()).toBe(expectedTotal);
      });

      await test.step('Completar Place Order', async () => {
        await cart.placeOrder();
        await orderModal.waitForOpen();
        expect(await orderModal.getTotal(), 'total del modal = total del carrito').toBe(expectedTotal);
        await orderModal.fill(validOrder);
        await orderModal.purchase();
      });

      await test.step('Validar confirmación de compra', async () => {
        await confirmation.waitForOpen();
        await expect(confirmation.title).toHaveText('Thank you for your purchase!');
        const data = await confirmation.getData();
        expect(data.id).toMatch(/^\d+$/);
        expect(data.amount).toBe(expectedTotal);
        expect(data.card).toBe(validOrder.card);
        expect(data.name).toBe(validOrder.name);
        await test.info().attach('confirmacion', { body: await page.screenshot(), contentType: 'image/png' });
      });

      await test.step('Al confirmar vuelve a la home y el carrito queda vacío', async () => {
        await confirmation.confirm();
        await cart.open();
        await cart.waitForItems(0);
      });
    });
  }

  test('no permite comprar sin los campos obligatorios Name y Credit card', { tag: ['@regression', '@negative'] }, async ({ home, product, cart, orderModal, confirmation }) => {
    prevents('Que se confirmen órdenes sin nombre ni tarjeta (se pierde la validación mínima del formulario).');
    await openOrderWithOneProduct({ home, product, cart, orderModal });

    await orderModal.fill({ country: validOrder.country, city: validOrder.city });
    expect(await orderModal.purchaseExpectingAlert()).toBe('Please fill out Name and Creditcard.');
    await expect(orderModal.root, 'el modal sigue abierto').toBeVisible();
    await expect(confirmation.root).toBeHidden();

    // El producto sigue en el carrito: no se procesó ninguna compra
    await cart.open();
    await cart.waitForItems(1);
  });

  test('la fecha de la confirmación es la fecha actual', { tag: ['@regression', '@known-bug'] }, async ({ home, product, cart, orderModal, confirmation, page }) => {
    prevents('Que el comprobante de la compra muestre una fecha distinta a la real.');
    test.info().annotations.push({ type: 'issue', description: 'BUG-E2E-02: la fecha muestra el mes anterior (cart.js usa date.getMonth() sin +1)' });
    // Falla conocida: el test pasa mientras el defecto exista y avisa cuando se corrija.
    test.fail();

    await openOrderWithOneProduct({ home, product, cart, orderModal });
    await orderModal.fill(validOrder);
    await orderModal.purchase();
    await confirmation.waitForOpen();

    // Se toma la fecha del navegador (misma zona horaria que usa el sitio)
    const today = await page.evaluate(() => {
      const d = new Date();
      return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    });
    expect((await confirmation.getData()).date).toBe(today);
  });
});
