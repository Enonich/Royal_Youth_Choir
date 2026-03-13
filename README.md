title: Royal Youth Choir
emoji: 🎶
colorFrom: blue
colorTo: indigo
sdk: docker
pinned: false
short_description: Choir management app for the Ahenema Kokoben Royal Youth Choir

# Ahenema Kokoben Royal Youth Choir

A full-stack choir management web application for the **Ahenema Kokoben Royal Youth Choir (RYC)**. Built with FastAPI (backend) and vanilla HTML/CSS/JS (frontend), it provides member management, song library, rehearsal scheduling, quarterly planning, attendance tracking, and member self-service profiles — all in a single deployable unit.

---

## Features

### For All Members
- Sign up with name auto-complete against the existing roster
- View member profiles, profile pictures (with lightbox), and voice part distribution
- See upcoming rehearsal schedule and song plans
- Manage your own profile: name, voice part, phone, age, date joined
- Upload your own profile picture
- Control which personal details are visible to other members (privacy settings)
- View the song library, quarterly repertoire, and rehearsal history

### For Admins
- Approve or reject pending member sign-up requests
- Add, edit, and delete members (including all personal details)
- Bulk-import members from CSV
- Manage the song library (add/edit/delete songs with audio, video, and sheet links)
- Schedule rehearsals and assign planned songs
- Mark rehearsal attendance
- Manage quarterly song repertoire
- Access the SQLAdmin panel at `/db-admin` for direct database management

### System
- JWT-based authentication (HS256, 8-hour tokens)
- Passwords hashed with bcrypt
- Auto-assigned choir IDs in `ryc{n}` format
- SQLite database with automatic migrations on startup
- Profile pictures stored on disk and served as static files

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.12+, FastAPI, SQLAlchemy, SQLite |
| Auth | python-jose (JWT), bcrypt |
| Admin UI | SQLAdmin |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Server | Uvicorn (ASGI) |

---

## Project Structure

```
.
├── backend/
│   ├── main.py          # FastAPI app, lifespan, static mounts, SQLAdmin
│   ├── database.py      # SQLAlchemy engine & session
│   ├── models.py        # ORM models (User, Member, Song, Rehearsal, ...)
│   ├── schemas.py       # Pydantic schemas
│   ├── security.py      # JWT + bcrypt utilities, auth dependencies
│   ├── routers/
│   │   ├── auth.py      # /auth/signup, /auth/login
│   │   ├── members.py   # /members/ CRUD + photo upload + self-update
│   │   ├── songs.py     # /songs/ CRUD
│   │   ├── rehearsals.py# /rehearsals/ CRUD + attendance
│   │   ├── quarterly.py # /quarterly/ repertoire
│   │   └── uploads.py   # /uploads/ file handling
│   └── data/
│       ├── Royal_YC.db  # SQLite database (auto-created)
│       ├── profile_pics/# Uploaded profile pictures
│       └── user.json    # Optional: seed users on first start
├── frontend/
│   ├── index.html       # Main app shell
│   ├── auth.html        # Login / sign-up page
│   ├── app.js           # Core: data loading, routing, dashboard
│   ├── members.js       # Members page & profile management
│   ├── songs.js         # Song library
│   ├── rehearsals.js    # Rehearsal scheduling & attendance
│   ├── quarterly.js     # Quarterly repertoire
│   ├── admin.js         # Admin approval panel
│   └── styles.css       # All styles
├── requirements.txt
├── Dockerfile
└── README.md
```

---

## Local Development

### Prerequisites
- Python 3.12 or newer

### Setup

```bash
# Clone the repository
git clone https://github.com/your-username/Youth-Choir.git
cd "Youth Choir"

# Create and activate a virtual environment
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### Run the Development Server

```bash
uvicorn backend.main:app --reload
```

The app will be available at **http://127.0.0.1:8000**.

- Main app: http://127.0.0.1:8000
- API docs: http://127.0.0.1:8000/docs
- DB admin: http://127.0.0.1:8000/db-admin

### Seed an Admin User

Create `backend/data/user.json` before first startup:

```json
{
  "users": [
    {
      "name": "Admin",
      "email": "admin@ryc.org",
      "password": "changeme",
      "role": "admin"
    }
  ]
}
```

The file is read once on startup and will not create duplicate users on subsequent restarts.

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `CHOIR_SECRET_KEY` | `Royal-YC-dev-secret-change-in-production` | JWT signing secret — **must be changed in production** |

Set it before running:

```bash
# Linux / macOS
export CHOIR_SECRET_KEY="your-very-long-random-secret"

# Windows PowerShell
$env:CHOIR_SECRET_KEY = "your-very-long-random-secret"
```

---

## Docker

### Build & Run

```bash
docker build -t ryc-app .

docker run -d \
  --name ryc \
  -p 8000:8000 \
  -e CHOIR_SECRET_KEY="your-very-long-random-secret" \
  -v ryc_data:/app/backend/data \
  ryc-app
```

The `-v ryc_data:/app/backend/data` mount persists the SQLite database and uploaded profile pictures across container restarts.

App available at **http://localhost:8000**.

### Docker Compose (optional)

```yaml
services:
  app:
    build: .
    ports:
      - "8000:8000"
    environment:
      - CHOIR_SECRET_KEY=your-very-long-random-secret
    volumes:
      - ryc_data:/app/backend/data
    restart: unless-stopped

volumes:
  ryc_data:
```

---

## API Overview

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/auth/signup` | — | Register a new account |
| POST | `/auth/login` | — | Obtain a JWT token |
| GET | `/members/` | Member | List all members |
| POST | `/members/` | Admin | Create a member |
| PUT | `/members/{id}` | Admin | Update any member field |
| PUT | `/members/{id}/self` | Self | Update own profile & privacy |
| POST | `/members/{id}/photo` | Self/Admin | Upload profile picture |
| DELETE | `/members/{id}` | Admin | Remove a member |
| GET | `/songs/` | Member | List all songs |
| POST | `/songs/` | Admin | Add a song |
| GET | `/rehearsals/` | Member | List all rehearsals |
| POST | `/rehearsals/` | Admin | Create a rehearsal |
| PUT | `/rehearsals/{id}/attendance` | Admin | Mark attendance |
| GET | `/quarterly/{quarter}` | Member | Get quarterly repertoire |
| GET | `/db-admin` | Admin | SQLAdmin database panel |

Full interactive docs: `http://localhost:8000/docs`

---

## License

Private — Ahenema Kokoben Royal Youth Choir. All rights reserved.
