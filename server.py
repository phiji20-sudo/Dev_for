from flask import Flask, request, jsonify, send_from_directory, render_template
from werkzeug.utils import secure_filename
import os
import json
import uuid
import re
from datetime import datetime, timezone
from urllib.parse import quote, urlsplit
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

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
SUPABASE_URL = os.environ.get('SUPABASE_URL', '').strip().rstrip('/')
SUPABASE_SECRET_KEY = (
    os.environ.get('SUPABASE_SECRET_KEY')
    or os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    or ''
).strip()
SUPABASE_BUCKET = 'site-assets'
if not SUPABASE_URL:
    config_path = os.path.join(BASE_DIR, 'config.js')
    try:
        with open(config_path, 'r', encoding='utf-8') as config_file:
            config_text = config_file.read()
        url_match = re.search(r"SUPABASE_URL\s*:\s*['\"]([^'\"]+)['\"]", config_text)
        if url_match and not url_match.group(1).startswith('https://your-project.'):
            SUPABASE_URL = url_match.group(1).rstrip('/')
    except OSError:
        pass
SUPABASE_ENABLED = bool(SUPABASE_URL and SUPABASE_SECRET_KEY)
SUPABASE_STORAGE_PUBLIC_PREFIX = (
    f'{SUPABASE_URL}/storage/v1/object/public/{SUPABASE_BUCKET}/'
    if SUPABASE_URL else ''
)
ALLOWED_MUSIC_EXTENSIONS = {'.mp3', '.wav', '.ogg', '.m4a', '.aac'}
ALLOWED_FLOWER_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
ALLOWED_GALLERY_VIDEO_MIME_TYPES = {
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mov': 'video/quicktime',
    '.m4v': 'video/x-m4v',
}
MAX_GALLERY_VIDEO_SIZE = 32 * 1024 * 1024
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


class SupabaseUnavailable(Exception):
    pass


def supabase_request(path, method='GET', payload=None, content_type='application/json', extra_headers=None):
    if not SUPABASE_ENABLED:
        raise SupabaseUnavailable('Supabase server credentials are not configured.')

    url = f'{SUPABASE_URL}{path}'
    headers = {'apikey': SUPABASE_SECRET_KEY}
    if extra_headers:
        headers.update(extra_headers)
    body = payload
    if isinstance(payload, (dict, list)):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        headers['Content-Type'] = content_type
    elif payload is not None:
        headers['Content-Type'] = content_type

    request_object = Request(url, data=body, headers=headers, method=method)
    try:
        with urlopen(request_object, timeout=20) as response:
            response_body = response.read()
        if not response_body:
            return None
        if content_type == 'application/json':
            return json.loads(response_body.decode('utf-8'))
        return response_body
    except (HTTPError, URLError, TimeoutError, OSError, json.JSONDecodeError) as error:
        app.logger.error('Supabase request failed: %s', error)
        raise SupabaseUnavailable('Supabase storage is temporarily unavailable.') from error


def is_supabase_asset(url, folder=None):
    if not isinstance(url, str) or not SUPABASE_STORAGE_PUBLIC_PREFIX:
        return False
    if not url.startswith(SUPABASE_STORAGE_PUBLIC_PREFIX):
        return False
    object_path = url[len(SUPABASE_STORAGE_PUBLIC_PREFIX):]
    return bool(object_path and (folder is None or object_path.startswith(f'{folder}/')))


def store_uploaded_file(file, category, filename, local_directory, local_url_prefix):
    safe_name = secure_filename(filename or 'upload')
    if not safe_name:
        safe_name = 'upload'

    if SUPABASE_ENABLED:
        object_path = f'{category}/{uuid.uuid4().hex}-{safe_name}'
        encoded_path = quote(object_path, safe='/')
        content_type = file.mimetype or 'application/octet-stream'
        supabase_request(
            f'/storage/v1/object/{SUPABASE_BUCKET}/{encoded_path}',
            method='POST',
            payload=file.read(),
            content_type=content_type,
            extra_headers={'x-upsert': 'false'},
        )
        return f'{SUPABASE_STORAGE_PUBLIC_PREFIX}{encoded_path}'

    save_name = safe_name
    base, extension = os.path.splitext(save_name)
    counter = 1
    while os.path.exists(os.path.join(local_directory, save_name)):
        save_name = f'{base}-{counter}{extension}'
        counter += 1
    file.save(os.path.join(local_directory, save_name))
    return f'{local_url_prefix}{save_name}'


def delete_stored_file(url, local_directory, local_url_prefix):
    if is_supabase_asset(url):
        object_path = url[len(SUPABASE_STORAGE_PUBLIC_PREFIX):]
        supabase_request(
            f'/storage/v1/object/{SUPABASE_BUCKET}',
            method='DELETE',
            payload={'prefixes': [object_path]},
        )
        return

    if isinstance(url, str) and url.startswith(local_url_prefix):
        filename = url[len(local_url_prefix):]
        if filename and filename == os.path.basename(filename):
            path = os.path.join(local_directory, filename)
            if os.path.isfile(path):
                try:
                    os.remove(path)
                except OSError:
                    app.logger.warning('Unable to delete uploaded file: %s', path)

DEFAULT_STATE = {
    'galleryState': {'0': [], '1': [], '2': []},
    'galleryVideos': {'0': [], '1': [], '2': []},
    'heroImage': None,
    'musicTracks': [],
    'notes': [],
    'flowerImages': [],
    'flowerNotes': {},
    'flowerLink': None,
    'flowerLinkNote': '',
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

    video_state = state.get('galleryVideos', {})
    if not isinstance(video_state, dict):
        video_state = {}
    normalized_videos = {}
    for index in ['0', '1', '2']:
        entries = video_state.get(index, video_state.get(int(index), []))
        if not isinstance(entries, list):
            entries = []
        valid_entries = []
        for video_url in entries:
            if not isinstance(video_url, str):
                continue
            extension = os.path.splitext(urlsplit(video_url).path)[1].lower()
            is_remote_video = is_supabase_asset(video_url, f'gallery-videos/{index}')
            local_filename = video_url[len('/uploads/'):] if video_url.startswith('/uploads/') else ''
            is_local_video = (
                bool(local_filename)
                and local_filename == os.path.basename(local_filename)
                and os.path.isfile(os.path.join(UPLOAD_DIR, local_filename))
            )
            if extension in ALLOWED_GALLERY_VIDEO_MIME_TYPES and (is_remote_video or is_local_video):
                valid_entries.append(video_url)
        normalized_videos[index] = list(dict.fromkeys(valid_entries))
    state['galleryVideos'] = normalized_videos
    hero_image = state.get('heroImage')
    if is_supabase_asset(hero_image, 'hero'):
        state['heroImage'] = hero_image
    elif isinstance(hero_image, str) and hero_image.startswith('/uploads/'):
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
        valid_local_track = src.startswith('/music/uploads/')
        valid_remote_track = is_supabase_asset(src, 'music')
        if not (valid_local_track or valid_remote_track):
            continue
        if os.path.splitext(urlsplit(src).path)[1].lower() not in ALLOWED_MUSIC_EXTENSIONS:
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
        and (
            (image.startswith('/uploads/flowers/')
             and image[len('/uploads/flowers/'):] == os.path.basename(image))
            or is_supabase_asset(image, 'flowers')
        )
        and os.path.splitext(urlsplit(image).path)[1].lower() in ALLOWED_FLOWER_IMAGE_EXTENSIONS
    ]

    flower_notes = state.get('flowerNotes', {})
    if not isinstance(flower_notes, dict):
        flower_notes = {}
    state['flowerNotes'] = {
        image: flower_notes[image].strip()[:500]
        for image in state['flowerImages']
        if isinstance(flower_notes.get(image), str) and flower_notes[image].strip()
    }

    flower_link = state.get('flowerLink')
    state['flowerLink'] = flower_link if is_allowed_canva_link(flower_link) else None
    flower_link_note = state.get('flowerLinkNote', '')
    state['flowerLinkNote'] = (
        flower_link_note.strip()[:500]
        if state['flowerLink'] and isinstance(flower_link_note, str)
        else ''
    )
    return state


def load_local_state():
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


def load_supabase_state():
    rows = supabase_request('/rest/v1/site_state?id=eq.main&select=state')
    if not isinstance(rows, list) or not rows or not isinstance(rows[0].get('state'), dict):
        raise SupabaseUnavailable('The site_state row is missing in Supabase.')
    return normalize_state(rows[0]['state'])


STATE = load_local_state()


@app.before_request
def refresh_shared_state():
    if not SUPABASE_ENABLED:
        return None
    if not (request.path in ('/', '/index.html') or request.path.startswith('/api/')):
        return None

    try:
        latest_state = load_supabase_state()
    except SupabaseUnavailable:
        app.logger.exception('Could not load persistent site state from Supabase.')
        if request.path.startswith('/api/'):
            return jsonify({'error': 'Shared storage is unavailable. Check the Supabase setup.'}), 503
        return None

    STATE.clear()
    STATE.update(latest_state)
    return None


def save_state():
    normalize_state(STATE)
    if SUPABASE_ENABLED:
        supabase_request(
            '/rest/v1/site_state?on_conflict=id',
            method='POST',
            payload={
                'id': 'main',
                'state': STATE,
                'updated_at': datetime.now(timezone.utc).isoformat(),
            },
            extra_headers={'Prefer': 'resolution=merge-duplicates,return=minimal'},
        )
        return

    try:
        with open(STATE_FILE, 'w', encoding='utf-8') as f:
            json.dump(STATE, f, ensure_ascii=False, indent=2)
    except Exception as e:
        app.logger.error('Failed to save state: %s', e)


@app.route('/')
@app.route('/index.html')
def index():
    hero_image = None
    saved_hero = STATE.get('heroImage')
    if is_supabase_asset(saved_hero, 'hero'):
        hero_image = saved_hero
    elif isinstance(saved_hero, str) and saved_hero.startswith('/uploads/'):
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
    try:
        index = int(request.form.get('index', ''))
    except (TypeError, ValueError):
        return jsonify({'error': 'Choose a valid gallery.'}), 400
    if index not in (0, 1, 2):
        return jsonify({'error': 'Choose a valid gallery.'}), 400

    filename = secure_filename(file.filename or 'upload')
    url = store_uploaded_file(
        file, f'gallery/{index}', filename, UPLOAD_DIR, '/uploads/'
    )

    STATE['galleryState'].setdefault(str(index), [])
    STATE['galleryState'][str(index)].append(url)
    save_state()

    return jsonify({'ok': True, 'url': url, 'index': index})


@app.route('/api/gallery-video-upload-url', methods=['POST'])
def create_gallery_video_upload_url():
    if not SUPABASE_ENABLED:
        return jsonify({
            'error': 'Direct video uploads require Supabase.',
            'localFallback': True,
        }), 501

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Choose a video to upload.'}), 400

    try:
        index = int(data.get('index'))
    except (TypeError, ValueError):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400
    if isinstance(data.get('index'), bool) or index not in (0, 1, 2):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400

    filename = secure_filename(data.get('filename') or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_GALLERY_VIDEO_MIME_TYPES:
        return jsonify({'error': 'Choose an MP4, WEBM, MOV, or M4V video.'}), 400

    file_size = data.get('size')
    if isinstance(file_size, bool) or not isinstance(file_size, int) or not 0 < file_size <= MAX_GALLERY_VIDEO_SIZE:
        return jsonify({'error': 'Videos must be between 1 byte and 32 MB.'}), 413

    object_path = f'gallery-videos/{index}/{uuid.uuid4().hex}-{filename}'
    encoded_path = quote(object_path, safe='/')
    signed = supabase_request(
        f'/storage/v1/object/upload/sign/{SUPABASE_BUCKET}/{encoded_path}',
        method='POST',
        payload={},
    )
    signed_path = signed.get('url') if isinstance(signed, dict) else None
    if not isinstance(signed_path, str) or not signed_path:
        raise SupabaseUnavailable('Supabase did not return a signed video upload URL.')

    signed_path = signed_path.lstrip('/')
    if not signed_path.startswith('object/upload/sign/'):
        raise SupabaseUnavailable('Supabase returned an invalid video upload URL.')

    return jsonify({
        'signedUrl': f'{SUPABASE_URL}/storage/v1/{signed_path}',
        'path': object_path,
        'contentType': ALLOWED_GALLERY_VIDEO_MIME_TYPES[extension],
    })


@app.route('/api/gallery-video-upload-complete', methods=['POST'])
def complete_gallery_video_upload():
    if not SUPABASE_ENABLED:
        return jsonify({'error': 'Shared video storage is unavailable.'}), 503

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'The uploaded video details are missing.'}), 400

    try:
        index = int(data.get('index'))
    except (TypeError, ValueError):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400
    if isinstance(data.get('index'), bool) or index not in (0, 1, 2):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400

    object_path = data.get('path')
    path_prefix = f'gallery-videos/{index}/'
    if not isinstance(object_path, str) or not object_path.startswith(path_prefix):
        return jsonify({'error': 'The uploaded video does not match the selected album.'}), 400

    filename = object_path[len(path_prefix):]
    if (
        not filename
        or filename != os.path.basename(filename)
        or not re.fullmatch(r'[0-9a-f]{32}-[A-Za-z0-9_.-]+', filename)
        or os.path.splitext(filename)[1].lower() not in ALLOWED_GALLERY_VIDEO_MIME_TYPES
    ):
        return jsonify({'error': 'The uploaded video path is invalid.'}), 400

    video_url = f'{SUPABASE_STORAGE_PUBLIC_PREFIX}{quote(object_path, safe="/")}'
    videos = STATE.setdefault('galleryVideos', {'0': [], '1': [], '2': []})
    if not isinstance(videos, dict):
        videos = {'0': [], '1': [], '2': []}
        STATE['galleryVideos'] = videos
    album_videos = videos.setdefault(str(index), [])
    if video_url not in album_videos:
        album_videos.append(video_url)
    save_state()

    return jsonify({'ok': True, 'video': video_url, 'galleryVideos': STATE['galleryVideos']})


@app.route('/api/upload/video', methods=['POST'])
def upload_gallery_video():
    if 'file' not in request.files:
        return jsonify({'error': 'Choose a video to upload.'}), 400
    try:
        index = int(request.form.get('index', ''))
    except (TypeError, ValueError):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400
    if index not in (0, 1, 2):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_GALLERY_VIDEO_MIME_TYPES:
        return jsonify({'error': 'Choose an MP4, WEBM, MOV, or M4V video.'}), 400

    file.stream.seek(0, os.SEEK_END)
    file_size = file.stream.tell()
    file.stream.seek(0)
    if file_size == 0 or file_size > MAX_GALLERY_VIDEO_SIZE:
        return jsonify({'error': 'Videos must be between 1 byte and 32 MB.'}), 413

    safe_name = f'gallery-{index}-{filename}'
    video_url = store_uploaded_file(
        file, f'gallery-videos/{index}', safe_name, UPLOAD_DIR, '/uploads/'
    )
    videos = STATE.setdefault('galleryVideos', {'0': [], '1': [], '2': []})
    if not isinstance(videos, dict):
        videos = {'0': [], '1': [], '2': []}
        STATE['galleryVideos'] = videos
    album_videos = videos.setdefault(str(index), [])
    if video_url not in album_videos:
        album_videos.append(video_url)
    save_state()
    return jsonify({'ok': True, 'video': video_url, 'galleryVideos': STATE['galleryVideos']})


@app.route('/api/upload/hero', methods=['POST'])
def upload_hero():
    if 'file' not in request.files:
        return jsonify({'error': 'no file'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename or 'hero-image')
    url = store_uploaded_file(file, 'hero', filename, UPLOAD_DIR, '/uploads/')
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

    track_url = store_uploaded_file(
        file, 'music', filename, MUSIC_UPLOAD_DIR, '/music/uploads/'
    )
    track = {
        'title': os.path.splitext(filename)[0].replace('_', ' ')[:120],
        'src': track_url,
    }
    STATE.setdefault('musicTracks', []).append(track)
    save_state()

    return jsonify({'ok': True, 'track': track, 'musicTracks': STATE['musicTracks']})


@app.route('/api/music-upload-url', methods=['POST'])
def create_music_upload_url():
    if not SUPABASE_ENABLED:
        return jsonify({
            'error': 'Direct music uploads require Supabase.',
            'localFallback': True,
        }), 501

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Choose an audio file to upload.'}), 400

    filename = secure_filename(data.get('filename') or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_MUSIC_EXTENSIONS:
        return jsonify({'error': 'Choose an MP3, WAV, OGG, M4A, or AAC audio file.'}), 400

    file_size = data.get('size')
    if isinstance(file_size, bool) or not isinstance(file_size, int) or not 0 < file_size <= 32 * 1024 * 1024:
        return jsonify({'error': 'Music files must be between 1 byte and 32 MB.'}), 413

    object_path = f'music/{uuid.uuid4().hex}-{filename}'
    encoded_path = quote(object_path, safe='/')
    signed = supabase_request(
        f'/storage/v1/object/upload/sign/{SUPABASE_BUCKET}/{encoded_path}',
        method='POST',
        payload={},
    )
    signed_path = signed.get('url') if isinstance(signed, dict) else None
    if not isinstance(signed_path, str) or not signed_path:
        raise SupabaseUnavailable('Supabase did not return a signed upload URL.')

    signed_path = signed_path.lstrip('/')
    if not signed_path.startswith('object/upload/sign/'):
        raise SupabaseUnavailable('Supabase returned an invalid signed upload URL.')

    return jsonify({
        'signedUrl': f'{SUPABASE_URL}/storage/v1/{signed_path}',
        'path': object_path,
        'title': os.path.splitext(filename)[0].replace('_', ' ')[:120],
    })


@app.route('/api/music-upload-complete', methods=['POST'])
def complete_music_upload():
    if not SUPABASE_ENABLED:
        return jsonify({'error': 'Shared music storage is unavailable.'}), 503

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'The uploaded music details are missing.'}), 400

    object_path = data.get('path')
    if not isinstance(object_path, str) or not object_path.startswith('music/'):
        return jsonify({'error': 'The uploaded music path is invalid.'}), 400

    filename = object_path[len('music/'):]
    if (
        not filename
        or filename != os.path.basename(filename)
        or not re.fullmatch(r'[0-9a-f]{32}-[A-Za-z0-9_.-]+', filename)
    ):
        return jsonify({'error': 'The uploaded music path is invalid.'}), 400

    extension = os.path.splitext(filename)[1].lower()
    if extension not in ALLOWED_MUSIC_EXTENSIONS:
        return jsonify({'error': 'Choose an MP3, WAV, OGG, M4A, or AAC audio file.'}), 400

    title = data.get('title')
    if not isinstance(title, str) or not title.strip():
        title = os.path.splitext(filename[33:])[0].replace('_', ' ')
    track = {
        'title': ' '.join(title.split())[:120],
        'src': f'{SUPABASE_STORAGE_PUBLIC_PREFIX}{quote(object_path, safe="/")}',
    }
    music_tracks = STATE.setdefault('musicTracks', [])
    if not any(saved.get('src') == track['src'] for saved in music_tracks if isinstance(saved, dict)):
        music_tracks.append(track)
        save_state()

    return jsonify({'ok': True, 'track': track, 'musicTracks': music_tracks})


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
    note = data.get('note', '')
    if not isinstance(note, str) or not note.strip() or len(note) > 500:
        return jsonify({'error': 'Write a flower note (up to 500 characters) before posting.'}), 400

    STATE['flowerLink'] = link
    STATE['flowerLinkNote'] = note.strip()
    save_state()
    return jsonify({
        'ok': True,
        'flowerLink': STATE['flowerLink'],
        'flowerLinkNote': STATE['flowerLinkNote'],
    })


@app.route('/api/flower-link', methods=['DELETE'])
def remove_flower_link():
    STATE['flowerLink'] = None
    STATE['flowerLinkNote'] = ''
    save_state()
    return jsonify({'ok': True, 'flowerLink': None, 'flowerLinkNote': ''})


@app.route('/api/flower-upload-url', methods=['POST'])
def create_flower_upload_url():
    if not SUPABASE_ENABLED:
        return jsonify({
            'error': 'Direct flower uploads require Supabase.',
            'localFallback': True,
        }), 501

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'Choose a flower image to upload.'}), 400

    filename = secure_filename(data.get('filename') or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_FLOWER_IMAGE_EXTENSIONS:
        return jsonify({'error': 'Choose a JPG, PNG, WEBP, or GIF image.'}), 400

    file_size = data.get('size')
    if isinstance(file_size, bool) or not isinstance(file_size, int) or not 0 < file_size <= 10 * 1024 * 1024:
        return jsonify({'error': 'Flower images must be between 1 byte and 10 MB.'}), 413
    note = data.get('note', '')
    if not isinstance(note, str) or not note.strip() or len(note) > 500:
        return jsonify({'error': 'Write a flower note (up to 500 characters) before posting.'}), 400

    object_path = f'flowers/{uuid.uuid4().hex}-{filename}'
    encoded_path = quote(object_path, safe='/')
    signed = supabase_request(
        f'/storage/v1/object/upload/sign/{SUPABASE_BUCKET}/{encoded_path}',
        method='POST',
        payload={},
    )
    signed_path = signed.get('url') if isinstance(signed, dict) else None
    if not isinstance(signed_path, str) or not signed_path:
        raise SupabaseUnavailable('Supabase did not return a signed flower upload URL.')

    signed_path = signed_path.lstrip('/')
    if not signed_path.startswith('object/upload/sign/'):
        raise SupabaseUnavailable('Supabase returned an invalid flower upload URL.')

    return jsonify({
        'signedUrl': f'{SUPABASE_URL}/storage/v1/{signed_path}',
        'path': object_path,
    })


@app.route('/api/flower-upload-complete', methods=['POST'])
def complete_flower_upload():
    if not SUPABASE_ENABLED:
        return jsonify({'error': 'Shared flower storage is unavailable.'}), 503

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({'error': 'The uploaded flower details are missing.'}), 400

    object_path = data.get('path')
    if not isinstance(object_path, str) or not object_path.startswith('flowers/'):
        return jsonify({'error': 'The uploaded flower path is invalid.'}), 400

    filename = object_path[len('flowers/'):]
    if (
        not filename
        or filename != os.path.basename(filename)
        or not re.fullmatch(r'[0-9a-f]{32}-[A-Za-z0-9_.-]+', filename)
    ):
        return jsonify({'error': 'The uploaded flower path is invalid.'}), 400

    extension = os.path.splitext(filename)[1].lower()
    if extension not in ALLOWED_FLOWER_IMAGE_EXTENSIONS:
        return jsonify({'error': 'Choose a JPG, PNG, WEBP, or GIF image.'}), 400

    note = data.get('note', '')
    if not isinstance(note, str) or not note.strip() or len(note) > 500:
        return jsonify({'error': 'Write a flower note (up to 500 characters) before posting.'}), 400

    image_url = f'{SUPABASE_STORAGE_PUBLIC_PREFIX}{quote(object_path, safe="/")}'
    flower_images = STATE.setdefault('flowerImages', [])
    if image_url not in flower_images:
        flower_images.append(image_url)
    flower_notes = STATE.setdefault('flowerNotes', {})
    if not isinstance(flower_notes, dict):
        flower_notes = {}
        STATE['flowerNotes'] = flower_notes
    if note.strip():
        flower_notes[image_url] = note.strip()
    save_state()

    return jsonify({
        'ok': True,
        'image': image_url,
        'flowerImages': flower_images,
        'flowerNotes': flower_notes,
    })


@app.route('/api/upload/flower', methods=['POST'])
def upload_flower_image():
    if 'file' not in request.files:
        return jsonify({'error': 'Choose a flower image to upload.'}), 400

    file = request.files['file']
    filename = secure_filename(file.filename or '')
    extension = os.path.splitext(filename)[1].lower()
    if not filename or extension not in ALLOWED_FLOWER_IMAGE_EXTENSIONS:
        return jsonify({'error': 'Choose a JPG, PNG, WEBP, or GIF image.'}), 400

    file.stream.seek(0, os.SEEK_END)
    file_size = file.stream.tell()
    file.stream.seek(0)
    if file_size > 10 * 1024 * 1024:
        return jsonify({'error': 'Flower images must be 10 MB or smaller.'}), 413

    note = request.form.get('note', '')
    if not note.strip() or len(note) > 500:
        return jsonify({'error': 'Write a flower note (up to 500 characters) before posting.'}), 400

    image_url = store_uploaded_file(
        file, 'flowers', filename, FLOWER_UPLOAD_DIR, '/uploads/flowers/'
    )
    if not isinstance(STATE.get('flowerImages'), list):
        STATE['flowerImages'] = []
    STATE['flowerImages'].append(image_url)
    flower_notes = STATE.setdefault('flowerNotes', {})
    if not isinstance(flower_notes, dict):
        flower_notes = {}
        STATE['flowerNotes'] = flower_notes
    if note.strip():
        flower_notes[image_url] = note.strip()
    save_state()
    return jsonify({
        'ok': True,
        'image': image_url,
        'flowerImages': STATE['flowerImages'],
        'flowerNotes': flower_notes,
    })


@app.route('/api/remove-flower', methods=['POST'])
def remove_flower_image():
    data = request.get_json(silent=True) or {}
    image_url = data.get('image')
    prefix = '/uploads/flowers/'
    is_local_image = isinstance(image_url, str) and image_url.startswith(prefix)
    is_remote_image = is_supabase_asset(image_url, 'flowers')
    if not (is_local_image or is_remote_image):
        return jsonify({'error': 'Choose a saved flower photo to delete.'}), 400

    filename = image_url[len(prefix):] if is_local_image else ''
    if is_local_image and (not filename or filename != os.path.basename(filename)):
        return jsonify({'error': 'Invalid flower photo path.'}), 400

    flower_images = STATE.get('flowerImages', [])
    if image_url in flower_images:
        STATE['flowerImages'] = [image for image in flower_images if image != image_url]
        flower_notes = STATE.setdefault('flowerNotes', {})
        if isinstance(flower_notes, dict):
            flower_notes.pop(image_url, None)
        delete_stored_file(image_url, FLOWER_UPLOAD_DIR, prefix)
        save_state()

    return jsonify({
        'ok': True,
        'flowerImages': STATE.get('flowerImages', []),
        'flowerNotes': STATE.get('flowerNotes', {}),
    })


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
    delete_stored_file(url, UPLOAD_DIR, '/uploads/')

    save_state()
    return jsonify({'ok': True})


@app.route('/api/remove-gallery-video', methods=['POST'])
def remove_gallery_video():
    data = request.get_json(silent=True) or {}
    index = data.get('index')
    video_url = data.get('url')
    if isinstance(index, bool) or not isinstance(index, int) or index not in (0, 1, 2):
        return jsonify({'error': 'Choose a valid gallery album.'}), 400
    if not isinstance(video_url, str):
        return jsonify({'error': 'Choose a saved video to delete.'}), 400

    album_key = str(index)
    videos = STATE.get('galleryVideos', {})
    album_videos = videos.get(album_key, []) if isinstance(videos, dict) else []
    is_remote_video = is_supabase_asset(video_url, f'gallery-videos/{index}')
    local_filename = video_url[len('/uploads/'):] if video_url.startswith('/uploads/') else ''
    is_local_video = (
        bool(local_filename)
        and local_filename == os.path.basename(local_filename)
        and os.path.isfile(os.path.join(UPLOAD_DIR, local_filename))
    )
    extension = os.path.splitext(urlsplit(video_url).path)[1].lower()
    if (
        video_url not in album_videos
        or extension not in ALLOWED_GALLERY_VIDEO_MIME_TYPES
        or not (is_remote_video or is_local_video)
    ):
        return jsonify({'error': 'That video is not saved in the selected album.'}), 404

    videos[album_key] = [saved for saved in album_videos if saved != video_url]
    delete_stored_file(video_url, UPLOAD_DIR, '/uploads/')
    save_state()
    return jsonify({'ok': True, 'galleryVideos': STATE.get('galleryVideos', {})})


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


@app.errorhandler(SupabaseUnavailable)
def supabase_unavailable(_error):
    return jsonify({'error': 'Shared storage is unavailable. Check the Supabase setup.'}), 503


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=False)
