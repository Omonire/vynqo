# Payments (Paystack)

Vynqo uses [Paystack](https://paystack.com/) for subscriptions. Paystack covers cards in Nigeria, Ghana, South Africa, Kenya and international cards (USD where the account has it). Code: `src/payments.js`. No npm dependencies: Paystack is called with `fetch`, and webhook signatures are checked with `node:crypto`.

## Plans

| Plan | Price | Posts a month |
| --- | --- | --- |
| Free | $0 | 3 |
| Pro | $4.99 | 30 |
| Pro Plus (Elite) | $9.99 | 120 |

The amount is sent to Paystack in the smallest currency unit, for example 499 for $4.99. `PAYSTACK_CURRENCY` defaults to `USD`. If your Paystack account does not accept USD, set it to your account currency (`NGN`, `GHS`, `ZAR` or `KES`) and change the prices in `src/plans.js` to match.

## Setup

1. Make a Paystack account and copy the secret key (`sk_test_...` for testing, `sk_live_...` for real money) into `.env` as `PAYSTACK_SECRET_KEY`.
2. Set `PUBLIC_URL` to the public address of Vynqo (the same one used for LinkedIn).
3. In the Paystack dashboard, set the webhook URL to `<PUBLIC_URL>/pay/webhook`.
4. Optional: make two monthly plans in the Paystack dashboard and put their codes in `PAYSTACK_PLAN_PRO` and `PAYSTACK_PLAN_ELITE`. When these are empty, Vynqo creates the plans on the first upgrade (`POST /plan`) and saves the codes in the `meta` table. The plan code is tied to test or live mode, so the saved codes work for the same key mode only.
5. Optional: create a webhook signing secret (`whsec_...`) in the dashboard and put it in `PAYSTACK_WEBHOOK_SECRET`. When it is empty, Vynqo checks the older `x-paystack-signature` header with the secret key.

## User flow

1. The user sends `/subscription` or `/upgrade`.
2. The bot shows the plan and buttons: **Upgrade to Pro**, **Upgrade to Pro Plus (Elite)**, **Cancel renewal** (paid users only), **Compare plans**.
3. The first time, the bot asks for an email address (Paystack needs one for the receipt). It is saved on the user row.
4. The bot creates a payment link (`POST /transaction/initialize` with the plan code, the email, the amount, `callback_url: <PUBLIC_URL>/pay/callback` and metadata `{ telegram_id, plan }`) and sends a button that opens it.
5. After the card is charged, Paystack can confirm in two ways, and both are handled:
   - **Browser return**: Paystack sends the user to `/pay/callback?reference=...`. Vynqo calls `GET /transaction/verify/<reference>`, checks the status and amount, turns the plan on and shows "Payment complete".
   - **Webhook**: `POST /pay/webhook` with `charge.success`. Vynqo turns the plan on and messages the user.
   Both paths are safe to repeat: a payment reference is activated once. If the user closes the browser before the return page loads, the webhook still activates the plan.
6. The user gets a Telegram message: "Payment received. Your Pro plan is active until YYYY-MM-DD."

## Renewal, expiry, cancel

- Paystack plans renew monthly. Each `charge.success` (the first payment and every renewal) adds one month to `plan_expires_at`, starting from the current end date when the same plan is still active.
- When the user changes plan, Paystack makes a second subscription. Vynqo stops the old subscription (`POST /subscription/disable`) so the user is not billed twice.
- **Cancel renewal**: the confirmation button calls `POST /subscription/disable` with the stored subscription code and email token, then puts the user on Free at once.
- `subscription.create` stores the subscription code and email token and tells the user the next payment date.
- `subscription.not_renew` tells the user that renewal is off; the plan stays active until `plan_expires_at`.
- `subscription.disable` ends the paid plan and tells the user.
- `invoice.payment_failed` tells the user that the payment failed and the date when the plan ends.
- When the bot sees a user whose `plan_expires_at` is in the past, the plan drops to Free and the user gets a message. Admin plan switches (`/setplan`) have no expiry date.

## Webhook security

- The raw request body is used for the signature check, never a re-serialised JSON.
- `Paystack-Signature` (when `PAYSTACK_WEBHOOK_SECRET` is set): `t=<unix>,v1=<key id>:<hex>`. The check is HMAC-SHA512 over `<t>.<raw body>`, constant-time, with a 300-second window.
- `x-paystack-signature` (fallback): HMAC-SHA512 of the raw body with the secret key, constant-time.
- Bad signatures get `401`. Other methods on `/pay/webhook` get `405`.
- `/pay/callback` never trusts the query for money: it always asks Paystack `GET /transaction/verify/<reference>` and checks status and amount.

## Limits and notes

- Only the monthly post count is enforced by plan today (Free 3, Pro 30, Pro Plus 120). The plan feature lists are not enforced yet.
- Refunds, proration and plan change mid-month are handled by Paystack's own billing; Vynqo does not calculate proration.
- Paystack amounts are taken from the plan code; the amount in the transaction call is ignored by Paystack when a plan is set.
- Not tested with a live Paystack key yet. Test in test mode first (`sk_test_...`) with a Paystack test card.
