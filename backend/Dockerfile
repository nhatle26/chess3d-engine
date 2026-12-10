FROM python:3.12-slim

WORKDIR /app

# Install curl & tar for downloading pinned Stockfish 17 binary (not via apt install stockfish)
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates tar \
    && rm -rf /var/lib/apt/lists/*

ARG STOCKFISH_VERSION=sf_17
RUN curl -fsSL "https://github.com/official-stockfish/Stockfish/releases/download/${STOCKFISH_VERSION}/stockfish-ubuntu-x86-64-avx2.tar" -o /tmp/stockfish.tar \
    && tar -xf /tmp/stockfish.tar -C /tmp \
    && mv /tmp/stockfish/stockfish-ubuntu-x86-64-avx2 /usr/local/bin/stockfish \
    && chmod +x /usr/local/bin/stockfish \
    && rm -rf /tmp/stockfish.tar /tmp/stockfish

COPY engine/ /app/engine/
COPY backend/ /app/backend/

RUN pip install --no-cache-dir -e /app/engine -e /app/backend

ENV PYTHONPATH=/app
ENV STOCKFISH_PATH=/usr/local/bin/stockfish

WORKDIR /app/backend

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
