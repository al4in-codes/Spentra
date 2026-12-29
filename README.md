# Spentra

**Know Your Money. Own Your Future.**

Spentza is a personal finance web app that turns your monthly income into a daily spending budget. Every payment you record reduces the day's remaining allowance, and an assistant named Penny answers your money questions.

**Live site:** https://kaicodes-beer.github.io/Spentra/

```
Daily budget = Monthly income / 30
Example: 1,00,000 / 30 = 3,333 a day. Spend 1,750 and 1,583 is left.
```

## Features

- **Daily budget engine:** income divided by 30, updated with every completed expense.
- **30-day cycles:** renew automatically, with cycle history and optional carry-forward of unused allowance.
- **Dashboard:** six overview cards, a progress ring for today, a category donut, trend charts (daily, weekly, monthly, category, income vs spend) and recent transactions.
- **Transactions:** add payments, filter by type, correct categories, delete, and export CSV.
- **Automatic categories:** detected from the merchant name (Swiggy, Blinkit, Amazon, Uber, Netflix and more). Unknown payments show as Uncategorized UPI Payment, and your corrections are remembered.
- **Payment types:** Expense, Income, Refund and Self transfer. Own-account transfers are never counted twice, and failed payments are ignored.
- **Financial score (0 to 100):** only overspending on non-essentials lowers it. Groceries, transport, healthcare, education and bills are never penalised.
- **Analytics, Calendar and Savings Goals:** category breakdowns, a spending heatmap with a no-spend streak, and progress bars for goals.
- **Alerts:** a bell menu with a morning budget message, a note for each expense, an 80% warning, an overspend alert and a daily report notice.
- **Penny, the assistant:** type a question and press Enter. Finance questions come first, and answers use your own figures.
- **Interface:** brutalist design (thick borders, hard offset shadows, mono and heavy display type) over an animated cosmic background of drifting stars, shooting stars and moving nebula glow, a centred bottom navigation dock with an elastic sliding block, elastic filters for Spending Trends and Transactions, and a light/dark toggle with a squash animation.

## Penny

Penny works in two modes:

| Mode | When | What you get |
|---|---|---|
| AI answers | A Penny server is connected (see below) | Any question, finance first, using your real figures |
| Built-in answers | No server connected | Spentza help, your numbers, and common money topics |

Penny is an AI assistant and can make mistakes. It is not a licensed financial advisor, so check important decisions with a professional.

## Project structure

```
index.html        The whole website (HTML, CSS and JavaScript in one file)
server.js         Optional backend: Express + MySQL + Penny routes
schema.sql        MySQL database schema
package.json      Backend dependencies
.env.example      Backend settings template
```

## Run the website

No install or build step is needed. Open `index.html` in a modern browser.

To publish it on GitHub Pages:

1. Keep `index.html` at the top level of the repository.
2. Go to **Settings, Pages**, set **Source** to **Deploy from a branch**, choose `main` and `/ (root)`, then **Save**.
3. Leave the **Custom domain** box empty unless you own a domain.
4. After a minute or two the site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

## Privacy and security

- Spentra never asks for bank passwords, UPI PINs or OTPs.
- There is no live bank connection. Payments are entered by hand.
- On the website, data is stored in the browser on your device only. It does not sync, and clearing browser data erases it.
- Passwords are salted and hashed before storage.
- Use Settings to clear transactions or delete your account at any time.
- Do not commit `.env` files, API keys or database files to this repository.
- Do not enter real financial details on a public deployment until the site is connected to the full backend.

## Known limitations

- Single account per device.
- No bank or Account Aggregator integration yet.
- Notifications appear inside the app only, not as push notifications.
- CSV export only, with no PDF export.
- Google sign-in and password reset need a backend and are not active.

## Tech stack

HTML, CSS and vanilla JavaScript for the frontend. Node.js, Express, MySQL and the Anthropic API for the optional backend.

## License

Add a licence of your choice. On GitHub, choose **Add file, Create new file**, name it `LICENSE`, and click **Choose a license template**.
