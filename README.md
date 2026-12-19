# QuotePad — Notion-powered daily quote reader

A personal, installable web app for reading and copying quotes from your existing Notion Quotes database.

## What it does
- Connects to Notion through Notion OAuth (no Notion password in the app).
- Reads the existing Quotes data source.
- Shows the latest collection and all saved quotes.
- Copies one quote with its author/book, or copies the latest collection.
- Search by quote, author, book, or theme.
- Can be installed on Android from the browser once hosted over HTTPS.

## Important setup
This is a working starter project, not a hosted live service. It needs a small Node.js server and a Notion OAuth integration before it can connect to your workspace.

### 1. Create a Notion integration
1. Open https://www.notion.so/profile/integrations
2. Create a public integration and enable the OAuth redirect URI.
3. Add the app's deployed callback URL, for example `https://YOUR-DOMAIN/auth/notion/callback`.
4. Copy its OAuth client ID and client secret.

### 2. Configure the server
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env`.
3. Fill in `NOTION_CLIENT_ID`, `NOTION_CLIENT_SECRET`, `NOTION_REDIRECT_URI`, `BASE_URL`, and a strong random `SESSION_SECRET`.
4. Keep `NOTION_DATA_SOURCE_ID` set to the existing Quotes data source ID, unless you intentionally change databases.
5. Run `npm install` and `npm start`.

### 3. Grant access to the existing Quotes database
When authorizing the integration in Notion, choose the existing Quotes database/data source when Notion asks which pages it may access. The database must be shared with the integration.

Expected properties:
- Quote (title)
- Author (rich text)
- Book (rich text)
- Theme (multi-select)
- Goodreads URL (URL)
- Source Notes (rich text)

### 4. Install on Android
Deploy the app on an HTTPS host. Open its URL in Chrome on Android, open the browser menu, and choose **Add to Home screen** or **Install app**.

## Security and deployment notes
- Never commit `.env` or share the OAuth client secret.
- Use HTTPS in production.
- Use a persistent server/volume because the SQLite file stores the OAuth access token.
- Use a persistent session store and rate limiting before exposing this beyond personal use.
- This starter is designed for one personal workspace. It does not yet implement multi-user accounts, token encryption at rest, quote favourites, or editing Notion records.
- Notion API property names are expected to match the existing database schema exactly.

## Current limitation
The app fetches the latest records and groups the newest created date as the latest collection. If your automation inserts all five quotes as separate pages, they should appear together. If it later uses a dedicated quote-date property, update the query/rendering to group by that property instead of Notion page creation time.
