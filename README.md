# My Study Vault (v6)

আপনার ব্যক্তিগত স্টাডি হাব — নোট, PDF, ছবি, ভিডিও, ফোল্ডার, রিভিশন, পোমোডোরো আর অগ্রগতির হিসাব।
এটি একটি **static website** (HTML + CSS + JavaScript) — কোনো সার্ভার/ডাটাবেস লাগে না।

## ফাইলগুলো

- `index.html` — মূল পেজ (markup)
- `styles.css` — সম্পূর্ণ ডিজাইন/স্টাইল
- `app.js` — সম্পূর্ণ অ্যাপ লজিক (IndexedDB, reader, TTS, Pomodoro ইত্যাদি)
- `screenshots/` — প্রিভিউ ছবি

## লোকালে চালানো

সবচেয়ে সহজ: `index.html` ডাবল-ক্লিক করে ব্রাউজারে খুলুন।

> নোট: প্রথমবার আইকন ও ফন্ট লোড হতে ইন্টারনেট লাগতে পারে (Lucide + Google Fonts CDN)।

## GitHub Pages-এ হোস্ট করার নিয়ম

### ১) GitHub-এ একটি নতুন রিপোজিটরি বানান
- GitHub এ গিয়ে **New repository** দিন (যেমন: `my-study-vault`)
- Public রাখুন

### ২) এই ফোল্ডারের ফাইলগুলো আপলোড/পুশ করুন

**Option A — GitHub website থেকে (সবচেয়ে সহজ):**
1. রিপোজিটরির পেজে **Add file -> Upload files** যান
2. এই ফোল্ডারের সব ফাইল (`index.html`, `styles.css`, `app.js`, `screenshots` ফোল্ডার) টেনে দিন
3. **Commit changes** ক্লিক করুন

**Option B — Git দিয়ে (Terminal/PowerShell):**
```bash
git init
git add .
git commit -m "Initial commit: My Study Vault v6"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/<YOUR-REPO>.git
git push -u origin main
```

### ৩) GitHub Pages চালু করুন
1. রিপোজিটরিতে যান -> **Settings**
2. বাম পাশে **Pages**
3. Source = `Deploy from a branch`
4. Branch = `main` এবং Folder = `/ (root)` সিলেক্ট করুন
5. **Save** দিন

কিছুক্ষণ পর (১-২ মিনিট) আপনার সাইট লাইভ হবে:
`https://<YOUR-USERNAME>.github.io/<YOUR-REPO>/`

## ডেটা কোথায় থাকে?

আপনার নোট/ফাইল/প্রগ্রেস ব্রাউজারের **IndexedDB/localStorage**-এ সেভ হয় (আপনার নিজের ডিভাইসে)।
GitHub/সার্ভারে কোনো ডেটা আপলোড হয় না। অন্য ডিভাইসে নিতে অ্যাপের **Backup/Restore** ব্যবহার করুন।
