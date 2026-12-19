FROM python:3.12-slim

WORKDIR /app

COPY railway/requirements.txt /app/requirements.txt

RUN apt-get update && apt-get install -y --no-install-recommends libatomic1 \
    && pip install --upgrade pip \
    && pip install -r /app/requirements.txt \
    && python -m playwright install --with-deps chromium

COPY railway/app /app/app

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
