import {
  CartError,
  ShoppingCart,
  main,
  parseQuantity,
  products,
  runCli
} from '../src/index.js'

describe('application entry point exports', () => {
  it('exposes the domain, CLI and catalogue without launching the CLI on import', () => {
    expect(CartError).toBeTypeOf('function')
    expect(ShoppingCart).toBeTypeOf('function')
    expect(main).toBeTypeOf('function')
    expect(runCli).toBeTypeOf('function')
    expect(parseQuantity).toBeTypeOf('function')
    expect(Array.isArray(products)).toBe(true)
    expect(products.length).toBeGreaterThan(0)
  })

  it('can be used through the entry point exports', () => {
    const cart = new ShoppingCart(products)

    cart.addToCart('1', 2)

    expect(parseQuantity('2')).toBe(2)
    expect(cart.cart).toEqual([{ productId: '1', quantity: 2, totalPrice: 17 }])
    expect(cart.calculateTotal()).toBe(17)
  })
})
