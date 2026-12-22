import { PassThrough } from 'node:stream'
import { parseQuantity, runCli } from '../src/cli.js'

/**
 * A small catalogue makes the expected totals and stock limits easy to read.
 * The CLI receives a fresh copy through ShoppingCart, so this original array
 * is never mutated by a session.
 */
function createProducts () {
  return [
    { id: '1', name: 'Coffee', description: 'Coffee beans', price: 8.5, quantityAvailable: 5 },
    { id: '2', name: 'Tea', description: 'Green tea', price: 6.25, quantityAvailable: 4 },
    { id: '3', name: 'Chocolate', description: 'Dark chocolate', price: 2.99, quantityAvailable: 3 }
  ]
}

/**
 * Run a complete CLI session with in-memory streams. All answers are ended
 * into the input at once; createPrompter queues readline lines so this also
 * exercises the same buffering behaviour as piped terminal input.
 */
async function runWithInput (lines, { products = createProducts(), endInput = true } = {}) {
  const input = new PassThrough()
  const output = new PassThrough()
  let text = ''

  output.setEncoding('utf8')
  output.on('data', (chunk) => {
    text += chunk
  })

  const session = runCli({ input, output, products })

  if (endInput) {
    input.end(lines.length > 0 ? `${lines.join('\n')}\n` : '')
  } else {
    input.write(lines.length > 0 ? `${lines.join('\n')}\n` : '')
  }

  const receipt = await session

  // Let any remaining readable data events flush before inspecting the output.
  await new Promise((resolve) => setImmediate(resolve))

  return { receipt, output: text, products }
}

describe('parseQuantity', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    [' 42 ', 42],
    ['001', 1],
    ['9007199254740991', Number.MAX_SAFE_INTEGER]
  ])('parses %j as %i', (rawValue, expected) => {
    expect(parseQuantity(rawValue)).toBe(expected)
  })

  it.each([
    '',
    '   ',
    '0',
    '000',
    '-1',
    '+1',
    '1.0',
    '1.5',
    '2abc',
    '1e3',
    '0x10',
    'Infinity',
    'NaN',
    '9007199254740992',
    null,
    undefined,
    2,
    ['2'],
    { value: '2' }
  ])('rejects invalid quantity %j', (rawValue) => {
    expect(parseQuantity(rawValue)).toBeNull()
  })
})

describe('runCli', () => {
  it('adds several products, displays totals after each add and prints a receipt on checkout', async () => {
    const { receipt, output } = await runWithInput([
      '1', '2', // 2 Coffee -> 17.00
      '2', '2', // 2 Tea -> 12.50, running total 29.50
      '3', '1', // 1 Chocolate -> 2.99, running total 32.49
      'checkout'
    ])

    expect(receipt).toEqual({
      items: [
        { productId: '1', name: 'Coffee', quantity: 2, unitPrice: 8.5, totalPrice: 17 },
        { productId: '2', name: 'Tea', quantity: 2, unitPrice: 6.25, totalPrice: 12.5 },
        { productId: '3', name: 'Chocolate', quantity: 1, unitPrice: 2.99, totalPrice: 2.99 }
      ],
      totalItems: 5,
      totalPrice: 32.49
    })

    expect(output).toContain('=== Command Line Shopping Cart ===')
    expect(output).toContain('Available products:')
    expect(output).toMatch(/ID\s+\|\s+Product\s+\|\s+Price\s+\|\s+Available\s+\|\s+Description/)
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).toContain('Cart total: $17.00')
    expect(output).toContain('Added 2 x Tea to the cart.')
    expect(output).toContain('Cart total: $29.50')
    expect(output).toContain('Added 1 x Chocolate to the cart.')
    expect(output).toContain('Cart total: $32.49')
    expect(output).toContain('Receipt:')
    expect(output).toContain('2 x Coffee @ $8.50 = $17.00')
    expect(output).toContain('2 x Tea @ $6.25 = $12.50')
    expect(output).toContain('1 x Chocolate @ $2.99 = $2.99')
    expect(output).toContain('Total paid: $32.49')
    expect(output).toContain('Thank you for shopping!')
    expect(output).not.toContain('Goodbye!')
    expect(output.match(/Receipt:/g)).toHaveLength(1)
  })

  it('updates the displayed available quantity as items are reserved in the cart', async () => {
    const { output } = await runWithInput(['1', '3', 'checkout'])

    expect(output).toContain('| 5         | Coffee beans')
    expect(output).toContain('| 2         | Coffee beans')
  })

  it('quits without a receipt or stock changes', async () => {
    const products = createProducts()
    const { receipt, output } = await runWithInput(['1', '2', 'quit'], { products })

    expect(receipt).toBeNull()
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).toContain('Cart total: $17.00')
    expect(output).toContain('Goodbye!')
    expect(output).not.toContain('Receipt:')
    expect(output).not.toContain('Thank you for shopping!')
    expect(products[0].quantityAvailable).toBe(5)
  })

  it('treats quit as a command and ignores any remaining answers', async () => {
    const { receipt, output } = await runWithInput(['quit', '1', '1', 'checkout'])

    expect(receipt).toBeNull()
    expect(output).toContain('Goodbye!')
    expect(output).not.toContain('Added 1 x Coffee')
    expect(output).not.toContain('Receipt:')
  })

  it('ends the session immediately on successful checkout and ignores trailing answers', async () => {
    const { receipt, output } = await runWithInput(['1', '1', 'checkout', '2', '2', 'quit'])

    expect(receipt).not.toBeNull()
    expect(receipt.totalPrice).toBe(8.5)
    expect(output).toContain('Total paid: $8.50')
    expect(output).not.toContain('Added 2 x Tea')
    expect(output).not.toContain('Goodbye!')
    expect(output.match(/Receipt:/g)).toHaveLength(1)
  })

  it('reports a product that does not exist and returns to product selection', async () => {
    const { receipt, output } = await runWithInput(['999', '1', '1', 'checkout'])

    expect(output).toContain('Error: Product "999" does not exist.')
    expect(output).toContain('Added 1 x Coffee to the cart.')
    expect(receipt).not.toBeNull()
    expect(receipt.totalPrice).toBe(8.5)
    expect(output).not.toContain('Goodbye!')
  })

  it('rejects invalid quantities and returns to product selection each time', async () => {
    const { receipt, output } = await runWithInput([
      '1', 'abc',
      '1', '0',
      '1', '1.5',
      '1', '-2',
      '1', '2',
      'checkout'
    ])

    expect(output.match(/Error: Quantity must be a positive whole number\./g)).toHaveLength(4)
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).toContain('Cart total: $17.00')
    expect(receipt).not.toBeNull()
    expect(receipt.totalPrice).toBe(17)
  })

  it('rejects a request above stock and allows a valid request afterwards', async () => {
    const { receipt, output } = await runWithInput(['1', '6', '1', '5', 'checkout'])

    expect(output).toContain('Error: Cannot add 6 x Coffee: only 5 available.')
    expect(output).toContain('Added 5 x Coffee to the cart.')
    expect(output).toContain('Cart total: $42.50')
    expect(output).toContain('Total paid: $42.50')
    expect(receipt).not.toBeNull()
    expect(receipt.items).toEqual([
      { productId: '1', name: 'Coffee', quantity: 5, unitPrice: 8.5, totalPrice: 42.5 }
    ])
  })

  it('accounts for units already in the cart when rejecting another addition', async () => {
    const { receipt, output } = await runWithInput([
      '1', '3', // reserve 3 of 5; 2 remain
      '1', '3', // invalid: only 2 remain
      '1', '2', // valid: merge to 5
      'checkout'
    ])

    expect(output).toContain('Error: Cannot add 3 x Coffee: only 2 available.')
    expect(output).toContain('3 x Coffee @ $8.50 = $25.50')
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).toContain('Cart total: $42.50')
    expect(output).toContain('5 x Coffee @ $8.50 = $42.50')
    expect(receipt).not.toBeNull()
    expect(receipt.items).toEqual([
      { productId: '1', name: 'Coffee', quantity: 5, unitPrice: 8.5, totalPrice: 42.5 }
    ])
  })

  it('rejects checkout of an empty cart, keeps looping and allows shopping afterwards', async () => {
    const { receipt, output } = await runWithInput(['checkout', '1', '1', 'checkout'])

    expect(output).toContain('Error: Cannot check out: your cart is empty.')
    expect(output).toContain('Added 1 x Coffee to the cart.')
    expect(output).toContain('Total paid: $8.50')
    expect(output.match(/Receipt:/g)).toHaveLength(1)
    expect(receipt).not.toBeNull()
    expect(receipt.totalPrice).toBe(8.5)
  })

  it('reports an empty product id and continues', async () => {
    const { receipt, output } = await runWithInput(['', 'quit'])

    expect(output).toContain('Error: Please enter a product ID, "checkout", or "quit".')
    expect(output).toContain('Goodbye!')
    expect(receipt).toBeNull()
  })

  it('accepts commands case-insensitively and trims product ids and quantities', async () => {
    const { receipt, output } = await runWithInput([' 1 ', ' 2 ', ' ChEcKoUt '])

    expect(receipt).not.toBeNull()
    expect(receipt.totalPrice).toBe(17)
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).not.toContain('Error:')
  })

  it('accepts an uppercase, whitespace-padded quit command', async () => {
    const { receipt, output } = await runWithInput(['  QuIt  '])

    expect(receipt).toBeNull()
    expect(output).toContain('Goodbye!')
    expect(output).not.toContain('Receipt:')
  })

  it('ends cleanly when input is empty (EOF before any answer)', async () => {
    const { receipt, output } = await runWithInput([])

    expect(receipt).toBeNull()
    expect(output).toContain('Input ended before checkout. Goodbye!')
    expect(output).not.toContain('Receipt:')
  })

  it('ends cleanly when input closes while waiting for a quantity', async () => {
    const { receipt, output } = await runWithInput(['1'])

    expect(receipt).toBeNull()
    expect(output).toContain('Quantity:')
    expect(output).toContain('Input ended before checkout. Goodbye!')
    expect(output).not.toContain('Added')
    expect(output).not.toContain('Receipt:')
  })

  it('ends cleanly on EOF after an addition without checking out or reducing stock', async () => {
    const products = createProducts()
    const { receipt, output } = await runWithInput(['1', '2'], { products })

    expect(receipt).toBeNull()
    expect(output).toContain('Added 2 x Coffee to the cart.')
    expect(output).toContain('Cart total: $17.00')
    expect(output).toContain('Input ended before checkout. Goodbye!')
    expect(output).not.toContain('Receipt:')
    expect(products[0].quantityAvailable).toBe(5)
  })

  it('uses the exported default catalogue when no products option is supplied', async () => {
    const input = new PassThrough()
    const output = new PassThrough()
    let text = ''

    output.setEncoding('utf8')
    output.on('data', (chunk) => {
      text += chunk
    })

    const session = runCli({ input, output })
    input.end('1\n2\nquit\n')
    const receipt = await session
    await new Promise((resolve) => setImmediate(resolve))

    expect(receipt).toBeNull()
    expect(text).toContain('Coffee Beans')
    expect(text).toContain('Reusable Bottle')
    expect(text).toContain('Cart total: $17.00')
    expect(text).toContain('Goodbye!')
  })
})
