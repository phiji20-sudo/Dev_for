# Dev for — Local + Remote image persistence

This project serves a static site and an optional Flask backend that shares uploaded gallery images and music with other devices (for example, when forwarding the server with ngrok).

Quick start

1. Install dependencies

```powershell
cd "C:\Users\Phiji\OneDrive\Dev for"
python -m pip install -r requirements.txt
```

2. Start the server

```powershell
python server.py
```

3. (Optional) Forward port 5000 with ngrok so other devices on the internet can access it:

```powershell
ngrok http 5000
```

ngrok will display a public URL — open it on your phone or laptop. Both sites use the same forwarded port:

- Main website: `http://localhost:5000/`
- Envelope site: `http://localhost:5000/Gift/`

Notes

- Run only `python server.py`. It serves both websites and handles the shared upload APIs on port 5000. Do not start a second static server for the `Gift` folder.
- If devices are on the same LAN, open `http://<your-pc-ip>:5000/` for the main site or `http://<your-pc-ip>:5000/Gift/` for the envelope site.
- If Windows blocks incoming connections, allow port 5000 through the firewall:

```powershell
# Run as Administrator
New-NetFirewallRule -DisplayName "Allow Python 5000" -Direction Inbound -LocalPort 5000 -Protocol TCP -Action Allow
```

How it works

- Client (`script.js`) will detect the server at `/api/state` on page load. If available, gallery uploads from any device are stored under `uploads/` and recorded in `data/state.json`.
- Use the `+` button in the music player to import MP3, WAV, OGG, M4A, or AAC audio (up to 32 MB). With the Flask server running, imported files are saved under `music/uploads/` and added to the shared playlist in `data/state.json` for everyone using the same link.
- The Notes box shares posted notes through `data/state.json`. The Flowers box accepts Canva links and JPG, PNG, WEBP, or GIF uploads (up to 10 MB each); uploaded photos go under `uploads/flowers/`, and links and flower images are shared with visitors using the same site link.
- The Gallery has separate photo and video views. Videos stay in the selected album; MP4, WEBM, MOV, and M4V uploads are supported up to 32 MB each.
- The client polls `/api/state` every 5s to pick up gallery uploads, music tracks, notes, and flower updates from other devices.
- If the server is not running, gallery uploads fall back to `localStorage`, while imported music can play for the current visit only. Shared music imports require the Flask server; a static file server cannot accept uploads.

Troubleshooting

- If uploads appear in one device but not another, confirm you're using the server URL (ngrok or LAN IP) and not a static file server.
- Check the browser console for failed `fetch` calls (CORS or network errors). The Flask app serves files from the same origin so when using the ngrok/LAN URL it should match.

Persistent storage on Vercel

- Supabase is the PostgreSQL database and object storage used by the deployed app.
- Run `supabase_persistence.sql` in Supabase Dashboard > SQL Editor.
- In Vercel Project Settings > Environment Variables, add `SUPABASE_URL` and `SUPABASE_SECRET_KEY` for Production, then redeploy. The secret key must stay in Vercel and must not be committed or placed in browser code.
- For local use to share the same data, set those environment variables before starting `python server.py`. Without them, local development continues to use `data/state.json` and local upload folders.
- Data previously saved only in browser `localStorage` or local upload folders is not copied automatically; it must be migrated or uploaded again.
