from django.utils.translation import get_language

from .models import Service, SiteSettings


def site(request):
    lang = (get_language() or "en")[:2]
    if lang not in ("en", "fr"):
        lang = "en"
    return {"site": SiteSettings.load(), "lang": lang, "nav_services": Service.objects.all()}
