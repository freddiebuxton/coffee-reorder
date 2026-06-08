# ☕ Coffee Reorder

Voice-triggered reorder for **Modern Standard Coffee — Momentum Espresso 2x1kg Whole Bean**.

Say *"Hey Google, reorder coffee"* → authenticated cart created → one-tap checkout link emailed to you.

---

## How it works

```
Hey Google, reorder coffee
        ↓
Google Routine fires webhook
        ↓
Render server authenticates with your MSC account via Shopify API
        ↓
Creates a pre-filled cart with 2x1kg Momentum Espresso
        ↓
Emails you a one-tap checkout link (address + card pre-filled)
        ↓
You tap Pay — done
```

> **Why one tap?** Shopify intentionally prevents fully automated payment completion
> to protect against fraud. The checkout link is pre-authenticated and all your
> details are filled in — it's literally just a Pay button.

---

## Deploy to Render (free, ~10 mins)

### 1. Put this on GitHub
- Create a free account at github.com
- New repository → name it `coffee-reorder`
- Upload all these files

### 2. Deploy on Render
- Create free account at render.com
- New → Web Service → connect your GitHub repo
- Render detects `render.yaml` automatically
- Build command: `npm install`
- Start command: `npm start`

### 3. Set environment variables
In Render dashboard → your service → **Environment**:

| Key | Value |
|-----|-------|
| `MSC_EMAIL` | Your modernstandardcoffee.co.uk login email |
| `MSC_PASSWORD` | Your modernstandardcoffee.co.uk password |
| `EMAIL_USER` | Your Gmail address |
| `EMAIL_PASS` | Gmail App Password (see below) |
| `WEBHOOK_SECRET` | Any string you choose, e.g. `coffee-freddie-2026` |

**Gmail App Password:**
1. Go to myaccount.google.com/apppasswords
2. Requires 2-factor auth to be enabled
3. Create → name it "Coffee Reorder"
4. Copy the 16-character code → paste into `EMAIL_PASS`

### 4. Your webhook URL
Once deployed, Render gives you a URL like:
`https://coffee-reorder-xxxx.onrender.com`

Your full webhook URL is:
`https://coffee-reorder-xxxx.onrender.com/reorder?token=YOUR_WEBHOOK_SECRET`

---

## Set up Google Routine

1. Open **Google Home** app on Android
2. Routines → **+** → Add routine
3. **Starter:** Voice → type: `reorder coffee`
4. **Action:** Add action → Communicate & announce → Webhook
5. Paste your full webhook URL, method: **POST**
6. Save

---

## Troubleshooting

**"Login failed"** → Your MSC account uses a passkey (Google sign-in). You need to set a separate password on your MSC account, or use the email/password you registered with originally.

**Email not arriving** → Make sure you're using a Gmail App Password, not your regular Gmail password.

**Render goes to sleep** → Free Render services sleep after 15 mins of inactivity. The first trigger after sleep takes ~30 seconds to wake up. Upgrade to a paid plan ($7/mo) to keep it always-on.
