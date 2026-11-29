# FoodTruth

Take a photo of a packaged food label or a cooked meal. FoodTruth tells you, in plain words, whether it suits **you** — your age, health, diet and goal — with the reasons, a label truth check, calories, Nutri-Score, NOVA, glycemic load and the Shifa Score.

- **Just decide**: a clear Yes/No, the reason, the evidence, and "think again if…" scenarios
- **Full report**: verdict, per-serving nutrition, who should eat it, scores, label truth check, front-vs-back claims, better choices
- **Cooked meals**: items, portions, calories and how the meal fits your day
- **Records**: history, daily food log, weekly trends, health profile (saved in your browser)
- **40 languages**, including all 22 scheduled Indian languages
- Works on phone, tablet and desktop; live camera, gallery, upload, drag-and-drop and paste

## How it works

This repo is the app's screens only. The AI, prompts and food data run on the FoodTruth server (a Cloudflare Worker in a separate private repo).

- Everyone gets **7 free checks a day**.
- After that, people can add **their own API key** (Anthropic, OpenAI or Google — only accurate vision models are offered). The key stays in their browser and is used only for their own checks.

## Settings

Edit `config.js`:

```js
window.FOODTRUTH_CONFIG = {
  proxyUrl: "https://foodtruth-server.<your-subdomain>.workers.dev",
  turnstileSiteKey: "<Cloudflare Turnstile site key>",
  claudeLink: ""
};
```

## Publish with GitHub Pages

Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)` → Save. The site appears at `https://<user>.github.io/FoodTruth/`.

Results are estimates from photos and are not medical advice.
