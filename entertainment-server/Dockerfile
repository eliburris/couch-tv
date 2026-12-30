FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && useradd --uid 10001 --create-home --shell /usr/sbin/nologin entertainment \
    && mkdir -p /data && chown 10001:10001 /data
COPY server.py .
USER 10001:10001
EXPOSE 8780
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8780", "--no-access-log"]
