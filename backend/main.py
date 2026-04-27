from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import audit, explain, reports, pdf

app = FastAPI(
    title="FairLens API",
    description="AI Bias Detection & Auditing Platform",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(audit.router,   prefix="/api/audit",  tags=["Audit"])
app.include_router(explain.router, prefix="/api",         tags=["Explain"])
app.include_router(reports.router, prefix="/api/report",  tags=["Reports"])
app.include_router(pdf.router,     prefix="/api",         tags=["PDF"])


@app.get("/")
def root():
    return {"status": "FairLens API running", "version": "1.0.0"}


@app.get("/health")
def health():
    return {"status": "healthy"}
