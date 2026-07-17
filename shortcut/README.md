# iOS Shortcut — "Save to Instamap"

This is the automation piece: it puts **Instamap** in the Instagram share sheet
so saving a reel is one tap. (Android users get the same thing free via the PWA
share target — see the main README.)

> Why a Shortcut and not the app directly? iOS doesn't let a web app register
> itself as a share target. A Shortcut can, and it just forwards the reel URL to
> your backend — so from your side it feels identical to sharing to any app.

## One-time setup (2 minutes)

1. Open the **Shortcuts** app → **+** to create a new shortcut.
2. Tap the shortcut's name → **⋯** → toggle **Show in Share Sheet** ON.
   - Under **Share Sheet Types**, keep **URLs** (and **Text**) enabled.
3. Add these actions in order:

   **a. Receive input**
   - The share-sheet input arrives as *Shortcut Input*. Add an
     **If** → *Shortcut Input* **has any value** to be safe, or just use it directly.

   **b. Get Contents of URL** (this is the POST to your backend)
   - URL: `https://YOUR-BACKEND-HOST/api/reels`
   - Method: **POST**
   - Request Body: **JSON**
     - Add field `url` (Text) → value = **Shortcut Input**
   - Headers:
     - `Content-Type` = `application/json`
     - `x-api-token` = *the same value you set as `API_TOKEN`* (if you set one)

   **c. (optional) Show Notification**
   - Text: `Get Contents of URL` → so you see the extracted restaurant name.

4. Name it **Save to Instamap** and pick an icon.

## Using it

1. In Instagram, open the reel → **Share (paper-plane)** → **Share to…** →
   **Save to Instamap**.
2. Done. The reel URL is sent to your backend, which extracts + enriches the
   restaurant and adds it to your list at `https://YOUR-BACKEND-HOST/`.

## Sharing with your partner

- Send them the shortcut (Shortcuts → share the shortcut file), or have them
  recreate these 3 actions. Point it at the **same backend URL + token** and you
  both add to the same shared list.

## Notes

- If saving does nothing, open the shortcut and run it once with a reel URL
  copied to the clipboard to see the response — a `login required` error means
  the backend needs Instagram cookies (`IG_COOKIES_FILE`, see `backend/.env.example`).
- Keep `API_TOKEN` set so a stranger who finds your URL can't spam it.
