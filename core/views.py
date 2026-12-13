from django.conf import settings
from django.contrib import messages
from django.core.mail import send_mail
from django.http import HttpResponse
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


def home(request):
    church = Project.objects.filter(slug="church-ticketing-system").first()
    return render(request, "core/home.html", {
        "page": "home",
        # the hero laptop reuses the uploaded screenshot, so the browser downloads it once
        "church_shot": church.screenshot_long.url if church and church.screenshot_long else "",
        "projects": Project.objects.all()[:3],
        "services": Service.objects.all(),
        "steps": ProcessStep.objects.all(),
        "stats": Stat.objects.all(),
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
    skills = {}
    for s in Skill.objects.all():
        skills.setdefault(s.group, []).append(s.name)
    groups = [(key, skills.get(key, [])) for key, _ in Skill.GROUPS]
    return render(request, "core/services.html", {
        "page": "services",
        "services": Service.objects.all(),
        "steps": ProcessStep.objects.all(),
        "groups": groups,
    })


def about(request):
    return render(request, "core/about.html", {"page": "about", "stats": Stat.objects.all()})


def faq(request):
    return render(request, "core/faq.html", {"page": "faq", "faqs": FAQ.objects.all()})


def privacy(request):
    return render(request, "core/privacy.html", {"page": "privacy"})


def contact(request):
    lang = _lang(request)
    kind = request.POST.get("kind") or request.GET.get("tab") or "message"
    mform = MessageForm(prefix="m")
    cform = CallForm(prefix="c")
    if request.method == "POST":
        form = CallForm(request.POST, prefix="c") if kind == "call" else MessageForm(request.POST, prefix="m")
        if form.is_valid():
            msg = form.save(commit=False)
            msg.kind = kind
            msg.language = lang
            msg.save()
            _alert(
                f"[Portfolio] New {msg.get_kind_display().lower()} from {msg.name}",
                f"Name: {msg.name}\nEmail: {msg.email}\nPhone: {msg.phone}\n"
                f"Subject: {msg.subject}\nWhen: {msg.preferred_time}\n\n{msg.body}",
            )
            messages.success(request, t("sent_call" if kind == "call" else "sent_msg", lang))
            return redirect(reverse("contact") + ("?tab=call" if kind == "call" else ""))
        if kind == "call":
            cform = form
        else:
            mform = form
    return render(request, "core/contact.html", {"page": "contact", "mform": mform, "cform": cform, "kind": kind})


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
