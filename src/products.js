/**
 * Initial product catalogue for the command-line shopping cart.
 *
 * Assumptions documented for the assignment:
 * - Product ids are strings. The default ids happen to look like numbers, but
 *   they are not treated as array indexes or as arithmetic values.
 * - `price` is a number in a single, unspecified currency with at most two
 *   decimal places. All calculations are performed in integer cents so that
 *   values such as 0.10 + 0.20 do not produce floating-point drift.
 * - `quantityAvailable` is a non-negative whole number of units.
 *
 * The array is exported as a fresh catalogue definition. ShoppingCart clones
 * it in its constructor, so a checkout mutates only that cart's own stock.
 */
export const products = [
  {
    id: '1',
    name: 'Coffee Beans',
    description: 'Medium-roast whole-bean coffee, 500 g',
    price: 8.5,
    quantityAvailable: 10
  },
  {
    id: '2',
    name: 'Green Tea',
    description: 'Organic green tea, 20 bags',
    price: 6.25,
    quantityAvailable: 12
  },
  {
    id: '3',
    name: 'Chocolate Bar',
    description: 'Dark chocolate, 100 g',
    price: 2.99,
    quantityAvailable: 20
  },
  {
    id: '4',
    name: 'Notebook',
    description: 'A5 lined notebook, 120 pages',
    price: 4.75,
    quantityAvailable: 7
  },
  {
    id: '5',
    name: 'Reusable Bottle',
    description: 'Stainless-steel water bottle, 500 ml',
    price: 15,
    quantityAvailable: 4
  }
]
