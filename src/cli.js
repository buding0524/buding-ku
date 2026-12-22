import readline from 'node:readline'
import { products as defaultProducts } from './products.js'
import { CartError, ShoppingCart } from './shoppingCart.js'
import { formatCart, formatProductList, formatReceipt } from './format.js'

class InputClosedError extends Error {}

/**
 * Wrap Node's readline interface in a small question/answer helper.
 *
 * Answers are queued from readline's "line" events rather than relying on
 * `rl.question`. This matters for piped or preloaded input: several lines can
 * arrive in one chunk before the next prompt is displayed, and those lines
 * must be kept for later prompts instead of being dropped as stray input.
 *
 * If the input stream closes while a question is waiting, reject instead of
 * leaving the promise pending forever. This makes EOF (for example, piped
 * input that ends without "quit" or "checkout") deterministic and testable.
 */
function createPrompter (input, output) {
  const rl = readline.createInterface({ input, output, crlfDelay: Infinity })
  const queuedAnswers = []
  const waitingQuestions = []
  let closed = false

  rl.on('line', (line) => {
    const waitingQuestion = waitingQuestions.shift()

    if (waitingQuestion !== undefined) {
      waitingQuestion.resolve(line)
    } else {
      queuedAnswers.push(line)
    }
  })

  rl.on('close', () => {
    closed = true

    while (waitingQuestions.length > 0) {
      waitingQuestions.shift().reject(new InputClosedError())
    }
  })

  return {
    ask (prompt) {
      output.write(prompt)

      if (queuedAnswers.length > 0) {
        return Promise.resolve(queuedAnswers.shift())
      }

      if (closed) {
        return Promise.reject(new InputClosedError())
      }

      return new Promise((resolve, reject) => {
        waitingQuestions.push({ resolve, reject })
      })
    },
    close () {
      if (!closed) {
        rl.close()
      }
    }
  }
}

/**
 * Parse a quantity typed at the CLI. Only whole, positive decimal numbers
 * are accepted; "2.5", "0", "-1", "2abc" and an empty answer are invalid.
 *
 * @returns {number|null} the parsed quantity, or null when invalid
 */
export function parseQuantity (rawValue) {
  if (typeof rawValue !== 'string') {
    return null
  }

  const trimmed = rawValue.trim()

  if (!/^\d+$/.test(trimmed)) {
    return null
  }

  const quantity = Number(trimmed)
  return Number.isSafeInteger(quantity) && quantity > 0 ? quantity : null
}

/**
 * Run the interactive command-line shopping cart.
 *
 * Assumptions documented for the assignment:
 * - At the product prompt, "checkout" and "quit" are commands (case-insensitive).
 * - At the quantity prompt, only a positive whole number is valid.
 * - A failed action (unknown id, invalid quantity, too many units, or checkout
 *   with an empty cart) prints an error and returns to product selection.
 * - A successful checkout prints the receipt and ends the session. "quit" or
 *   the input stream ending leaves stock unchanged and also ends the session.
 * - Streams and the initial catalogue are injectable, so the complete CLI can
 *   be exercised by Vitest without spawning a child process.
 *
 * @returns {Promise<object|null>} the checkout receipt, or null on quit/EOF
 */
export async function runCli ({
  input = process.stdin,
  output = process.stdout,
  products = defaultProducts
} = {}) {
  const cart = new ShoppingCart(products)
  const prompter = createPrompter(input, output)
  const writeLine = (text = '') => output.write(`${text}\n`)

  writeLine('=== Command Line Shopping Cart ===')
  writeLine('Enter a product ID to add items. Type "checkout" to pay or "quit" to exit.')
  writeLine()

  try {
    while (true) {
      writeLine(
        formatProductList(cart.products, (product) => cart.getAvailableQuantity(product.id))
      )

      const rawChoice = await prompter.ask('\nProduct ID (or "checkout"/"quit"): ')
      const choice = rawChoice.trim()
      const command = choice.toLowerCase()

      if (command === 'quit') {
        writeLine('\nGoodbye!')
        return null
      }

      if (command === 'checkout') {
        try {
          const receipt = cart.checkout()
          writeLine()
          writeLine(formatReceipt(receipt))
          return receipt
        } catch (error) {
          if (error instanceof CartError) {
            writeLine(`\nError: ${error.message}\n`)
            continue
          }
          throw error
        }
      }

      if (choice === '') {
        writeLine('\nError: Please enter a product ID, "checkout", or "quit".\n')
        continue
      }

      // Tell the shopper about an unknown id before asking for a quantity.
      // ShoppingCart#addToCart still performs the same validation for callers
      // that use the domain API directly.
      if (!cart.products.some((product) => product.id === choice)) {
        writeLine(`\nError: Product "${choice}" does not exist.\n`)
        continue
      }

      const rawQuantity = await prompter.ask('Quantity: ')
      const quantity = parseQuantity(rawQuantity)

      if (quantity === null) {
        writeLine('\nError: Quantity must be a positive whole number.\n')
        continue
      }

      try {
        const line = cart.addToCart(choice, quantity)
        const product = cart.products.find((item) => item.id === line.productId)
        writeLine(`\nAdded ${quantity} x ${product.name} to the cart.`)
        writeLine(formatCart(cart))
        writeLine()
      } catch (error) {
        if (error instanceof CartError) {
          writeLine(`\nError: ${error.message}\n`)
          continue
        }
        throw error
      }
    }
  } catch (error) {
    if (error instanceof InputClosedError) {
      writeLine('\nInput ended before checkout. Goodbye!')
      return null
    }
    throw error
  } finally {
    prompter.close()
  }
}
