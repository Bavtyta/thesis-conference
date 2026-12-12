from fastapi import FastAPI

from app.routers import auth, sections

app = FastAPI(title="Thesis Conference API", version="0.1.0")

app.include_router(auth.router)
app.include_router(sections.router)


@app.get("/health")
def health():
    return {"status": "ok"}
