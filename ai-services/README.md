# AI Services

FastAPI microservice for speech-to-text, language detection, text-to-speech, and multilingual processing.

## Tech

- FastAPI
- Python
- Whisper
- langdetect
- gTTS
- pytest

## Structure

```text
ai-services/
  routers/      REST API routers
  schemas/      Pydantic request and response models
  services/     Speech, language, TTS, and multilingual logic
  tests/        Pytest coverage
  main.py       FastAPI application entry point
```

## Scripts

```bash
python -m uvicorn main:app --app-dir ai-services --reload --host 127.0.0.1 --port 8088
python -m pytest ai-services
```

Environment variables live in `.env.example`.

## Optional Whisper Runtime

The FastAPI app can start without Whisper installed. Speech-to-text requires the optional Whisper dependency:

```bash
python -m pip install -r ai-services/requirements-whisper.txt
```

Use Python 3.11 or 3.12 for Whisper locally. If you are on Python 3.13, prefer the Docker AI service until the Whisper/PyTorch dependency chain supports your interpreter.
