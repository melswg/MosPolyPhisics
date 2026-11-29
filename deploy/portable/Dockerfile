FROM mosphysics:social-icons-12108d1
COPY snapshot /portable-snapshot
COPY start.py /portable/start.py
ENV MOSPHYSICS_DATABASE=/data/mosphysics.sqlite \
    MOSPHYSICS_SEED_DEMO=false \
    MOSPHYSICS_NEWS_MEDIA=/data/news-media \
    MOSPHYSICS_NEWS_SHEET_ID="" \
    MOSPHYSICS_QUOTES_SHEET_ID="" \
    GOOGLE_DRIVE_API_KEY="" \
    SMTP_HOST="" \
    PUBLIC_BASE_URL=http://localhost:8000 \
    SESSION_COOKIE_SECURE=false
ENTRYPOINT ["python", "/portable/start.py"]
