const CENTS_PER_UNIT = 100

/**
 * Error raised for an expected, user-correctable shopping-cart problem.
 * `code` lets callers and tests distinguish errors without parsing messages.
 */
export class CartError extends Error {
  constructor (message, code) {
    super(message)
    this.name = 'CartError'
    this.code = code
  }
}

function toCents (price) {
  return Math.round(price * CENTS_PER_UNIT)
}

function fromCents (cents) {
  return cents / CENTS_PER_UNIT
}

function normalizeProductId (productId) {
  if (
    (typeof productId !== 'string' && typeof productId !== 'number') ||
    (typeof productId === 'number' && !Number.isFinite(productId))
  ) {
    throw new CartError(
      'Product ID must be a non-empty string or a finite number.',
      'INVALID_PRODUCT_ID'
    )
  }

  const id = String(productId).trim()

  if (id === '') {
    throw new CartError('Product ID must not be empty.', 'INVALID_PRODUCT_ID')
  }

  return id
}

function normalizeProduct (product) {
  if (product === null || typeof product !== 'object' || Array.isArray(product)) {
    throw new CartError('Each product must be an object.', 'INVALID_PRODUCT')
  }

  const { id, name, description, price, quantityAvailable } = product

  if (typeof id !== 'string' || id.trim() === '') {
    throw new CartError('A product must have a non-empty string id.', 'INVALID_PRODUCT')
  }

  if (typeof name !== 'string' || name.trim() === '') {
    throw new CartError(`Product "${id}" must have a non-empty name.`, 'INVALID_PRODUCT')
  }

  if (typeof description !== 'string') {
    throw new CartError(`Product "${id}" must have a string description.`, 'INVALID_PRODUCT')
  }

  // Multiplying by 100 must produce a whole number of cents. A tiny tolerance
  // avoids rejecting ordinary two-decimal prices due to binary representation.
  const rawCents = typeof price === 'number' ? price * CENTS_PER_UNIT : Number.NaN
  const cents = Math.round(rawCents)

  if (
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price < 0 ||
    !Number.isSafeInteger(cents) ||
    Math.abs(rawCents - cents) > 1e-7
  ) {
    throw new CartError(
      `Product "${id}" must have a non-negative price with at most two decimal places.`,
      'INVALID_PRODUCT'
    )
  }

  if (!Number.isSafeInteger(quantityAvailable) || quantityAvailable < 0) {
    throw new CartError(
      `Product "${id}" must have a non-negative whole-number quantityAvailable.`,
      'INVALID_PRODUCT'
    )
  }

  // Copy only the required fields so later changes to the caller's product
  // objects cannot silently change this cart's catalogue or stock.
  return {
    id: id.trim(),
    name: name.trim(),
    description,
    price: fromCents(cents),
    quantityAvailable
  }
}

/**
 * A shopping cart and its own private copy of the product catalogue.
 *
 * The cart is the public array `cart`. Every element contains exactly the
 * required fields: `{ productId, quantity, totalPrice }`.
 */
export class ShoppingCart {
  constructor (initialProducts) {
    if (!Array.isArray(initialProducts)) {
      throw new CartError('Products must be supplied as an array.', 'INVALID_PRODUCT')
    }

    const ids = new Set()
    this.products = initialProducts.map((product) => {
      const normalized = normalizeProduct(product)

      if (ids.has(normalized.id)) {
        throw new CartError(`Duplicate product id "${normalized.id}".`, 'INVALID_PRODUCT')
      }

      ids.add(normalized.id)
      return normalized
    })
    this.cart = []
  }

  _findProduct (productId) {
    return this.products.find((product) => product.id === productId)
  }

  _getProductOrThrow (productId) {
    const product = this._findProduct(productId)

    if (product === undefined) {
      throw new CartError(`Product "${productId}" does not exist.`, 'PRODUCT_NOT_FOUND')
    }

    return product
  }

  /**
   * Return how many more units of a product may be added right now.
   * Units already in the cart are reserved, although the product's own
   * `quantityAvailable` is only decreased by a successful checkout.
   */
  getAvailableQuantity (productId) {
    const id = normalizeProductId(productId)
    const product = this._getProductOrThrow(id)
    const line = this.cart.find((item) => item.productId === product.id)
    return product.quantityAvailable - (line?.quantity ?? 0)
  }

  /**
   * Add a positive whole number of units to the cart.
   *
   * Assumptions:
   * - Repeated adds for the same product are merged into one cart line, with
   *   quantity and totalPrice recalculated. This keeps one line per product.
   * - The quantity in the cart may not exceed the product's remaining stock.
   *   Stock itself is not decreased until checkout.
   *
   * @returns {object} a copy of the new or updated cart line
   */
  addToCart (productId, quantity) {
    const id = normalizeProductId(productId)

    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      throw new CartError('Quantity must be a positive whole number.', 'INVALID_QUANTITY')
    }

    const product = this._getProductOrThrow(id)
    const line = this.cart.find((item) => item.productId === product.id)
    const reserved = line?.quantity ?? 0
    const available = product.quantityAvailable - reserved

    if (quantity > available) {
      throw new CartError(
        `Cannot add ${quantity} x ${product.name}: only ${available} available.`,
        'INSUFFICIENT_STOCK'
      )
    }

    const unitCents = toCents(product.price)
    const newQuantity = reserved + quantity
    const lineCents = unitCents * newQuantity

    if (!Number.isSafeInteger(lineCents)) {
      throw new CartError(
        'The requested quantity makes this cart line too large to calculate safely.',
        'CART_TOTAL_TOO_LARGE'
      )
    }

    const totalPrice = fromCents(lineCents)

    if (line !== undefined) {
      line.quantity = newQuantity
      line.totalPrice = totalPrice
      return { ...line }
    }

    const newLine = {
      productId: product.id,
      quantity,
      totalPrice
    }
    this.cart.push(newLine)
    return { ...newLine }
  }

  /**
   * Calculate the total cost of all items currently in the cart.
   * The empty cart totals zero. Integer-cent arithmetic avoids float drift.
   */
  calculateTotal () {
    let totalCents = 0

    for (const line of this.cart) {
      const product = this._getProductOrThrow(line.productId)
      totalCents += toCents(product.price) * line.quantity

      if (!Number.isSafeInteger(totalCents)) {
        throw new CartError('The cart total is too large to calculate safely.', 'CART_TOTAL_TOO_LARGE')
      }
    }

    return fromCents(totalCents)
  }

  /**
   * Complete the purchase.
   *
   * Assumptions:
   * - Checking out an empty cart is an error. It changes no stock and does
   *   not clear the cart.
   * - A successful checkout decreases each product's `quantityAvailable` by
   *   the quantity bought, clears the cart, and returns a receipt snapshot.
   * - All lines are validated before any stock is changed, so a failed
   *   checkout cannot leave the catalogue partially updated.
   */
  checkout () {
    if (this.cart.length === 0) {
      throw new CartError('Cannot check out: your cart is empty.', 'EMPTY_CART')
    }

    const items = []
    let totalCents = 0
    let totalItems = 0

    // First validate every line and calculate the receipt without mutating.
    for (const line of this.cart) {
      const product = this._getProductOrThrow(line.productId)

      if (line.quantity > product.quantityAvailable) {
        throw new CartError(
          `Cannot check out ${line.quantity} x ${product.name}: only ${product.quantityAvailable} in stock.`,
          'INSUFFICIENT_STOCK'
        )
      }

      const lineCents = toCents(product.price) * line.quantity
      totalCents += lineCents
      totalItems += line.quantity

      if (!Number.isSafeInteger(totalCents) || !Number.isSafeInteger(totalItems)) {
        throw new CartError('The order is too large to calculate safely.', 'CART_TOTAL_TOO_LARGE')
      }

      items.push({
        productId: product.id,
        name: product.name,
        quantity: line.quantity,
        unitPrice: product.price,
        totalPrice: fromCents(lineCents)
      })
    }

    // Only now that the whole order is valid do we reduce the stock.
    for (const line of this.cart) {
      const product = this._getProductOrThrow(line.productId)
      product.quantityAvailable -= line.quantity
    }

    this.cart.length = 0

    return {
      items,
      totalItems,
      totalPrice: fromCents(totalCents)
    }
  }
}
