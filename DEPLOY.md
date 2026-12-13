# Ryan The Dev — run & deploy

## Run on this computer

```bash
cd "Ryan Portfolio"
source venv/bin/activate
python manage.py runserver 8010
```

Site: http://localhost:8010 · Dashboard: a secret address, print it with `python manage.py dashboard_url`
Your local login is in `.local-admin.txt` (never commit it). `/admin/`, `/dashboard/` and `/django-admin/` are deliberately 404. The plain Django admin backup lives under the secret address at `/<secret>/django/`. After 5 wrong passwords the login locks for 15 minutes. To choose the address yourself, set `DASHBOARD_PATH=...` in `.env`.

## What you can edit in the dashboard

| Section | What it controls |
| --- | --- |
| Site settings | "Available" badge on/off, hero headline (EN/FR), portrait, About text, working value, email, WhatsApp, socials |
| Projects | Cards on Home + Work: text EN/FR, screenshot, country, tags, live/coming soon, featured |
| Services, Process steps, Stats, FAQ, Skills | Everything on Services/Home/FAQ |
| Inbox | Messages and call requests from the Contact page — tick "handled" when done |
| Testimonial invites | Add one per client → copy the link → send it to the client. Each link works once |
| Testimonials | Tick **approved** to show one on the home page |
| Daily visits | Visitors and page views per day |

## Deploy on PythonAnywhere (free plan)

1. Push this folder to GitHub (`ryanmkdev-ops`), then in a PythonAnywhere **Bash console**:
   ```bash
   git clone https://github.com/ryanmkdev-ops/<repo>.git portfolio
   cd portfolio
   python3.13 -m venv venv && source venv/bin/activate
   pip install -r requirements.txt
   ```
2. Create `portfolio/.env` (copy `.env.example`) and fill it in:
   - `SECRET_KEY` — run `python -c "import secrets;print(secrets.token_urlsafe(50))"`
   - `DEBUG=0`
   - `ALLOWED_HOSTS=<username>.pythonanywhere.com`
   - `EMAIL_HOST_USER` + `EMAIL_HOST_PASSWORD` — your Gmail and a **Gmail app password**
     (Google account → Security → 2-Step Verification → App passwords). Leave empty to turn alerts off.
3. Set up the database and files:
   ```bash
   python manage.py migrate
   python manage.py seed
   python manage.py collectstatic --noinput
   python manage.py createsuperuser
   ```
4. **Web tab** → Add a new web app → *Manual configuration* → Python 3.13.
   - Virtualenv: `/home/<username>/portfolio/venv`
   - WSGI file: replace its contents with
     ```python
     import os, sys
     path = "/home/<username>/portfolio"
     if path not in sys.path:
         sys.path.insert(0, path)
     os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
     from django.core.wsgi import get_wsgi_application
     application = get_wsgi_application()
     ```
   - Static files: URL `/static/` → `/home/<username>/portfolio/staticfiles`
   - Static files: URL `/media/` → `/home/<username>/portfolio/media`
   - Turn on **Force HTTPS**, then **Reload**.

Updating later: `git pull`, then `python manage.py migrate && python manage.py collectstatic --noinput`, then Reload.

Free plan notes: 512 MB disk, the address is `<username>.pythonanywhere.com`, and you must log in and click
"Run until 1 month from today" on the Web tab at least once a month to keep it online
(PythonAnywhere emails you a week before it would switch off).

## Live

- Site: https://ryanthedev.pythonanywhere.com (PythonAnywhere account `ryanthedev`)
- Code on the server: `/home/ryanthedev/portfolio` · virtualenv: `/home/ryanthedev/portfolio/venv`
- Update the live site after pushing changes — in a PythonAnywhere Bash console:
  ```bash
  cd ~/portfolio && git pull && source venv/bin/activate && python manage.py migrate && python manage.py case_studies && python manage.py optimize_images && python manage.py collectstatic --noinput
  ```
  then click **Reload** on the Web tab.


## Images

After uploading big photos or screenshots in the dashboard, run `python manage.py optimize_images` on the server: it resizes and recompresses them for phones and slow mobile data.
