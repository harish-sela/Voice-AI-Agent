import importlib.util
import logging
import sys
import types


def _install_missing_dependency_stubs():
    if importlib.util.find_spec("anyio") is None:
        anyio = types.ModuleType("anyio")

        class ToThread:
            @staticmethod
            async def run_sync(func, *args):
                return func(*args)

        anyio.to_thread = ToThread()
        sys.modules["anyio"] = anyio

    if importlib.util.find_spec("pythonjsonlogger") is None:
        pythonjsonlogger = types.ModuleType("pythonjsonlogger")
        jsonlogger = types.ModuleType("pythonjsonlogger.jsonlogger")
        jsonlogger.JsonFormatter = logging.Formatter
        pythonjsonlogger.jsonlogger = jsonlogger
        sys.modules["pythonjsonlogger"] = pythonjsonlogger
        sys.modules["pythonjsonlogger.jsonlogger"] = jsonlogger

    if importlib.util.find_spec("fastapi") is None:
        fastapi = types.ModuleType("fastapi")

        class UploadFile:
            pass

        fastapi.UploadFile = UploadFile
        sys.modules["fastapi"] = fastapi

    if importlib.util.find_spec("whisper") is None:
        whisper = types.ModuleType("whisper")
        whisper.load_model = lambda _name: None
        sys.modules["whisper"] = whisper

    if importlib.util.find_spec("gtts") is None:
        gtts = types.ModuleType("gtts")
        gtts_lang = types.ModuleType("gtts.lang")

        class FakeGTTS:
            def __init__(self, *_args, **_kwargs):
                pass

            def save(self, path):
                with open(path, "wb") as output:
                    output.write(b"mp3")

            def write_to_fp(self, buffer):
                buffer.write(b"mp3")

        gtts.gTTS = FakeGTTS
        gtts_lang.tts_langs = lambda: {"en": "English", "hi": "Hindi", "ta": "Tamil"}
        sys.modules["gtts"] = gtts
        sys.modules["gtts.lang"] = gtts_lang

    if importlib.util.find_spec("langdetect") is None:
        langdetect = types.ModuleType("langdetect")

        class DetectorFactory:
            seed = 0

        class LangDetectException(Exception):
            pass

        langdetect.DetectorFactory = DetectorFactory
        langdetect.LangDetectException = LangDetectException
        langdetect.detect_langs = lambda _text: []
        sys.modules["langdetect"] = langdetect


_install_missing_dependency_stubs()
