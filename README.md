# ⚖️ FairLens — AI Bias Detection & Auditing Platform

> **Google for Developers Solution Challenge** · UN SDG Goal 10 — Reduced Inequalities

FairLens helps organizations detect, measure, and fix hidden bias in their datasets and AI/ML models. It generates plain-language Fairness Reports powered by Gemini 1.5 Pro, accessible to both technical and non-technical users.

---

## 🏗️ Architecture

```
fairlens/
├── backend/          # Python 3.11 + FastAPI
│   ├── main.py
│   ├── routers/
│   │   ├── audit.py       # Dataset & model audit endpoints
│   │   ├── explain.py     # Gemini AI explanation endpoint
│   │   └── reports.py     # Report storage/retrieval
│   ├── services/
│   │   ├── dataset_auditor.py   # aif360 / pandas metrics
│   │   ├── model_auditor.py     # fairlearn metrics
│   │   ├── gemini_service.py    # Gemini 1.5 Pro API
│   │   └── scorer.py            # Fairness Score formula
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/         # React 18 + Vite + Tailwind CSS
│   └── src/
│       ├── pages/    # Landing, Audit, Results, History
│       └── components/  # FairnessGauge, BiasMetricCard, GeminiExplainer, FileUploader
└── demo/
    ├── hiring_bias_demo.csv   # 500-row biased hiring dataset
    ├── hiring_model.pkl       # Pre-trained biased LogisticRegression
    └── demo.py                # End-to-end demo script
```

---

## 🚀 Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
export GEMINI_API_KEY=your_key_here
uvicorn main:app --reload --port 8080
```

API docs available at: http://localhost:8080/docs

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open: http://localhost:5173

### Run the Demo

```bash
# Start backend first (separate terminal)
cd backend && uvicorn main:app --port 8080

# Run demo
cd demo
python demo.py
```

---

## 🌩️ Deploy to Google Cloud

### Backend → Cloud Run

```bash
cd backend

gcloud run deploy fairlens-api \
  --source . \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=your_key,FIREBASE_PROJECT_ID=your_project
```

### Frontend → Firebase Hosting

```bash
cd frontend
npm run build

firebase init hosting
firebase deploy --only hosting
```

---

## 📡 API Endpoints

### `POST /api/audit/dataset`
Audit a CSV/JSON dataset for bias.

**Form data:**
| Field | Type | Description |
|-------|------|-------------|
| `file` | File | CSV or JSON dataset |
| `sensitive_attributes` | JSON string | e.g. `["gender","race"]` |
| `target_column` | string | e.g. `"hired"` |
| `use_case` | string | e.g. `"employee hiring"` |

**Returns:** Fairness score, per-attribute metrics, bias flags

---

### `POST /api/audit/model`
Audit a .pkl or .onnx model for predictive bias.

**Form data:**
| Field | Type | Description |
|-------|------|-------------|
| `model_file` | File | .pkl or .onnx model |
| `dataset_file` | File | Test dataset CSV |
| `sensitive_attributes` | JSON string | Attributes to check |
| `target_column` | string | Ground truth column |

**Returns:** Equalized odds, FPR/FNR gaps, demographic parity

---

### `POST /api/explain`
Generate plain-language explanation using Gemini 1.5 Pro.

**Body:**
```json
{
  "audit_results": { ... },
  "use_case": "employee hiring decisions",
  "fairness_score": 34.2,
  "audit_type": "dataset"
}
```

**Returns:** Summary, top issues, real-world impact, recommendations, urgency

---

## 📊 Fairness Score Formula

```
score = 100 - weighted_average(violations)

weights:
  disparate_impact   = 0.30
  equalized_odds     = 0.30
  statistical_parity = 0.20
  data_balance       = 0.20

ranges:
  81–100 = Fair      (green)
  61–80  = Moderate  (blue)
  41–60  = Concerning (amber)
   0–40  = Critical  (red)
```

---

## 🎯 Demo Dataset

`hiring_bias_demo.csv` simulates a biased hiring AI:

| Metric | Value |
|--------|-------|
| Total rows | 500 |
| Male hire rate | ~78% |
| Female hire rate | ~46% |
| **Disparate Impact Ratio** | **0.589** |
| Legal threshold | 0.8 |
| **Verdict** | **Critical — EEOC violation** |

The Disparate Impact of 0.589 clearly violates the 4/5ths rule and makes for a dramatic, immediately understandable demo for judges.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + Vite + Tailwind CSS |
| Charts | Recharts |
| File Upload | react-dropzone |
| Backend | Python 3.11 + FastAPI |
| Dataset Fairness | aif360, pandas |
| Model Fairness | fairlearn, SHAP |
| ML Support | scikit-learn, onnxruntime |
| AI Explanations | Gemini 1.5 Pro |
| Auth | Firebase Auth |
| Database | Firebase Firestore |
| Storage | Google Cloud Storage |
| Deployment | Google Cloud Run + Firebase Hosting |

---

## 🌍 UN SDG Alignment

FairLens directly supports **SDG Goal 10 — Reduced Inequalities** by:

- Detecting discriminatory patterns in AI systems used for hiring, lending, healthcare, and education
- Making fairness auditing accessible to NGOs and non-technical organizations
- Providing actionable fix recommendations that measurably reduce harm
- Creating audit trails for accountability and compliance

---

## 📄 License

MIT · Built for the Google for Developers Solution Challenge
