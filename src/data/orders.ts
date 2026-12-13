export interface OrderData {
  name: string;
  country: string;
  city: string;
  card: string;
  month: string;
  year: string;
}

export const validOrder: OrderData = {
  name: 'QA Challenge',
  country: 'Argentina',
  city: 'Buenos Aires',
  card: '4111111111111111',
  month: '12',
  year: '2026',
};

/** Producto usado por los tests que no dependen de qué se compra. */
export const defaultProduct = 'Samsung galaxy s6';

/** Escenarios del flujo de compra: cada uno se ejecuta como un test independiente. */
export const purchaseScenarios = [
  { title: 'un producto', products: ['Samsung galaxy s6'] },
  { title: 'varios productos de distintas categorías', products: ['Nokia lumia 1520', 'Sony vaio i5'] },
];
