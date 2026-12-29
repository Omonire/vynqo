# LinkedIn setup

Vynqo posts to the user's personal LinkedIn profile with the "Share on LinkedIn" product and the `w_member_social` scope. Each user logs in from Telegram with `/connect`.

## 1. Make a LinkedIn app

1. Go to <https://developer.linkedin.com/> and open **My apps** → **Create app**.
2. Link the app to a LinkedIn Page when asked. (You still do not need page posting. This is a LinkedIn requirement for new apps.)
3. Copy the **Client ID** and **Client Secret** into `.env`:

   ```
   LINKEDIN_CLIENT_ID=...
   LINKEDIN_CLIENT_SECRET=...
   PUBLIC_URL=https://your-public-url
   ```

4. In the app's **Products** tab, request:
   - **Share on LinkedIn** (self-serve, gives `w_member_social`).
   - **Sign In with LinkedIn using OpenID Connect** (self-serve, gives `openid` and `profile`).
5. In **Auth** → **Authorized redirect URLs**, add:

   ```
   <PUBLIC_URL>/linkedin/callback
   ```

   `PUBLIC_URL` must be reachable from the user's browser and must not end with a slash. On a laptop, use a tunnel such as ngrok or Cloudflare Tunnel. You can also set `LINKEDIN_REDIRECT_URI` if you need a different callback URL.

## 2. What happens on `/connect`

1. The bot sends the user a link: `<PUBLIC_URL>/linkedin/connect?tg=<telegram id>`.
2. The server checks the Telegram ID and redirects to LinkedIn with scope `openid profile w_member_social` and a signed `state` value (`<id>.<hmac>`).
3. LinkedIn redirects back to `/linkedin/callback?code=...&state=...`.
4. Vynqo checks the `state` signature (HMAC-SHA256 with `STATE_SECRET`, falling back to `LINKEDIN_CLIENT_SECRET`), exchanges the code for a token at `https://www.linkedin.com/oauth/v2/accessToken`, and reads the member ID from `https://api.linkedin.com/v2/userinfo` (`sub`).
5. The token, member ID, name and expiry date are saved on the user row. A message goes to the user in Telegram.

## 3. How a post is published

`POST https://api.linkedin.com/rest/posts` with these headers:

- `Authorization: Bearer <token>`
- `LinkedIn-Version: <LINKEDIN_API_VERSION>` (default `202611`, format `YYYYMM`)
- `X-Restli-Protocol-Version: 2.0.0`

Body: `author: "urn:li:person:<sub>"`, `commentary` (the post text), `visibility: "PUBLIC"`, `distribution.feedDistribution: "MAIN_FEED"`, `lifecycleState: "PUBLISHED"`, `isReshareDisabledByAuthor: false`.

The scheduler does the timing. LinkedIn's posting API has no schedule field, so Vynqo checks its own database every 30 seconds and publishes due posts.

## 4. Limits and expiry

- "Share on LinkedIn" allows about 150 posts per member per day and 100,000 requests per app per day. Vynqo's own plan limits (3 / 30 / 120 posts a month) are much lower.
- Access tokens from OpenID Connect expire. When a publish fails with an auth error, the bot tells the user to send `/connect` again. `/status` shows whether LinkedIn is connected.
- Personal profiles only. Posting to a company page needs the vetted **Community Management API**, which is limited to legal organisations and reviewed by LinkedIn. That is not built in this version.
- `r_member_social` (reading posts and analytics) is a closed product. Trend intelligence and growth analytics need a separate data source later.

## 5. Testing

- Without LinkedIn values, `/connect` replies that LinkedIn is not set up, and `/linkedin/connect` returns 503. The rest of the bot works in mock mode.
- The offline smoke check (`npm run smoke`) covers the signed state, the connect URL scope, and the scheduler's behaviour with and without a connected account. It does not call LinkedIn.
- Check the real token exchange and the `/rest/posts` body against the live API once you have an app. If LinkedIn replies that the version header is wrong, set `LINKEDIN_API_VERSION` to a version listed in LinkedIn's API changelog.
