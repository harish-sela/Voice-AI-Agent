FROM python:3.11-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    WHISPER_MODEL=base \
    PORT=8000

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg git curl \
    && rm -rf /var/lib/apt/lists/* \
    && addgroup --system aiapp \
    && adduser --system --ingroup aiapp aiapp

COPY ai-services/requirements.txt ./requirements.txt
RUN pip install --upgrade pip \
    && pip install -r requirements.txt

COPY infra/docker/wait-for.py /usr/local/bin/wait-for.py
COPY infra/docker/ai-entrypoint.sh /usr/local/bin/ai-entrypoint.sh
COPY ai-services ./

RUN mkdir -p /app/static/audio \
    && chown -R aiapp:aiapp /app \
    && chmod +x /usr/local/bin/ai-entrypoint.sh

USER aiapp
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -f http://localhost:${PORT}/health || exit 1

ENTRYPOINT ["ai-entrypoint.sh"]
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT} --workers ${UVICORN_WORKERS:-1}"]
