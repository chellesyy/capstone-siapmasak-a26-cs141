FROM python:3.11-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8000
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY ml/ml-api/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
RUN useradd --create-home app
COPY --chown=app:app ml/ml-api/ ./ml/ml-api/
COPY --chown=app:app ml/data/seed/ ./ml/data/seed/
COPY --chown=app:app ml-api/intent/sop/ ./ml-api/intent/sop/
WORKDIR /app/ml/ml-api
USER app
EXPOSE 8000
CMD ["sh", "-c", "exec python -m uvicorn main:app --host :: --port \"$PORT\""]
