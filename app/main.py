from fastapi import FastAPI

from app.routers import abstracts, assignments, auth, decisions, mailings, registry, reviews, sections

app = FastAPI(title="Thesis Conference API", version="0.1.0")

app.include_router(auth.router)
app.include_router(sections.router)
app.include_router(abstracts.router)
app.include_router(assignments.router)
app.include_router(reviews.router)
app.include_router(decisions.router)
app.include_router(mailings.router)
app.include_router(registry.router)


@app.get("/health")
def health():
    return {"status": "ok"}
