from flask import Flask, request, jsonify, send_from_directory, render_template
from werkzeug.utils import secure_filename
import os
import json
import uuid
from datetime import datetime, timezone
from urllib.parse import urlsplit

app = Flask(__name__, static_folder='.', static_url_path='', template_folder='.')
app.config['MAX_CONTENT_LENGTH'] = 33 * 1024 * 1024
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VERCEL_RUNTIME = os.environ.get('VERCEL') == '1'
# Vercel's deployed files are read-only. Keep runtime-generated files under
# /tmp there, while preserving the existing project folders for local use.
WRITABLE_DIR = os.path.join('/tmp', 'dev-for') if VERCEL_RUNTIME else BASE_DIR
UPLOAD_DIR = os.path.join(WRITABLE_DIR, 'uploads')
MUSIC_DIR = os.path.join(BASE_DIR, 'music')
MUSIC_UPLOAD_DIR = os.path.join(WRITABLE_DIR, 'music', 'uploads')
FLOWER_UPLOAD_DIR = os.path.join(UPLOAD_DIR, 'flowers')
DATA_DIR = os.path.join(WRITABLE_DIR, 'data')
STATE_FILE = os.path.join(DATA_DIR, 'state.json')
ALLOWED_MUSIC_EXTENSIONS = {'.mp3', '.wav', '.ogg', '.m4a', '.aac'}
ALLOWED_FLOWER_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
AUDIO_MIME_TYPES = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
}
os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(MUSIC_UPLOAD_DIR, exist_ok=True)
os.makedirs(FLOWER_UPLOAD_DIR, exist_ok=True)
os.makedirs(DATA_DIR, exist_ok=True)

DEFAULT_STATE = {
    'galleryState': {'0': [], '1': [], '2': []},
    'heroImage': None,
    'musicTracks': [],
    'notes': [],
    'flowerImages': [],
    'flowerLink': None,
}


def is_allowed_canva_link(value):
    if not isinstance(value, str) or len(value) > 2000:
        return False
    try:
        parsed = urlsplit(value)
        host = (parsed.hostname or '').lower()
        port = parsed.port
    except ValueError:
        return False

    allowed_host = (
        host == 'canva.com'
        or host.endswith('.canva.com')
        or host == 'canva.site'
        or host.endswith('.canva.site')
        or host == 'canva.link'
    )
    return (
        parsed.scheme == 'https'
        and allowed_host
        and parsed.username is None
        and parsed.password is None
        and port in (None, 443)
    )


def normalize_state(state):
    gallery = state.get('galleryState', {})
    if isinstance(gallery, dict):
        gallery = {str(key): value for key, value in gallery.items() if isinstance(value, list)}
    else:
        gallery = {}

    for index in ['0', '1', '2']:
        gallery.setdefault(index, [])

    state['galleryState'] = gallery
    hero_image = state.get('heroImage')
    if isinstance(hero_image, str) and hero_image.startswith('/uploads/'):
        hero_filename = hero_image[len('/uploads/'):]
        if (
            hero_filename == os.path.basename(hero_filename)
            and os.path.isfile(os.path.join(UPLOAD_DIR, hero_filename))
        ):
            state['heroImage'] = hero_image
        else:
            state['heroImage'] = None
    else:
        state['heroImage'] = None

    music_tracks = state.get('musicTracks', [])
    if not isinstance(music_tracks, list):
        music_tracks = []

    valid_music_tracks = []
    for track in music_tracks:
        if not isinstance(track, dict):
            continue
        title = track.get('title')
        src = track.get('src')
        if not isinstance(title, str) or not isinstance(src, str):
            continue
        if not src.startswith('/music/uploads/') or os.path.splitext(src)[1].lower() not in ALLOWED_MUSIC_EXTENSIONS:
            continue
        valid_music_tracks.append({'title': title[:120], 'src': src})

    state['musicTracks'] = valid_music_tracks

    notes = state.get('notes', [])
    if not isinstance(notes, list):
        notes = []
    state['notes'] = [
        {
            'id': note['id'][:80],
            'text': note['text'][:500],
            'createdAt': note['createdAt'][:80],
        }
        for note in notes
        if isinstance(note, dict)
        and isinstance(note.get('id'), str)
        and isinstance(note.get('text'), str)
        and note.get('text', '').strip()
        and isinstance(note.get('createdAt'), str)
    ]

    flower_images = state.get('flowerImages', [])
    if not isinstance(flower_images, list):
        flower_images = []
    state['flowerImages'] = [
        image for image in flower_images
        if isinstance(image, str)
        and image.startswith('/uploads/flowers/')
        and os.path.splitext(image)[1].lower() in ALLOWED_FLOWER_IMAGE_EXTENSIONS
        and image[len('/uploads/flowers/'):] == os.path.basename(image)
    ]

    flower_link = state.get('flowerLink')
    state['flowerLink'] = flower_link if is_allowed_canva_link(flower_link) else None
    return state


def load_state():
    legacy_state_file = os.path.join(BASE_DIR, 'data_state.json')
    if os.path.exists(STATE_FILE):
        try:
            with open(STATE_FILE, 'r', encoding='utf-8') as f:
                loaded = json.load(f)
            if isinstance(loaded, dict):
                return normalize_state(loaded)
            return DEFAULT_STATE.copy()
        except Exception:
            return DEFAULT_STATE.copy()

    if os.path.exists(legacy_state_file):
        try:
            with open(legacy_state_file, 'r', encoding='utf-8') as f:
                legacy_state = json.load(f)
            if legacy_state:
                return normalize_state(legacy_state)
        except Exception:
            pass

    return DEFAULT_STATE.copy()


STATE = load_state()


def save_state():
    try:
        normalize_state(STATE)
        with open(STATE_FILE, 'w', encoding='utf-8') as f:
            json.dump(STATE, f, ensure_ascii=False, indent=2)
    except Exception as e:
        app.logger.error('Failed to save state: %s', e)


@app.route('/')
@app.route('/index.html')
def index():
    hero_image = None
    saved_hero = STATE.get('heroImage')
    if isinstance(saved_hero, str) and saved_hero.startswith('/uploads/'):
        filename = saved_hero[len('/uploads/'):]
        if filename == os.path.basename(filename) and os.path.isfile(os.path.join(UPLOAD_DIR, filename)):
            hero_image = saved_hero

    return render_template(
        'index.html',
        hero_image_url=hero_image or '/images/upload-placeholder.svg',
    )


@app.route('/Gift/', defaults={'filename': 'index.html'})
@app.route('/Gift/<path:filename>')
def gift_site(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'Gift'), filename)


@app.route('/api/state', methods=['GET'])
def get_state():
    return jsonify(STATE)


@app.route('/api/upload', methods=['POST'])
def upload():
    if 'file' not in request.files:
        return jsonify({'error': 'no file'}), 400
    file = request.files['file']
    index = int(request.form.get('index', 0))
    filename = secure_filename(file.filename)
    save_name = filename
    base, ext = os.path.splitext(save_name)
    counter = 1
    while os.path.exists(os.path.join(UPLOAD_DIR, save_name)):
        save_name = f"{base}-{counter}{ext}"
        counter += 1

    path = os.path.join(UPLOAD_DIR, save_name)
    file.save(path)
    url = f"/uploads/{save_name}"

    STATE['galleryState'].setdefault(str(index), [])
    STATE['galleryState'][str(index)].append(url)
    save_state()

    return jsonify({'ok': True, 'url': url})


@app.route('/api/upload/hero', methods=['POST'])
def upload_hero():
    if 'file' not in request.files:
        return jsonify({'error': 'no file'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename)
    save_name = filename
    base, ext = os.path.splitext(save_name)
    counter = 1
    while os.path.exists(os.path.join(UPLOAD_DIR, save_name)):
        save_name = f"{base}-{counter}{ext}"
        counter += 1

    path = os.path.join(UPLOAD_DIR, save_name)
    file.save(path)
    url = f"/uploads/{save_name}"
    STATE['heroImage'] = url
    save_state()

    return jsonify({'ok': True, 'url': url})


@app.route('/api/upload/music', methods=['POST'])
def upload_music():
    if 'file' not in request.files:
        return jsonify({'error': 'No audio file was provided.'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_MUSIC_EXTENSIONS:
        return jsonify({'error': 'Choose an MP3, WAV, OGG, M4A, or AAC audio file.'}), 400

    save_name = filename
    base, ext = os.path.splitext(save_name)
    counter = 1
    while os.path.exists(os.path.join(MUSIC_UPLOAD_DIR, save_name)):
        save_name = f'{base}-{counter}{ext}'
        counter += 1

    file.save(os.path.join(MUSIC_UPLOAD_DIR, save_name))
    track = {
        'title': os.path.splitext(save_name)[0].replace('_', ' ')[:120],
        'src': f'/music/uploads/{save_name}',
    }
    STATE.setdefault('musicTracks', []).append(track)
    save_state()

    return jsonify({'ok': True, 'track': track, 'musicTracks': STATE['musicTracks']})


@app.route('/api/notes', methods=['POST'])
def add_note():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Write a note before posting.'}), 400
    text = data.get('text')
    if not isinstance(text, str):
        return jsonify({'error': 'Write a note before posting.'}), 400

    text = text.strip()
    if not text:
        return jsonify({'error': 'Write a note before posting.'}), 400
    if len(text) > 500:
        return jsonify({'error': 'Notes can be up to 500 characters.'}), 400

    note = {
        'id': uuid.uuid4().hex,
        'text': text,
        'createdAt': datetime.now(timezone.utc).isoformat(),
    }
    if not isinstance(STATE.get('notes'), list):
        STATE['notes'] = []
    STATE['notes'].append(note)
    save_state()
    return jsonify({'ok': True, 'note': note, 'notes': STATE['notes']})


@app.route('/api/notes/<note_id>', methods=['DELETE'])
def delete_note(note_id):
    notes = STATE.get('notes', [])
    before_count = len(notes)
    STATE['notes'] = [note for note in notes if note.get('id') != note_id]
    removed = len(STATE['notes']) != before_count
    if removed:
        save_state()
    return jsonify({'ok': True, 'removed': removed, 'notes': STATE['notes']})


@app.route('/api/flower-link', methods=['POST'])
def save_flower_link():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Paste a valid HTTPS Canva share or embed link.'}), 400
    link = data.get('url')
    if not is_allowed_canva_link(link):
        return jsonify({'error': 'Paste a valid HTTPS Canva link or embed link.'}), 400

    STATE['flowerLink'] = link
    save_state()
    return jsonify({'ok': True, 'flowerLink': STATE['flowerLink']})


@app.route('/api/flower-link', methods=['DELETE'])
def remove_flower_link():
    STATE['flowerLink'] = None
    save_state()
    return jsonify({'ok': True, 'flowerLink': None})


@app.route('/api/upload/flower', methods=['POST'])
def upload_flower_image():
    if 'file' not in request.files:
        return jsonify({'error': 'Choose a flower image to upload.'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_FLOWER_IMAGE_EXTENSIONS:
        return jsonify({'error': 'Choose a JPG, PNG, WEBP, or GIF image.'}), 400

    base, ext = os.path.splitext(filename)
    save_name = filename
    counter = 1
    while os.path.exists(os.path.join(FLOWER_UPLOAD_DIR, save_name)):
        save_name = f'{base}-{counter}{ext}'
        counter += 1

    path = os.path.join(FLOWER_UPLOAD_DIR, save_name)
    file.save(path)
    if os.path.getsize(path) > 10 * 1024 * 1024:
        os.remove(path)
        return jsonify({'error': 'Flower images must be 10 MB or smaller.'}), 413

    image_url = f'/uploads/flowers/{save_name}'
    if not isinstance(STATE.get('flowerImages'), list):
        STATE['flowerImages'] = []
    STATE['flowerImages'].append(image_url)
    save_state()
    return jsonify({'ok': True, 'image': image_url, 'flowerImages': STATE['flowerImages']})


@app.route('/api/remove-flower', methods=['POST'])
def remove_flower_image():
    data = request.get_json(silent=True) or {}
    image_url = data.get('image')
    prefix = '/uploads/flowers/'
    if not isinstance(image_url, str) or not image_url.startswith(prefix):
        return jsonify({'error': 'Choose a saved flower photo to delete.'}), 400

    filename = image_url[len(prefix):]
    if not filename or filename != os.path.basename(filename):
        return jsonify({'error': 'Invalid flower photo path.'}), 400

    flower_images = STATE.get('flowerImages', [])
    if image_url in flower_images:
        STATE['flowerImages'] = [image for image in flower_images if image != image_url]
        path = os.path.join(FLOWER_UPLOAD_DIR, filename)
        if os.path.isfile(path):
            try:
                os.remove(path)
            except OSError:
                app.logger.warning('Unable to delete flower photo: %s', path)
        save_state()

    return jsonify({'ok': True, 'flowerImages': STATE.get('flowerImages', [])})


@app.route('/api/remove-image', methods=['POST'])
def remove_image():
    data = request.get_json(silent=True) or {}
    index = data.get('index')
    url = data.get('url')

    if not url:
        return jsonify({'error': 'invalid request'}), 400

    target_index = None
    if index is not None:
        index = str(index)
        if index in STATE['galleryState'] and url in STATE['galleryState'][index]:
            target_index = index

    if target_index is None:
        for idx, images in STATE['galleryState'].items():
            if url in images:
                target_index = idx
                break

    if target_index is None:
        return jsonify({'ok': True, 'removed': False}), 200

    STATE['galleryState'][target_index].remove(url)
    if url.startswith('/uploads/'):
        filename = url[len('/uploads/'):]
        upload_path = os.path.join(UPLOAD_DIR, filename)
        if os.path.exists(upload_path):
            try:
                os.remove(upload_path)
            except OSError:
                app.logger.warning('Unable to delete uploaded file: %s', upload_path)

    save_state()
    return jsonify({'ok': True})


@app.route('/music/<path:filename>')
def music_file(filename):
    mimetype = AUDIO_MIME_TYPES.get(os.path.splitext(filename)[1].lower())
    if filename.startswith('uploads/'):
        uploaded_name = filename[len('uploads/'):]
        return send_from_directory(MUSIC_UPLOAD_DIR, uploaded_name, mimetype=mimetype)
    return send_from_directory(MUSIC_DIR, filename, mimetype=mimetype)


@app.route('/uploads/<path:filename>')
def uploaded_file(filename):
    return send_from_directory(UPLOAD_DIR, filename)


@app.errorhandler(413)
def request_too_large(_error):
    return jsonify({'error': 'Uploads must be 32 MB or smaller.'}), 413


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=False)
