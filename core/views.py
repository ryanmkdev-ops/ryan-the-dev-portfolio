from django.conf import settings
from django.contrib import messages
from django.core.mail import send_mail
from django.http import HttpResponse, JsonResponse
from django.utils.html import escape
from django.utils.safestring import mark_safe
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.views.decorators.http import require_GET

from .forms import CallForm, MessageForm, TestimonialForm
from .models import FAQ, ProcessStep, Project, Service, Skill, Stat, Testimonial, TestimonialInvite
from .strings import t


def _lang(request):
    return (getattr(request, "LANGUAGE_CODE", "en") or "en")[:2]


def _alert(subject, body):
    if settings.ALERT_EMAIL:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [settings.ALERT_EMAIL], fail_silently=True)


TOOLS = [
    ("Django", "icons/django.svg"), ("FastAPI", "icons/fastapi.svg"), ("PostgreSQL", "icons/postgres.svg"),
    ("React", "icons/react.svg"), ("Flutter", "icons/flutter.svg"), ("Figma", "icons/figma.svg"),
    ("Git", "icons/git-icon.svg"), ("Linux", "icons/linux-tux.svg"),
]


def _statement(lang):
    text, strong = t("statement", lang), t("statement_strong", lang)
    html = escape(text).replace(escape(strong), f"<strong>{escape(strong)}</strong>", 1)
    return mark_safe(html)


def home(request):
    return render(request, "core/home.html", {
        "page": "home",
        "projects": Project.objects.all()[:3],
        "services": Service.objects.all(),
        "steps": ProcessStep.objects.all(),
        "faqs": FAQ.objects.all(),
        "testimonial": Testimonial.objects.filter(approved=True).first(),
        "tools": [{"name": n, "icon": i} for n, i in TOOLS],
        "statement_html": _statement(_lang(request)),
    })


def to_section(anchor):
    def view(request):
        return redirect(reverse("home") + "#" + anchor, permanent=True)
    return view


def privacy(request):
    return render(request, "core/privacy.html", {"page": "privacy"})


def contact(request):
    lang = _lang(request)
    if request.method != "POST":
        return redirect(reverse("home") + "#quote")
    form = MessageForm(request.POST)
    wants_json = "application/json" in request.headers.get("Accept", "")
    if form.is_valid():
        msg = form.save(commit=False)
        msg.kind = "call" if request.POST.get("call") else "message"
        msg.language = lang
        msg.save()
        _alert(
            f"[Portfolio] New {msg.get_kind_display().lower()} from {msg.name}",
            f"Name: {msg.name}\nEmail: {msg.email}\nPhone: {msg.phone}\nNeed: {msg.subject}\n\n{msg.body}",
        )
        if wants_json:
            return JsonResponse({"ok": True})
        messages.success(request, t("sent", lang))
        return redirect(reverse("home") + "#quote")
    if wants_json:
        return JsonResponse({"ok": False, "errors": form.errors}, status=400)
    return redirect(reverse("home") + "#quote")


def testimonial(request, token):
    invite = get_object_or_404(TestimonialInvite, token=token)
    lang = _lang(request)
    if invite.used:
        return render(request, "core/testimonial.html", {"invalid": True}, status=410)
    form = TestimonialForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        item = form.save(commit=False)
        item.invite = invite
        item.save()
        invite.used = True
        invite.save(update_fields=["used"])
        _alert(f"[Portfolio] New testimonial from {item.name}", f"{item.quote}\n\nApprove it in your dashboard: /dashboard/testimonials/")
        messages.success(request, t("t_done", lang))
        return render(request, "core/testimonial.html", {"done": True})
    return render(request, "core/testimonial.html", {"form": form})


@require_GET
def robots(request):
    lines = ["User-agent: *", "Disallow: /admin/", "Disallow: /dashboard/", "Disallow: /django-admin/", "Disallow: /t/", f"Sitemap: {request.build_absolute_uri('/sitemap.xml')}"]
    return HttpResponse("\n".join(lines), content_type="text/plain")


def not_found(request, exception=None):
    return render(request, "404.html", status=404)
