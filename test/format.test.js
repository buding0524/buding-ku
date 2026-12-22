import { ShoppingCart } from '../src/shoppingCart.js'
import { formatCart, formatMoney, formatProductList, formatReceipt } from '../src/format.js'

function createCart () {
  return new ShoppingCart([
    { id: '1', name: 'Coffee', description: 'Beans', price: 8.5, quantityAvailable: 2 },
    { id: '2', name: 'Tea', description: 'Green tea', price: 6.25, quantityAvailable: 4 }
  ])
}

describe('formatMoney', () => {
  it.each([
    [0, '$0.00'],
    [8.5, '$8.50'],
    [17, '$17.00'],
    [36.05, '$36.05']
  ])('formats %s as %s', (amount, expected) => {
    expect(formatMoney(amount)).toBe(expected)
  })
})

describe('formatProductList', () => {
  it('renders a header, every product field and a dynamic available count', () => {
    const products = [
      { id: '1', name: 'Coffee', description: 'Beans', price: 8.5, quantityAvailable: 2 },
      { id: '2', name: 'Tea', description: 'Green tea', price: 6.25, quantityAvailable: 4 }
    ]
    const getAvailable = (product) => (product.id === '1' ? 0 : product.quantityAvailable)

    const output = formatProductList(products, getAvailable)
    const lines = output.split('\n')

    expect(lines[0]).toBe('Available products:')
    expect(lines[1]).toBe('ID | Product | Price | Available | Description')
    expect(lines[2]).toMatch(/^[+-]+$/)
    expect(lines[3]).toBe('1  | Coffee  | $8.50 | 0         | Beans')
    expect(lines[4]).toBe('2  | Tea     | $6.25 | 4         | Green tea')
  })

  it('uses each product quantityAvailable when no availability callback is supplied', () => {
    const output = formatProductList([
      { id: 'a', name: 'Item', description: '', price: 1, quantityAvailable: 7 }
    ])

    const productRow = output.split('\n').find((line) => line.startsWith('a '))
    expect(productRow).toContain('$1.00')
    expect(productRow).toMatch(/\|\s+7\s+\|/)
  })

  it('handles an empty catalogue explicitly', () => {
    expect(formatProductList([])).toBe('No products are available.')
  })
})

describe('formatCart', () => {
  it('renders an empty cart with a zero total', () => {
    expect(formatCart(createCart())).toBe('Shopping cart: empty\nCart total: $0.00')
  })

  it('renders each cart line with its unit price, line total and the cart total', () => {
    const cart = createCart()
    cart.addToCart('1', 2)
    cart.addToCart('2', 1)

    const output = formatCart(cart)

    expect(output).toBe([
      'Shopping cart:',
      '  2 x Coffee @ $8.50 = $17.00',
      '  1 x Tea @ $6.25 = $6.25',
      'Cart total: $23.25'
    ].join('\n'))
  })

  it('shows the merged quantity and updated total after a repeated addition', () => {
    const cart = createCart()
    cart.addToCart('1', 1)
    cart.addToCart('1', 1)

    const output = formatCart(cart)

    expect(output).toContain('2 x Coffee @ $8.50 = $17.00')
    expect(output).toContain('Cart total: $17.00')
    expect(output.match(/ x Coffee/g)).toHaveLength(1)
  })
})

describe('formatReceipt', () => {
  it('renders every bought item and the final amount paid', () => {
    const receipt = {
      items: [
        { productId: '1', name: 'Coffee', quantity: 2, unitPrice: 8.5, totalPrice: 17 },
        { productId: '2', name: 'Tea', quantity: 1, unitPrice: 6.25, totalPrice: 6.25 }
      ],
      totalItems: 3,
      totalPrice: 23.25
    }

    expect(formatReceipt(receipt)).toBe([
      'Receipt:',
      '  2 x Coffee @ $8.50 = $17.00',
      '  1 x Tea @ $6.25 = $6.25',
      'Total paid: $23.25',
      'Thank you for shopping!'
    ].join('\n'))
  })
})
