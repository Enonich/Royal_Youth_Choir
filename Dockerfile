# ── Build stage ──────────────────────────────────────────────────────────────
FROM python:3.12-slim AS builder

WORKDIR /app

# Install dependencies into a separate prefix so we can copy them cleanly
COPY requirements.txt .
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt


# ── Runtime stage ─────────────────────────────────────────────────────────────
FROM python:3.12-slim

WORKDIR /app

# Copy installed packages from builder
COPY --from=builder /install /usr/local

# Copy application source
COPY backend/ ./backend/
COPY frontend/ ./frontend/

# Ensure the data directory exists (database + profile pics live here)
RUN mkdir -p backend/data/profile_pics

# Expose the application port
EXPOSE 8000

# Security: run as a non-root user
RUN adduser --disabled-password --gecos "" appuser \
 && chown -R appuser:appuser /app
USER appuser

# Set a placeholder secret — override with a real value at runtime via:
#   docker run -e CHOIR_SECRET_KEY="..."
ENV CHOIR_SECRET_KEY="change-this-secret-before-deploying"

# Start with Uvicorn (single worker; add --workers N for multi-core hosts)
CMD ["uvicorn", "backend.main:app", "--host", "0.0.0.0", "--port", "8000"]
