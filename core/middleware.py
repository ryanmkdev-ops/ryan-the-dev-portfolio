from django.conf import settings
from django.db.models import F
from django.utils import timezone

from .models import DailyVisit

SKIP_PREFIXES = ("/" + settings.DASHBOARD_PATH, "/static", "/media", "/favicon", "/robots", "/sitemap", "/i18n")
BOT_HINTS = ("bot", "spider", "crawl", "slurp", "preview", "headless")


class VisitCounterMiddleware:
    """Counts daily visitors (one per session per day) and page views. No third parties."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        try:
            self._count(request, response)
        except Exception:
            pass
        return response

    def _count(self, request, response):
        if request.method != "GET" or response.status_code != 200:
            return
        if request.path.startswith(SKIP_PREFIXES):
            return
        if getattr(request, "user", None) and request.user.is_staff:
            return
        agent = request.META.get("HTTP_USER_AGENT", "").lower()
        if not agent or any(h in agent for h in BOT_HINTS):
            return
        today = timezone.localdate()
        DailyVisit.objects.get_or_create(date=today)
        new_visitor = request.session.get("seen_day") != str(today)
        if new_visitor:
            request.session["seen_day"] = str(today)
        DailyVisit.objects.filter(date=today).update(
            page_views=F("page_views") + 1,
            visitors=F("visitors") + (1 if new_visitor else 0),
        )
