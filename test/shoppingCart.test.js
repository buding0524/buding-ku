import { CartError, ShoppingCart } from '../src/shoppingCart.js'
import { products as defaultProducts } from '../src/products.js'

/**
 * Test catalogue. Prices include values that are awkward in binary floating
 * point (0.10 and 0.20), a free item, and a sold-out item.
 */
function createProducts () {
  return [
    { id: '1', name: 'Coffee', description: 'Coffee beans', price: 8.5, quantityAvailable: 10 },
    { id: '2', name: 'Tea', description: 'Green tea', price: 6.25, quantityAvailable: 4 },
    { id: '3', name: 'Candy', description: 'Small candy', price: 0.1, quantityAvailable: 3 },
    { id: '4', name: 'Gum', description: 'Mint gum', price: 0.2, quantityAvailable: 3 },
    { id: '5', name: 'Free Sample', description: 'Promotional item', price: 0, quantityAvailable: 2 },
    { id: '6', name: 'Sold Out', description: 'No stock left', price: 1.99, quantityAvailable: 0 }
  ]
}

function createCart () {
  return new ShoppingCart(createProducts())
}

function getThrownError (action) {
  try {
    action()
  } catch (error) {
    return error
  }
  throw new Error('Expected the action to throw, but it returned normally.')
}

function expectCartError (action, code, messagePart) {
  const error = getThrownError(action)
  expect(error).toBeInstanceOf(CartError)
  expect(error).toBeInstanceOf(Error)
  expect(error.name).toBe('CartError')
  expect(error.code).toBe(code)

  if (messagePart !== undefined) {
    expect(error.message).toContain(messagePart)
  }

  return error
}

describe('ShoppingCart setup and product listing', () => {
  it('starts with an empty cart, a zero total and the supplied catalogue', () => {
    const cart = createCart()

    expect(cart.cart).toEqual([])
    expect(cart.calculateTotal()).toBe(0)
    expect(cart.products).toHaveLength(6)
    expect(cart.products[0]).toEqual({
      id: '1',
      name: 'Coffee',
      description: 'Coffee beans',
      price: 8.5,
      quantityAvailable: 10
    })
  })

  it('provides a default catalogue whose products have the required properties', () => {
    expect(Array.isArray(defaultProducts)).toBe(true)
    expect(defaultProducts.length).toBeGreaterThanOrEqual(3)

    const ids = new Set()

    for (const product of defaultProducts) {
      expect(Object.keys(product).sort()).toEqual([
        'description',
        'id',
        'name',
        'price',
        'quantityAvailable'
      ])
      expect(typeof product.id).toBe('string')
      expect(product.id).not.toBe('')
      expect(typeof product.name).toBe('string')
      expect(product.name).not.toBe('')
      expect(typeof product.description).toBe('string')
      expect(typeof product.price).toBe('number')
      expect(product.price).toBeGreaterThan(0)
      expect(Number.isInteger(product.quantityAvailable)).toBe(true)
      expect(product.quantityAvailable).toBeGreaterThan(0)
      expect(ids.has(product.id)).toBe(false)
      ids.add(product.id)
    }

    // The default catalogue must be valid input for the domain model.
    const cart = new ShoppingCart(defaultProducts)
    expect(cart.products).toEqual(defaultProducts)
  })

  it('clones the catalogue so callers and checkouts cannot mutate shared products', () => {
    const supplied = createProducts()
    const cart = new ShoppingCart(supplied)

    // Changing the caller's objects after construction must not change the cart.
    supplied[0].price = 999
    supplied[0].quantityAvailable = 0
    supplied[0].name = 'Changed'

    cart.addToCart('1', 2)
    expect(cart.cart[0].totalPrice).toBe(17)
    expect(cart.products[0].name).toBe('Coffee')

    // A checkout changes only this cart instance's stock.
    cart.checkout()
    expect(cart.products[0].quantityAvailable).toBe(8)
    expect(supplied[0].quantityAvailable).toBe(0)

    // Using the exported default catalogue in one cart must not affect another.
    const first = new ShoppingCart(defaultProducts)
    first.addToCart('1', 1)
    first.checkout()
    expect(defaultProducts[0].quantityAvailable).toBe(10)
    expect(new ShoppingCart(defaultProducts).products[0].quantityAvailable).toBe(10)
  })

  const validProduct = {
    id: 'a',
    name: 'Product A',
    description: 'A valid description',
    price: 1.25,
    quantityAvailable: 2
  }

  it.each([
    ['a non-array catalogue', null],
    ['a non-array catalogue', {}],
    ['a non-array catalogue', 'products'],
    ['a null product', [null]],
    ['an array product', [[]]],
    ['a missing product id', [{ ...validProduct, id: undefined }]],
    ['an empty product id', [{ ...validProduct, id: '   ' }]],
    ['a numeric product id', [{ ...validProduct, id: 1 }]],
    ['a missing product name', [{ ...validProduct, name: undefined }]],
    ['a blank product name', [{ ...validProduct, name: '  ' }]],
    ['a non-string description', [{ ...validProduct, description: null }]],
    ['a negative price', [{ ...validProduct, price: -0.01 }]],
    ['a NaN price', [{ ...validProduct, price: Number.NaN }]],
    ['an infinite price', [{ ...validProduct, price: Number.POSITIVE_INFINITY }]],
    ['a price with three decimal places', [{ ...validProduct, price: 1.005 }]],
    ['a string price', [{ ...validProduct, price: '1.25' }]],
    ['a negative stock', [{ ...validProduct, quantityAvailable: -1 }]],
    ['a fractional stock', [{ ...validProduct, quantityAvailable: 1.5 }]],
    ['a string stock', [{ ...validProduct, quantityAvailable: '2' }]],
    ['a duplicate product id', [validProduct, { ...validProduct, name: 'Product B' }]],
    [
      'a duplicate id that differs only by surrounding whitespace',
      [validProduct, { ...validProduct, id: ' a ', name: 'Product B' }]
    ]
  ])('rejects a catalogue containing %s', (_label, catalogue) => {
    expectCartError(() => new ShoppingCart(catalogue), 'INVALID_PRODUCT')
    expect(() => new ShoppingCart(catalogue)).toThrow(CartError)
  })
})

describe('ShoppingCart.addToCart', () => {
  it('adds a product as an object with exactly productId, quantity and totalPrice', () => {
    const cart = createCart()
    const returnedLine = cart.addToCart('1', 2)

    expect(cart.cart).toEqual([
      { productId: '1', quantity: 2, totalPrice: 17 }
    ])
    expect(Object.keys(cart.cart[0])).toEqual(['productId', 'quantity', 'totalPrice'])
    expect(returnedLine).toEqual(cart.cart[0])
    expect(returnedLine).not.toBe(cart.cart[0])
  })

  it('supports several different products and preserves insertion order', () => {
    const cart = createCart()

    cart.addToCart('1', 2)
    cart.addToCart('2', 3)
    cart.addToCart('3', 1)

    expect(cart.cart).toEqual([
      { productId: '1', quantity: 2, totalPrice: 17 },
      { productId: '2', quantity: 3, totalPrice: 18.75 },
      { productId: '3', quantity: 1, totalPrice: 0.1 }
    ])
    expect(cart.getAvailableQuantity('1')).toBe(8)
    expect(cart.getAvailableQuantity('2')).toBe(1)
    expect(cart.getAvailableQuantity('3')).toBe(2)
  })

  it('merges repeated additions of one product into one cart line', () => {
    const cart = createCart()

    cart.addToCart('1', 2)
    const updated = cart.addToCart('1', 1)

    expect(cart.cart).toHaveLength(1)
    expect(cart.cart[0]).toEqual({ productId: '1', quantity: 3, totalPrice: 25.5 })
    expect(updated).toEqual(cart.cart[0])
    expect(cart.getAvailableQuantity('1')).toBe(7)
    expect(cart.products[0].quantityAvailable).toBe(10)
  })

  it('reserves stock in the cart without decreasing quantityAvailable before checkout', () => {
    const cart = createCart()

    cart.addToCart('2', 3)

    expect(cart.products[1].quantityAvailable).toBe(4)
    expect(cart.getAvailableQuantity('2')).toBe(1)
  })

  it('allows a request for exactly all remaining stock', () => {
    const cart = createCart()

    const line = cart.addToCart('2', 4)

    expect(line).toEqual({ productId: '2', quantity: 4, totalPrice: 25 })
    expect(cart.getAvailableQuantity('2')).toBe(0)
  })

  it('rejects a first request for more than the available quantity', () => {
    const cart = createCart()

    expectCartError(() => cart.addToCart('2', 5), 'INSUFFICIENT_STOCK', 'only 4 available')

    expect(cart.cart).toEqual([])
    expect(cart.products[1].quantityAvailable).toBe(4)
    expect(cart.getAvailableQuantity('2')).toBe(4)
  })

  it('rejects a later request that exceeds stock remaining after earlier reservations', () => {
    const cart = createCart()
    cart.addToCart('2', 3)

    expectCartError(() => cart.addToCart('2', 2), 'INSUFFICIENT_STOCK', 'only 1 available')

    expect(cart.cart).toEqual([{ productId: '2', quantity: 3, totalPrice: 18.75 }])
    expect(cart.products[1].quantityAvailable).toBe(4)
    expect(cart.getAvailableQuantity('2')).toBe(1)
  })

  it('rejects adding an item after all of its stock is already reserved', () => {
    const cart = createCart()
    cart.addToCart('2', 4)

    expectCartError(() => cart.addToCart('2', 1), 'INSUFFICIENT_STOCK', 'only 0 available')

    expect(cart.cart).toHaveLength(1)
    expect(cart.cart[0].quantity).toBe(4)
  })

  it('rejects sold-out products without changing the cart', () => {
    const cart = createCart()

    expectCartError(() => cart.addToCart('6', 1), 'INSUFFICIENT_STOCK', 'only 0 available')

    expect(cart.cart).toEqual([])
    expect(cart.products[5].quantityAvailable).toBe(0)
  })

  it('rejects a product that does not exist and leaves all state untouched', () => {
    const cart = createCart()
    const productsBefore = cart.products.map((product) => ({ ...product }))

    const error = expectCartError(
      () => cart.addToCart('does-not-exist', 1),
      'PRODUCT_NOT_FOUND',
      'does-not-exist'
    )

    expect(error.message).toBe('Product "does-not-exist" does not exist.')
    expect(cart.cart).toEqual([])
    expect(cart.calculateTotal()).toBe(0)
    expect(cart.products).toEqual(productsBefore)
  })

  it('throws PRODUCT_NOT_FOUND when availability is requested for an unknown product', () => {
    const cart = createCart()

    expectCartError(() => cart.getAvailableQuantity('unknown'), 'PRODUCT_NOT_FOUND')
    expect(() => cart.getAvailableQuantity('unknown')).toThrow(CartError)
  })

  it('accepts a finite numeric id or an id surrounded by whitespace and normalizes it', () => {
    const cart = createCart()

    cart.addToCart(1, 1)
    cart.addToCart(' 1 ', 1)
    cart.addToCart(' 2 ', 1)

    expect(cart.cart).toEqual([
      { productId: '1', quantity: 2, totalPrice: 17 },
      { productId: '2', quantity: 1, totalPrice: 6.25 }
    ])
  })

  it('accepts zero-priced products while still tracking their quantity', () => {
    const cart = createCart()

    const line = cart.addToCart('5', 2)

    expect(line).toEqual({ productId: '5', quantity: 2, totalPrice: 0 })
    expect(cart.getAvailableQuantity('5')).toBe(0)
    expect(cart.calculateTotal()).toBe(0)
  })

  it.each(['', '   ', null, undefined, Number.NaN, Number.POSITIVE_INFINITY, {}, [], true])(
    'rejects invalid product id %j with INVALID_PRODUCT_ID',
    (invalidId) => {
      const cart = createCart()

      expectCartError(() => cart.addToCart(invalidId, 1), 'INVALID_PRODUCT_ID')

      expect(cart.cart).toEqual([])
    }
  )

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '2', null, undefined, 2 ** 53])(
    'rejects invalid quantity %j with INVALID_QUANTITY',
    (invalidQuantity) => {
      const cart = createCart()

      expectCartError(() => cart.addToCart('1', invalidQuantity), 'INVALID_QUANTITY')

      expect(cart.cart).toEqual([])
      expect(cart.products[0].quantityAvailable).toBe(10)
    }
  )

  it('does not let a caller mutate cart state through the returned line copy', () => {
    const cart = createCart()

    const returnedLine = cart.addToCart('1', 2)
    returnedLine.quantity = 999
    returnedLine.totalPrice = 0
    returnedLine.productId = '2'

    expect(cart.cart).toEqual([{ productId: '1', quantity: 2, totalPrice: 17 }])
    expect(cart.getAvailableQuantity('1')).toBe(8)
  })

  it('uses integer cents so 0.10 + 0.20 produces exactly 0.30', () => {
    const cart = createCart()

    cart.addToCart('3', 1)
    cart.addToCart('4', 1)

    expect(cart.cart[0].totalPrice).toBe(0.1)
    expect(cart.cart[1].totalPrice).toBe(0.2)
    expect(cart.calculateTotal()).toBe(0.3)
  })

  it('handles a two-decimal price multiplied by several units without float drift', () => {
    const cart = createCart()
    cart.products[5].price = 19.99
    cart.products[5].quantityAvailable = 5

    const line = cart.addToCart('6', 3)

    expect(line.totalPrice).toBe(59.97)
    expect(cart.calculateTotal()).toBe(59.97)
  })
})

describe('ShoppingCart.calculateTotal', () => {
  it('returns zero for an empty cart', () => {
    expect(createCart().calculateTotal()).toBe(0)
  })

  it('sums line totals across different products and quantities', () => {
    const cart = createCart()
    cart.addToCart('1', 2) // 17.00
    cart.addToCart('2', 3) // 18.75
    cart.addToCart('3', 1) // 0.10

    expect(cart.calculateTotal()).toBe(35.85)
  })

  it('updates after each successful addition and ignores rejected additions', () => {
    const cart = createCart()

    cart.addToCart('1', 2)
    expect(cart.calculateTotal()).toBe(17)

    expectCartError(() => cart.addToCart('1', 9), 'INSUFFICIENT_STOCK')
    expect(cart.calculateTotal()).toBe(17)

    cart.addToCart('2', 1)
    expect(cart.calculateTotal()).toBe(23.25)
  })

  it('recalculates a merged line correctly across multiple additions', () => {
    const cart = createCart()

    cart.addToCart('3', 1)
    cart.addToCart('4', 2)
    cart.addToCart('3', 2)

    expect(cart.cart).toEqual([
      { productId: '3', quantity: 3, totalPrice: 0.3 },
      { productId: '4', quantity: 2, totalPrice: 0.4 }
    ])
    expect(cart.calculateTotal()).toBe(0.7)
  })
})

describe('ShoppingCart.checkout', () => {
  it('rejects an empty cart without changing stock or cart state', () => {
    const cart = createCart()
    const productsBefore = cart.products.map((product) => ({ ...product }))

    expectCartError(() => cart.checkout(), 'EMPTY_CART', 'cart is empty')

    expect(cart.cart).toEqual([])
    expect(cart.products).toEqual(productsBefore)
    expect(cart.calculateTotal()).toBe(0)
  })

  it('returns a receipt, decreases each product quantityAvailable and clears the cart', () => {
    const cart = createCart()
    cart.addToCart('1', 2)
    cart.addToCart('2', 3)
    cart.addToCart('3', 1)

    const receipt = cart.checkout()

    expect(receipt).toEqual({
      items: [
        {
          productId: '1',
          name: 'Coffee',
          quantity: 2,
          unitPrice: 8.5,
          totalPrice: 17
        },
        {
          productId: '2',
          name: 'Tea',
          quantity: 3,
          unitPrice: 6.25,
          totalPrice: 18.75
        },
        {
          productId: '3',
          name: 'Candy',
          quantity: 1,
          unitPrice: 0.1,
          totalPrice: 0.1
        }
      ],
      totalItems: 6,
      totalPrice: 35.85
    })

    expect(cart.products.map((product) => product.quantityAvailable)).toEqual([8, 1, 2, 3, 2, 0])
    expect(cart.cart).toEqual([])
    expect(cart.calculateTotal()).toBe(0)
    expect(cart.getAvailableQuantity('1')).toBe(8)
    expect(cart.getAvailableQuantity('2')).toBe(1)
  })

  it('decreases stock by the merged quantity and can only be checked out once', () => {
    const cart = createCart()
    cart.addToCart('1', 2)
    cart.addToCart('1', 1)

    const receipt = cart.checkout()

    expect(receipt.items).toEqual([
      { productId: '1', name: 'Coffee', quantity: 3, unitPrice: 8.5, totalPrice: 25.5 }
    ])
    expect(receipt.totalPrice).toBe(25.5)
    expect(cart.products[0].quantityAvailable).toBe(7)

    expectCartError(() => cart.checkout(), 'EMPTY_CART')
    expect(cart.products[0].quantityAvailable).toBe(7)
  })

  it('makes the purchased quantity unavailable for a later shopping session', () => {
    const cart = createCart()
    cart.addToCart('1', 9)
    cart.checkout()

    expect(cart.products[0].quantityAvailable).toBe(1)
    expect(cart.getAvailableQuantity('1')).toBe(1)
    expect(cart.addToCart('1', 1).quantity).toBe(1)
    expectCartError(() => cart.addToCart('1', 1), 'INSUFFICIENT_STOCK', 'only 0 available')

    const secondReceipt = cart.checkout()
    expect(secondReceipt.totalPrice).toBe(8.5)
    expect(cart.products[0].quantityAvailable).toBe(0)
  })

  it('checks out a non-empty cart of zero-priced items', () => {
    const cart = createCart()
    cart.addToCart('5', 2)

    const receipt = cart.checkout()

    expect(receipt.totalItems).toBe(2)
    expect(receipt.totalPrice).toBe(0)
    expect(cart.products[4].quantityAvailable).toBe(0)
    expect(cart.cart).toEqual([])
  })

  it('is atomic: a stock shortage found during checkout changes no stock or cart lines', () => {
    const cart = createCart()
    cart.addToCart('1', 2)
    cart.addToCart('2', 3)

    // Simulate stock changing outside the cart after items were reserved.
    cart.products[1].quantityAvailable = 1

    expectCartError(() => cart.checkout(), 'INSUFFICIENT_STOCK', 'only 1 in stock')

    // Coffee came first in the cart, but its stock must not be reduced when
    // the later Tea line fails validation.
    expect(cart.products[0].quantityAvailable).toBe(10)
    expect(cart.products[1].quantityAvailable).toBe(1)
    expect(cart.cart).toEqual([
      { productId: '1', quantity: 2, totalPrice: 17 },
      { productId: '2', quantity: 3, totalPrice: 18.75 }
    ])
    expect(cart.calculateTotal()).toBe(35.75)
  })

  it('returns receipt snapshots that cannot mutate catalogue stock', () => {
    const cart = createCart()
    cart.addToCart('1', 2)
    const receipt = cart.checkout()

    receipt.items[0].quantity = 100
    receipt.items[0].unitPrice = 0
    receipt.totalPrice = 0

    expect(cart.products[0].quantityAvailable).toBe(8)
    expect(cart.products[0].price).toBe(8.5)
  })
})
