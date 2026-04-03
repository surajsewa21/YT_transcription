# YT Transcript

A clean web app that extracts YouTube video transcripts. Paste a link, pick a language, and grab the transcript.

![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.x-000000?logo=flask)
![License](https://img.shields.io/badge/License-MIT-green)

---

## Features

- **Paste any YouTube URL** — watch, short, embed, live, or raw video ID
- **Language selection** — default English, or check all available languages with one click
- **Output formats** — plain text or SRT subtitles
- **Copy & download** — one-click copy to clipboard or download as `.txt` / `.srt`
- **Word count** — displayed above the transcript
- **Dark / light theme** — toggle in the header, remembers your preference
- **Keyboard friendly** — press Enter to fetch
- **Mobile responsive** — works on phones and tablets
- **No accounts, no databases, no external APIs** — 100% self-contained

---

## Run Locally

```bash
# 1. Clone this repo
git clone https://github.com/YOUR_USERNAME/yt-transcript.git
cd yt-transcript

# 2. (Recommended) Create a virtual environment
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Run
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

---

## Deploy to Render (Free)

1. Push this repo to **GitHub**
2. Go to [render.com](https://render.com) → **New → Web Service**
3. Connect your GitHub repo
4. Render will auto-detect the settings from `render.yaml`
5. Click **Deploy**

Your app will be live at `https://your-app-name.onrender.com`

> **Note:** YouTube may block cloud server IPs. The app includes retry logic to handle transient blocks, but some requests may still fail. For maximum reliability, run locally.

---

## Project Structure

```
yt-transcript/
├── app.py               # Flask backend
├── requirements.txt     # Python dependencies
├── render.yaml          # Render deployment config
├── README.md            # This file
├── .gitignore           # Git ignore rules
├── templates/
│   └── index.html       # Main page template
└── static/
    ├── style.css        # Stylesheet (light + dark themes)
    └── script.js        # Client-side logic
```

---

## API Endpoints

### `POST /api/transcript`

Fetch a transcript.

```json
// Request
{ "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "lang": "en", "format": "text" }

// Response
{ "video_id": "dQw4w9WgXcQ", "language": "en", "format": "text", "transcript": "...", "word_count": 487 }
```

### `POST /api/languages`

List available transcript languages.

```json
// Request
{ "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ" }

// Response
{ "video_id": "dQw4w9WgXcQ", "languages": [{ "code": "en", "name": "English", "is_generated": true }] }
```

---

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| **"Transcripts are disabled"** | Video owner turned off captions | Try another video |
| **"No transcript found"** | Language not available | Click **Check Languages** to see options |
| **"Video is unavailable"** | Private, deleted, or restricted | Use a different video |
| **"YouTube blocked this request"** | Cloud IP blocked by YouTube | Retry, or run locally |
| **"Network error"** | Server isn't running | Make sure the app is running |
| **Module not found** | Missing dependencies | Run `pip install -r requirements.txt` |

---

## License

MIT — use it however you like.
