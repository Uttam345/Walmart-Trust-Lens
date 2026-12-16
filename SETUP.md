# Walmart TrustLens Setup Guide

## Required Environment Variables

To enable full AI functionality, you need to configure the following environment variables:

### 1. Google Gemini API Key

1. Go to [Google AI Studio](https://ai.google.dev/gemini-api/docs)
2. Create an account or sign in
3. Generate a new API key
4. Open `.env.local` file in the project root
5. Replace `your_gemini_api_key_here` with your actual API key:

```bash
GEMINI_API_KEY=your_actual_api_key_here
```

### 2. Groq API Key (chat)

1. Go to [Groq Console](https://console.groq.com/keys)
2. Sign in and create an API key
3. Add it to `.env.local`:

```bash
GROQ_API_KEY=your_actual_api_key_here
```

### 3. MongoDB

1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a database user and allow your IP address. For a hosted server, also add the host's outbound addresses to the Atlas IP access list.
3. Copy the connection string into `.env.local`:

```bash
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority
```

The app makes the `users`, `sessions`, `products` and `scans` collections itself. It also makes the indexes: a unique email, a unique session token hash, a session expiry index, a unique product barcode, and one scan row per account and barcode.

### 4. Walmart Affiliate API

1. Create an application at [walmart.io](https://walmart.io)
2. Upload your public key and copy the consumer ID and key version
3. Paste the matching private key into `.env.local`, with `\n` for each line break:

```bash
WALMART_CONSUMER_ID=your_consumer_id
WALMART_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
```

Every lookup found on Walmart is saved to MongoDB, so the next lookup for that barcode is a database read.

### 5. Optional: barcode lookup service

After MongoDB and Walmart, the barcode route can ask barcodelookup.com. Add the key to `.env.local`:

```bash
BARCODE_API_KEY=your_barcode_api_key
```

### 6. Public URL

For production, set the public address so links and page metadata use it:

```bash
NEXT_PUBLIC_APP_URL=https://your-domain.example
```

### 7. Restart the server

Restart `npm run dev` after you change `.env.local`.

## Production and redeployment checklist

1. Put the same variable names in your host's production environment settings. Do not upload `.env.local`.
2. Allow the host in MongoDB Atlas (IP access list or private network).
3. Serve the site over HTTPS. The session cookie is `Secure` in production, and the camera needs HTTPS.
4. Run `npm run build` and `npm start`, or connect the repo to Vercel or Cloudflare Workers (OpenNext).
5. Open `https://your-domain.example/api/health`. Each service should show `configured` and `status` should be `healthy`.
6. Create an account, sign in, scan a known barcode, send a chat message and sign out.

Rate limits are kept in server memory, so they count per instance. Shared data (accounts, sessions, scan history, product cache) is in MongoDB.

## Fallback mode

If a key is not configured, the application still runs:
- Chat uses the other AI provider, then a basic canned reply that the UI labels as such
- Image scans answer 503 with a clear message
- Barcode lookups check MongoDB and Walmart; if neither has the product, they answer 404
- Accounts answer 503 when `MONGODB_URI` is missing, and the auth page shows the error

## Troubleshooting

### "Status 400" Error
- Check that your API key is properly set in `.env.local`
- Ensure the API key is valid and not expired
- Restart the development server after changes

### AI Responses Not Working
- Verify your Gemini API key has sufficient quota
- Check the browser console for detailed error messages
- Ensure you have an active internet connection

## What each key enables

| Key | Feature | Without it |
| --- | --- | --- |
| `MONGODB_URI` | Accounts, sessions, scan history, product cache | Auth, scan history and barcode lookups are unavailable |
| `GROQ_API_KEY` | Assistant chat replies | Chat uses Gemini, then a labelled basic reply |
| `GEMINI_API_KEY` | Eco scanner image analysis and chat fallback | Eco scanner answers 503 |
| `WALMART_CONSUMER_ID` + `WALMART_PRIVATE_KEY` | Walmart product lookups | Lookups use the product cache, then the barcode service, then 404 |
| `BARCODE_API_KEY` | Barcode Lookup service | Lookups use only the product cache and Walmart |
