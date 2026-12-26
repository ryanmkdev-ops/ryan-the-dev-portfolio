import logging
import re
from datetime import timedelta

from django.conf import settings
from django.contrib import messages
from django.core.mail import send_mail
from django.db import DatabaseError
from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_GET

from .forms import CallForm, MessageForm, TestimonialForm
from .models import FAQ, Message, Project, Service, SiteSettings, Skill, Testimonial, TestimonialInvite
from .strings import t


def _lang(request):
    return (getattr(request, "LANGUAGE_CODE", "en") or "en")[:2]


log = logging.getLogger(__name__)


def _alert(subject, body):
    """The request is already saved, so a mail problem must never look like a failed request."""
    if settings.ALERT_EMAIL:
        try:
            send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [settings.ALERT_EMAIL], fail_silently=True)
        except Exception:
            log.exception("alert email not sent")


def _just_sent(msg):
    """The same request again within ten minutes: someone pressed "Try again" after a slow connection."""
    same = {f: getattr(msg, f) for f in ("kind", "name", "email", "phone", "subject", "body", "preferred_time")}
    return Message.objects.filter(created__gte=timezone.now() - timedelta(minutes=10), **same).exists()


def _portrait_custom():
    """A portrait uploaded in the dashboard replaces the built-in one ("portrait….webp" is the seed)."""
    portrait = SiteSettings.load().portrait
    return bool(portrait) and not re.fullmatch(r"site/portrait(_\w{7})?\.webp", portrait.name)


def home(request):
    return render(request, "core/home.html", {
        "page": "home",
        "portrait_custom": _portrait_custom(),
        "projects": Project.objects.all()[:1],
        "services": Service.objects.all(),
        "testimonials": Testimonial.objects.filter(approved=True)[:6],
    })


def projects(request):
    return render(request, "core/projects.html", {"page": "projects", "projects": Project.objects.all()})


def project_detail(request, slug):
    p = get_object_or_404(Project, slug=slug)
    items = list(Project.objects.all())
    nxt = items[(items.index(p) + 1) % len(items)] if len(items) > 1 else None
    return render(request, "core/project_detail.html", {
        "page": "projects", "p": p, "next": nxt,
        "features": p.features.all(), "steps": p.flow_steps(_lang(request)),
    })


def services(request):
    return render(request, "core/services.html", {"page": "services", "services": Service.objects.all()})


def about(request):
    tools = Skill.objects.values_list("name", flat=True)
    return render(request, "core/about.html", {"page": "about", "portrait_custom": _portrait_custom(), "tools": tools})


def faq(request):
    return render(request, "core/faq.html", {"page": "faq", "faqs": FAQ.objects.all()})


def privacy(request):
    return render(request, "core/privacy.html", {"page": "privacy"})


def contact(request):
    lang = _lang(request)
    kind = request.POST.get("kind") or request.GET.get("tab") or "message"
    mform = MessageForm(prefix="m", initial={"subject": request.GET.get("subject", "")[:150]})
    cform = CallForm(prefix="c")
    live = "application/json" in request.headers.get("Accept", "")  # sent by site.js, which shows the result screens
    status = 200
    if request.method == "POST":
        form = CallForm(request.POST, prefix="c") if kind == "call" else MessageForm(request.POST, prefix="m")
        if form.is_valid():
            msg = form.save(commit=False)
            msg.kind = kind
            msg.language = lang
            try:
                if not _just_sent(msg):
                    msg.save()
                    _alert(
                        f"[Portfolio] New {msg.get_kind_display().lower()} from {msg.name}",
                        f"Name: {msg.name}\nEmail: {msg.email}\nPhone: {msg.phone}\n"
                        f"Subject: {msg.subject}\nWhen: {msg.preferred_time}\n\n{msg.body}",
                    )
            except DatabaseError:
                log.exception("quote request not saved")
                if live:
                    return JsonResponse({"ok": False}, status=503)
                messages.error(request, f"{t('r_fail', lang)}. {t('r_fail_form', lang)}")
            else:
                if live:
                    return JsonResponse({"ok": True})
                messages.success(request, t("sent_call" if kind == "call" else "sent_msg", lang))
                return redirect(reverse("contact") + ("?tab=call#sent" if kind == "call" else "#sent"))
        elif live:
            status = 422
        if kind == "call":
            cform = form
        else:
            mform = form
    return render(request, "core/contact.html", {"page": "contact", "mform": mform, "cform": cform, "kind": kind, "picked": request.GET.get("service", "")}, status=status)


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
        _alert(f"[Portfolio] New testimonial from {item.name}", f"{item.quote}\n\nApprove it in your dashboard: {request.build_absolute_uri(reverse('dash:testimonials'))}")
        messages.success(request, t("t_done", lang))
        return render(request, "core/testimonial.html", {"done": True})
    return render(request, "core/testimonial.html", {"form": form})


@require_GET
def robots(request):
    lines = ["User-agent: *", "Disallow: /t/", f"Sitemap: {request.build_absolute_uri('/sitemap.xml')}"]
    return HttpResponse("\n".join(lines), content_type="text/plain")


def not_found(request, exception=None):
    return render(request, "404.html", status=404)
