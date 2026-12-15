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
2. Create a database user and allow your IP address
3. Copy the connection string into `.env.local`:

```bash
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority
```

The app makes the `users`, `sessions` and `products` collections itself. It also makes the indexes: a unique email, a session expiry index, and a unique product barcode.

### 4. Walmart Affiliate API

1. Create an application at [walmart.io](https://walmart.io)
2. Upload your public key and copy the consumer ID and key version
3. Paste the matching private key into `.env.local`, with `\n` for each line break:

```bash
WALMART_CONSUMER_ID=your_consumer_id
WALMART_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
```

Every lookup found on Walmart is saved to MongoDB, so the next lookup for that barcode is a database read.

### 5. Restart Development Server

After updating the environment variables:

```bash
npm run dev
```

## Fallback Mode

If a key is not configured, the application still runs:
- Chat uses the other provider, then canned replies
- The scanner answers 503 for image scans and "not found" for lookups
- The sign-in page says that accounts are not available yet

The application will continue to work but with reduced AI capabilities.

## Troubleshooting

### "Status 400" Error
- Check that your API key is properly set in `.env.local`
- Ensure the API key is valid and not expired
- Restart the development server after changes

### AI Responses Not Working
- Verify your Gemini API key has sufficient quota
- Check the browser console for detailed error messages
- Ensure you have an active internet connection

## Features Available

With proper configuration:
- ✅ Full AI-powered chat assistance
- ✅ Product recommendations
- ✅ Price comparisons
- ✅ Sustainability advice
- ✅ Smart shopping guidance

In fallback mode:
- ✅ Basic shopping assistance
- ✅ Predefined helpful responses
- ❌ Limited personalized recommendations
- ❌ Reduced AI capabilities
