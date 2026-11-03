FROM python:3.12-slim

# libgomp1 is required for XGBoost C-extensions
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*

WORKDIR /srv

COPY requirements.txt .

# Enforce massive timeout, 10 retries, and verbose logging to prevent silent hangs
RUN pip install --no-cache-dir --default-timeout=2000 --retries=10 -v -r requirements.txt

EXPOSE 8081

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8081"]