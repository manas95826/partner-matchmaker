# Graftcode Gateway hosting the Python TalentMatching module.
# There is no official Gateway image, so we install gg into a Python base image
# (pattern from docs.graftcode.com/quick-start/expose-mcp/python).
FROM python:3.12-bookworm

WORKDIR /usr/app
RUN pip install --no-cache-dir "qdrant-client[fastembed]>=1.20.0"
# Bake the embedding model into the image so the first query is fast.
RUN python -c "from fastembed import TextEmbedding; TextEmbedding('BAAI/bge-small-en-v1.5')"

RUN curl -fsSL grft.dev/get/gg | sh && dpkg -i gg.deb && rm gg.deb

COPY talent_service/ /usr/app/talent_service/
COPY scripts/seed.py /usr/app/scripts/seed.py

ENV HYPERTUBE_PYTHON_RUNTIME_PATH=/usr/local/lib/libpython3.12.so.1.0 \
    PYTHONPATH=/usr/app/talent_service \
    QDRANT_URL=http://qdrant:6333

EXPOSE 80 81
CMD ["gg", "--runtime", "python", "--modules", "./talent_service/", \
     "--types", "talent_matching.TalentMatching", \
     "--initMethod", "talent_matching.TalentMatching.warmup", \
     "--corsAllowedOrigins", "*"]
