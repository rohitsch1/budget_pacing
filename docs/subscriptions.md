# Daysure Plus subscriptions (RevenueCat)

Without a key, Plus is free for everyone.

**US launch price (chosen 2 January 2027):** $29.99 a year with a 7-day free trial, or $4.99 a month without a trial. The app shows whatever price the store returns, so set these in Play Console; they are not in the code.

To start charging:

1. **Play Console:** create the app `app.pace.daily`, then a yearly ($29.99) and a monthly ($4.99) auto-renewing subscription. Add a 7-day free trial offer to the yearly one only, and review the local price for each country.
2. **RevenueCat:** create a project and connect the Play app with a service account JSON file. Google can take up to 36 hours to accept it.
3. **RevenueCat product catalog:** add both products, create an entitlement with the identifier `plus`, attach both products, and create a default offering with the Annual and Monthly packages.
4. **RevenueCat restore behavior:** keep "Transfer to new App User ID", because the app has no accounts.
5. Copy `.env.example` to `.env.local` and paste the public Android key (`goog_...`). Never use a secret key. A Test Store key works only in development builds.
6. Build a new app, upload it to a closed test track, add your account under License testing, and test: buy, cancel, restore, pending payment, reopening offline.

Code: `src/features/plus/`. Paid: adding goals, past-cycle insights, adding categories, CSV export.
Always free: the daily number, spends, receipt sharing, backup and restore, and everything someone already created.
