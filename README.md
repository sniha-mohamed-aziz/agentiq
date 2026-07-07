# AgentIQ v2 — AI Back Office Platform

> AI-powered internal tool for call centers and BPO companies — Tunisia & France 🇹🇳🇫🇷

---

## Workflow

```
Client email → File Email → IA Intake Engine → Admin Approval
→ Agent Accept → Agent Works (AI assist) → Submit to Admin
→ Admin Final Review → Send to Client → Resolved
```

## Statuts du pipeline

| Statut | Description |
|--------|-------------|
| `new_email` | Email reçu, non traité |
| `ai_processing` | IA en cours d'analyse |
| `pending_admin_approval` | En attente d'approbation admin |
| `assigned` | Assigné à un agent |
| `accepted` | Agent a accepté le ticket |
| `in_progress` | Agent travaille dessus |
| `pending_admin_review` | Réponse agent soumise, admin doit valider |
| `waiting_for_info` | En attente d'informations client |
| `escalated` | Escaladé |
| `resolved` | Résolu, réponse envoyée au client |
| `closed` | Fermé |

## Rôles

| Rôle | Accès |
|------|-------|
| **Admin** | Tout : dashboard, file email, revue, agents, KB, ROI |
| **Agent** | Ses tickets uniquement : accepter, travailler, soumettre |

## Démarrage rapide

```bash
# Terminal 1 — Backend
cd backend
cp .env.example .env
# (optionnel) ajoutez GROQ_API_KEY dans .env
npm install && node src/index.js

# Terminal 2 — Frontend
cd frontend
npm install && npm run dev
```

Ouvrir **http://localhost:5173**

## Comptes démo

| Rôle | Email | Mot de passe |
|------|-------|-------------|
| Admin | admin@demo.com | password |
| Agent | agent@demo.com | password |
| Agent 2 | agent2@demo.com | password |

## Stack technique

- **Backend**: Node.js + Express, JWT, bcrypt
- **IA**: Groq Llama 3.3 70B (mock si pas de clé)
- **Frontend**: React + Vite + Tailwind CSS
- **DB (dev)**: In-memory (aucune installation)
- **DB (prod)**: PostgreSQL + pgvector (schéma fourni)

## IA réelle (Groq gratuit)

1. Clé gratuite : https://console.groq.com
2. `backend/.env` → `GROQ_API_KEY=gsk_...`
3. Redémarrer le backend

## Production (Railway.app)

```bash
# Backend
railway variables set JWT_SECRET=<secret-fort>
railway variables set GROQ_API_KEY=<votre-clé>
railway variables set DATABASE_URL=<postgresql-url>
railway up

# Frontend → Vercel
cd frontend && npm run build
vercel --prod
```

## Architecture email (production)

Le fichier `backend/src/services/emailPoller.js` (à créer) doit :
1. Se connecter via IMAP à Gmail/Outlook toutes les 2 min
2. Ajouter les emails dans `email_queue`
3. L'admin les traite via la page "File Email"

## Tarification SaaS

| Plan | Prix | Agents | Suggestions IA/mois |
|------|------|--------|---------------------|
| Starter | €149/mois | 5 | 2 000 |
| Growth | €399/mois | 20 | 10 000 |
| Scale | €999/mois | Illimité | Illimité |
