/**
 * Formatting helpers for the CLI.
 *
 * The assignment does not specify a currency, so prices are assumed to be in
 * one currency whose symbol is `$`. Prices are always displayed with exactly
 * two decimal places. All arithmetic stays in ShoppingCart, not here.
 */
export function formatMoney (amount) {
  return `$${amount.toFixed(2)}`
}

/**
 * Render the product table. `getAvailable` receives each product and should
 * return the number of units the shopper may still add (stock minus units
 * already reserved in the cart).
 */
export function formatProductList (products, getAvailable = (product) => product.quantityAvailable) {
  if (products.length === 0) {
    return 'No products are available.'
  }

  const headers = ['ID', 'Product', 'Price', 'Available', 'Description']
  const rows = products.map((product) => [
    product.id,
    product.name,
    formatMoney(product.price),
    String(getAvailable(product)),
    product.description
  ])
  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index].length))
  )

  const formatRow = (cells) =>
    cells
      .map((cell, index) => cell.padEnd(widths[index]))
      .join(' | ')
      .trimEnd()

  return [
    'Available products:',
    formatRow(headers),
    widths.map((width) => '-'.repeat(width)).join('-+-'),
    ...rows.map(formatRow)
  ].join('\n')
}

/**
 * Render the current cart and its total. `cart` is a ShoppingCart instance.
 */
export function formatCart (cart) {
  if (cart.cart.length === 0) {
    return 'Shopping cart: empty\nCart total: $0.00'
  }

  const lines = cart.cart.map((line) => {
    const product = cart.products.find((item) => item.id === line.productId)
    return `  ${line.quantity} x ${product.name} @ ${formatMoney(product.price)} = ${formatMoney(line.totalPrice)}`
  })

  return [
    'Shopping cart:',
    ...lines,
    `Cart total: ${formatMoney(cart.calculateTotal())}`
  ].join('\n')
}

/**
 * Render the receipt returned by ShoppingCart#checkout().
 */
export function formatReceipt (receipt) {
  const lines = receipt.items.map((item) =>
    `  ${item.quantity} x ${item.name} @ ${formatMoney(item.unitPrice)} = ${formatMoney(item.totalPrice)}`
  )

  return [
    'Receipt:',
    ...lines,
    `Total paid: ${formatMoney(receipt.totalPrice)}`,
    'Thank you for shopping!'
  ].join('\n')
}
