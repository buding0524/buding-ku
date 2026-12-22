# BTH012 Assignment 1 – Command Line Shopping Cart

A small, text-based shopping cart written in Node.js. The application uses
Node's built-in `readline` module to interact with the user and Vitest for its
unit tests. Runtime code has no third-party dependencies; the development
dependencies are the ones supplied by the assignment project template.

## Quick start

Requirements: a current Node.js release supported by the template tooling
(tested with Node.js 24 and npm 11).

```bash
npm install
npm run tests      # run the complete Vitest suite once
npm run lint       # check source and tests with ESLint
npm start          # start the command-line shopping cart
```

`npm test` starts Vitest in watch mode in an interactive terminal;
`npm run test:run` is another alias for a one-shot test run.

The exact commands used for the Part B submission checks are
`npm install`, `npm run tests`, `npm run start`, and `npm run lint`.

## Using the application

Each time the product list is shown, the **Available** column is the number of
units that can still be added to the cart. It is the product's
`quantityAvailable` minus any units of that product already reserved in the
cart.

1. Enter a product ID at the `Product ID (or "checkout"/"quit")` prompt.
2. Enter the quantity as a positive whole number.
3. The item is added to the cart. The current cart lines and **Cart total** are
   displayed, and the product list is shown again.
4. Enter `checkout` at the product prompt to finish. A receipt is displayed,
   stock is decreased, the cart is cleared and the session ends.
5. Enter `quit` at the product prompt to leave without buying anything. Stock
   is unchanged.

`checkout` and `quit` are case-insensitive. Product IDs and quantities are
trimmed. If an action fails (unknown product, invalid quantity, insufficient
stock or checkout with an empty cart), an error is displayed and the product
selection prompt is shown again.

### Example session

Abridged output:

```text
=== Command Line Shopping Cart ===
...
Available products:
ID | Product         | Price  | Available | Description
---+-----------------+--------+-----------+--------------------------------------
1  | Coffee Beans    | $8.50  | 10        | Medium-roast whole-bean coffee, 500 g
...
Product ID (or "checkout"/"quit"): 1
Quantity: 2

Added 2 x Coffee Beans to the cart.
Shopping cart:
  2 x Coffee Beans @ $8.50 = $17.00
Cart total: $17.00

...
Product ID (or "checkout"/"quit"): checkout

Receipt:
  2 x Coffee Beans @ $8.50 = $17.00
Total paid: $17.00
Thank you for shopping!
```

The CLI can also be driven by redirected input:

```bash
printf '1\n2\ncheckout\n' | npm start
```

## Project structure

| Path | Purpose |
| --- | --- |
| `src/products.js` | Initial product catalogue: ID, name, description, price and quantity available. |
| `src/shoppingCart.js` | Testable domain model: `ShoppingCart`, `CartError`, adding items, totals and checkout. |
| `src/format.js` | Formatting of product tables, cart summaries and receipts. |
| `src/cli.js` | Readline prompts, command/quantity parsing and the shopping loop. |
| `src/index.js` | Application entry point; also re-exports the public API without starting the CLI when imported. |
| `test/shoppingCart.test.js` | Domain unit tests, including errors, boundaries, rounding and checkout atomicity. |
| `test/format.test.js` | Unit tests for displayed prices, tables, cart summaries and receipts. |
| `test/cli.test.js` | End-to-end tests of the CLI using in-memory input/output streams. |
| `test/index.test.js` | Checks the entry-point exports. |
| `Dockerfile` | Builds a Node.js 24 image that clones the submitted public repository and starts the CLI. |
| `.dockerignore` | Keeps local dependencies, caches and generated files out of the Docker build context. |
| `SUBMISSION.md` | Part B submission checklist, Git/Docker validation steps and rubric mapping. |
| `VIDEO-WALKTHROUGH.md` | Time-boxed outline and speaking points for the 10–20 minute video walkthrough. |
| `Shopping-Cart-Documentation.pdf` | Printable design documentation generated from this README. |

## Design overview

The code is split into small, one-way layers so that the shopping rules can be
tested without a terminal:

- `src/products.js` supplies the initial catalogue data.
- `src/shoppingCart.js` owns the domain state and rules: stock, cart lines,
  totals and checkout. It has no knowledge of prompts or console output.
- `src/format.js` turns domain state into readable product tables, cart
  summaries and receipts without doing any money arithmetic.
- `src/cli.js` handles readline prompts, command parsing and the interactive
  loop. It catches expected `CartError`s and turns them into user messages.
- `src/index.js` is a thin entry point that starts the CLI only when run
  directly, while also exposing the public API for tests.

### Data flow

- **Add an item:** the CLI parses the product ID and quantity, then calls
  `ShoppingCart#addToCart`. The method validates both values, checks remaining
  stock after existing cart reservations, recalculates the line in integer
  cents, and merges the new quantity into that product's single cart line.
  The formatter then displays the updated cart and total.
- **Calculate the total:** `ShoppingCart#calculateTotal` walks the cart, sums
  `unitCents * quantity` for every line, and converts the safe integer result
  back to currency units.
- **Check out:** `ShoppingCart#checkout` first validates every line and builds
  the receipt without changing state. Only after the whole cart passes does it
  decrease each product's `quantityAvailable` and clear the cart. The CLI then
  prints the receipt and ends.

### Error handling and testability

- Expected problems are raised as `CartError` with a stable `code`
  (`INVALID_PRODUCT_ID`, `INVALID_QUANTITY`, `PRODUCT_NOT_FOUND`,
  `INSUFFICIENT_STOCK`, `EMPTY_CART`, and so on). The CLI catches these errors,
  prints the message, and returns to product selection.
- A checkout failure is atomic: if any line is invalid, no stock is reduced and
  the cart is left intact.
- `runCli` accepts injectable `input`, `output` and `products`, and the
  readline prompter queues lines from its `line` event. The complete CLI can
  therefore be tested with in-memory streams, including piped input and EOF.
- Tests are organised by responsibility: domain rules in
  `test/shoppingCart.test.js`, formatting in `test/format.test.js`, CLI
  behaviour in `test/cli.test.js`, and entry-point exports in
  `test/index.test.js`.

## How the requirements are covered

| Requirement | Implementation |
| --- | --- |
| Product listing | `products` in `src/products.js` is an array of product objects with `id`, `name`, `description`, `price` and `quantityAvailable`. The CLI displays the catalogue in a table. |
| User interaction | `runCli` in `src/cli.js` creates a `readline` interface and asks for a product ID and a quantity. |
| Shopping cart | `ShoppingCart#cart` is an array. Each element has exactly `productId`, `quantity` and `totalPrice`. |
| Checkout | `ShoppingCart#checkout` validates the cart, builds a receipt, decreases each product's `quantityAvailable` and clears the cart. |
| Total calculation | `ShoppingCart#calculateTotal` sums all lines using integer cents. `formatCart` displays the total after each addition. |
| Looping | `runCli` loops back to product selection after successful and unsuccessful actions, ending only after checkout, `quit`, or input ending. |
| Vitest tests | Four test files cover adding items, unknown products, excess quantities, empty checkout, stock decreases, totals, formatting, CLI flows, malformed input and edge cases. |

Run `npm run test:run` to execute all **123 tests**.

## Docker and Part B submission

Part B requires the project code in a public GitHub repository and a recorded
10–20 minute walkthrough. `SUBMISSION.md` contains the full checklist, the
Git/Docker verification commands and the rubric mapping;
`VIDEO-WALKTHROUGH.md` contains a time-boxed speaking plan that covers the
important tests first and then the implementation.

The Dockerfile clones the submitted repository from the HTTPS URL written
inside it. After replacing that URL with your own public repository and
pushing the final commit, build and run the image with:

```bash
docker build --no-cache -t assignment1 .
docker run --rm -it assignment1
```

## Assumptions

The assignment asks for realistic assumptions to be documented in code and
tests. The assumptions used here are:

- **Currency and rounding.** Prices are in one unspecified currency shown with
  a `$` symbol. Prices have at most two decimal places. All arithmetic is done
  in integer cents and converted back to currency units for display, avoiding
  floating-point drift (for example, `0.10 + 0.20` is exactly `0.30`).
- **Product identity.** Product IDs are non-empty strings. The default IDs look
  numeric (`"1"`–`"5"`), but they are identifiers rather than array indexes.
  The domain API also accepts a finite number and converts it to a string;
  surrounding whitespace is trimmed. IDs are otherwise matched exactly.
- **Repeated additions.** Adding the same product more than once merges the
  quantities into one cart line and recalculates that line's `totalPrice`. The
  cart therefore holds at most one line per product.
- **Stock reservation.** Stock in the catalogue (`quantityAvailable`) is only
  decreased by a successful checkout. Units already in the cart are reserved
  for validation and for the displayed available count, so the total quantity
  of a product in the cart can never exceed its stock.
- **Quantities.** A quantity must be a positive safe integer. Zero, negative,
  fractional, non-numeric and unsafe values are rejected. Adding the exact
  remaining stock is allowed.
- **Empty checkout.** Checking out with an empty cart is an error. It leaves
  the cart and stock unchanged and returns to product selection rather than
  ending the session.
- **Successful checkout.** A successful checkout computes the total, decreases
  every bought product's stock, clears the cart and returns a receipt snapshot.
  All lines are validated before any stock is changed, so a failed checkout
  cannot partially update the catalogue. In the CLI, checkout ends the session.
- **Zero-priced products.** A non-negative price is valid, so a free item can
  be added and checked out while its quantity is still tracked and reduced.
- **Exiting.** `quit` and end-of-input leave stock unchanged. End-of-input is
  handled cleanly instead of leaving a prompt waiting forever.
- **Storage.** All products, cart lines and stock live in memory for one run of
  the program; no files or databases are used. Each `ShoppingCart` receives its
  own copy of the catalogue.

These assumptions are also explained in comments beside the relevant code and
checked by the tests.
