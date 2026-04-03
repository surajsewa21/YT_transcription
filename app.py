"""
YT Transcript — YouTube Transcript Extractor
Flask backend using youtube-transcript-api v1.x.
Works locally and on cloud hosting (Render, Railway, etc.)
"""

import os
import re
import time
from flask import Flask, render_template, request, jsonify
from youtube_transcript_api import YouTubeTranscriptApi
from youtube_transcript_api.formatters import SRTFormatter, TextFormatter

app = Flask(__name__)

# ---------------------------------------------------------------------------
# API client — fresh session per request avoids stale-cookie issues on cloud
# ---------------------------------------------------------------------------

def get_api_client():
    """Return a fresh YouTubeTranscriptApi instance."""
    return YouTubeTranscriptApi()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

MAX_RETRIES = 3
RETRY_DELAY = 1.5  # seconds


def extract_video_id(url_or_id: str) -> str | None:
    """
    Extract a YouTube video ID from various URL formats or a raw 11-char ID.
    """
    url_or_id = url_or_id.strip()

    if re.fullmatch(r'[A-Za-z0-9_-]{11}', url_or_id):
        return url_or_id

    patterns = [
        r'(?:https?://)?(?:www\.|m\.)?youtube\.com/watch\?.*v=([A-Za-z0-9_-]{11})',
        r'(?:https?://)?youtu\.be/([A-Za-z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/embed/([A-Za-z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/shorts/([A-Za-z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/live/([A-Za-z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/v/([A-Za-z0-9_-]{11})',
    ]

    for pattern in patterns:
        match = re.search(pattern, url_or_id)
        if match:
            return match.group(1)

    return None


def classify_error(exc):
    """Map youtube-transcript-api exceptions to user-friendly messages."""
    error_type = type(exc).__name__
    error_map = {
        'TranscriptsDisabled': 'Transcripts are disabled for this video.',
        'NoTranscriptFound': 'No transcript found for the requested language. Try checking available languages.',
        'VideoUnavailable': 'This video is unavailable (private, deleted, or restricted).',
        'NoTranscriptAvailable': 'No transcript is available for this video.',
        'TooManyRequests': 'Too many requests — please wait a moment and try again.',
        'RequestBlocked': 'YouTube blocked this request. The server IP may be restricted. Try again later.',
        'IpBlocked': 'The server IP has been blocked by YouTube. Try again later or run locally.',
    }
    return error_map.get(error_type, f'Could not fetch transcript: {exc}')


def fetch_with_retry(fn, *args, **kwargs):
    """
    Retry a youtube-transcript-api call up to MAX_RETRIES times.
    Helps with transient blocks on cloud hosting.
    """
    last_exc = None
    for attempt in range(MAX_RETRIES):
        try:
            api = get_api_client()
            return fn(api, *args, **kwargs)
        except Exception as exc:
            last_exc = exc
            error_type = type(exc).__name__
            # Don't retry on permanent errors
            if error_type in ('TranscriptsDisabled', 'NoTranscriptFound',
                              'VideoUnavailable', 'NoTranscriptAvailable'):
                raise
            if attempt < MAX_RETRIES - 1:
                time.sleep(RETRY_DELAY * (attempt + 1))
    raise last_exc


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route('/')
def index():
    """Serve the main page."""
    return render_template('index.html')


@app.route('/api/transcript', methods=['POST'])
def get_transcript():
    """
    Fetch transcript for a YouTube video.

    Expects JSON:
      { "url": "...", "lang": "en", "format": "text"|"srt" }
    """
    data = request.get_json(silent=True) or {}
    url = data.get('url', '').strip()
    lang = data.get('lang', 'en').strip() or 'en'
    fmt = data.get('format', 'text').strip().lower()

    if not url:
        return jsonify({'error': 'Please provide a YouTube URL or video ID.'}), 400

    video_id = extract_video_id(url)
    if not video_id:
        return jsonify({'error': 'Invalid YouTube URL or video ID.'}), 400

    try:
        fetched = fetch_with_retry(
            lambda api, vid, langs: api.fetch(vid, languages=langs),
            video_id, [lang]
        )
    except Exception as exc:
        return jsonify({'error': classify_error(exc)}), 422

    # Format output using built-in formatters
    if fmt == 'srt':
        formatted = SRTFormatter().format_transcript(fetched)
    else:
        formatted = TextFormatter().format_transcript(fetched)

    word_count = len(formatted.split())

    return jsonify({
        'video_id': video_id,
        'language': lang,
        'format': fmt,
        'transcript': formatted,
        'word_count': word_count,
    })


@app.route('/api/languages', methods=['POST'])
def get_languages():
    """
    Return available transcript languages for a YouTube video.

    Expects JSON:
      { "url": "..." }
    """
    data = request.get_json(silent=True) or {}
    url = data.get('url', '').strip()

    if not url:
        return jsonify({'error': 'Please provide a YouTube URL or video ID.'}), 400

    video_id = extract_video_id(url)
    if not video_id:
        return jsonify({'error': 'Invalid YouTube URL or video ID.'}), 400

    try:
        transcript_list = fetch_with_retry(
            lambda api, vid: api.list(vid),
            video_id
        )
    except Exception as exc:
        return jsonify({'error': classify_error(exc)}), 422

    languages = []
    for transcript in transcript_list:
        languages.append({
            'code': transcript.language_code,
            'name': transcript.language,
            'is_generated': transcript.is_generated,
        })

    return jsonify({
        'video_id': video_id,
        'languages': languages,
    })


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    debug = os.environ.get('FLASK_DEBUG', 'false').lower() == 'true'
    app.run(debug=debug, host='0.0.0.0', port=port)
