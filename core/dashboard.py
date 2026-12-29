"""Ryan the dev: private dashboard (replaces the default Django admin for daily use)."""
from datetime import timedelta
from functools import wraps

from django import forms
from django.conf import settings
from django.core.cache import cache
from django.contrib import messages
from django.contrib.auth import views as auth_views
from django.contrib.auth.forms import AuthenticationForm
from django.db.models import Sum
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from .models import (
    FAQ, DailyVisit, Message, Project, ProjectFeature, Service, SiteSettings, Skill,
    Testimonial, TestimonialInvite,
)


def staff_required(view):
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        if not (request.user.is_authenticated and request.user.is_staff):
            return redirect(f"{reverse('dash:login')}?next={request.get_full_path()}")
        return view(request, *args, **kwargs)
    return wrapper


# ---------- forms ----------

class StaffAuthForm(AuthenticationForm):
    def confirm_login_allowed(self, user):
        super().confirm_login_allowed(user)
        if not user.is_staff:
            raise forms.ValidationError("This account can't open the dashboard.", code="no_access")


def model_form(model_cls, field_list):
    return forms.modelform_factory(model_cls, fields=field_list)


# slug: (model, label, singular, fields, columns shown in the list, help text)
CONTENT = {
    "projects": (Project, "Projects", "project",
                 ["title", "kind_en", "kind_fr", "summary_en", "summary_fr", "country", "tags", "image", "url", "status", "featured", "order",
                  "slug", "client_en", "client_fr", "year", "role_en", "role_fr", "problem_en", "problem_fr",
                  "flow_en", "flow_fr", "results_en", "results_fr", "screenshot_long", "testimonial"],
                 ["title", "kind_en", "status", "featured"],
                 "Projects on the Home and Work pages. Each one has its own case-study page."),
    "project-features": (ProjectFeature, "Project features", "feature",
                 ["project", "title_en", "title_fr", "text_en", "text_fr", "image", "order"],
                 ["title_en", "project"],
                 "The “What I built” blocks on each case study: a title, two sentences and a screenshot."),
    "services": (Service, "Services", "service",
                 ["icon", "title_en", "title_fr", "text_en", "text_fr", "order"],
                 ["title_en"],
                 "What you offer, on the Home, Services and Get a quote pages."),
    "faq": (FAQ, "FAQ", "question",
            ["question_en", "question_fr", "answer_en", "answer_fr", "order"],
            ["question_en"],
            "Questions on the FAQ page."),
    "skills": (Skill, "Skills", "skill",
               ["name", "group", "order"],
               ["name", "group"],
               "Tools listed on the About page."),
}

# long forms are split into parts: slug -> [(title, fields)]. A field that is in no part still shows, under "More".
GROUPS = {
    "projects": [
        ("The project", ["title", "kind_en", "kind_fr", "summary_en", "summary_fr", "country", "tags", "url"]),
        ("Pictures", ["image", "screenshot_long"]),
        ("On your website", ["status", "order", "slug", "featured"]),
        ("Case study", ["client_en", "client_fr", "role_en", "role_fr", "year", "testimonial", "problem_en", "problem_fr",
                        "flow_en", "flow_fr", "results_en", "results_fr"]),
    ],
    "settings": [
        ("Availability", ["available"]),
        ("Top of the home page", ["hero_title_en", "hero_title_fr", "hero_sub_en", "hero_sub_fr", "portrait"]),
        ("About page", ["about_en", "about_fr"]),
        ("Contact and socials", ["email", "whatsapp", "github", "instagram", "tiktok", "linkedin"]),
    ],
}

SETTINGS_FIELDS = [
    "available", "hero_title_en", "hero_title_fr", "hero_sub_en", "hero_sub_fr", "portrait",
    "about_en", "about_fr",
    "email", "whatsapp", "github", "instagram", "tiktok", "linkedin",
]


def _nav_counts():
    return {
        "nav_unread": Message.objects.filter(handled=False).count(),
        "nav_pending": Testimonial.objects.filter(approved=False).count(),
    }


def _render(request, template, ctx):
    ctx.update(_nav_counts())
    ctx["content_sections"] = [(slug, c[1]) for slug, c in CONTENT.items()]
    ctx["in_website"] = ctx["section"] in CONTENT or ctx["section"] == "settings"
    return render(request, f"dashboard/{template}", ctx)


def _parts(form, slug):
    """The form's fields as [(title, fields)], in the order of GROUPS."""
    parts, left = [], [f.name for f in form]
    for title, names in GROUPS.get(slug, []):
        parts.append((title, [form[n] for n in names if n in left]))
        left = [n for n in left if n not in names]
    if left:
        parts.append(("More" if parts else "", [form[n] for n in left]))
    return parts


def _cell(obj, name):
    """One value for a list, in words: "Coming soon", not "soon"; "Featured", not "True"."""
    value = getattr(obj, name)
    if isinstance(value, bool):
        return obj._meta.get_field(name).verbose_name.capitalize() if value else ""
    display = getattr(obj, f"get_{name}_display", None)
    return display() if display else value


def _scale(peak):
    """Round numbers for the side of the chart: (top, [marks]), four steps at most."""
    size = 1
    while True:
        for step in (size, 2 * size, 5 * size):
            if peak <= step * 4:
                count = max(2, -(-peak // step)) if step > 1 else 4
                return step * count, [step * i for i in range(count + 1)]
        size *= 10


def _waiting(unread, pending):
    """The first line of the overview."""
    parts = [f"{n} {word}{'' if n == 1 else 's'}" for n, word in ((unread, "message"), (pending, "testimonial")) if n]
    if not parts:
        return "Nobody is waiting for you."
    return f"{' and '.join(parts)} {'is' if unread + pending == 1 else 'are'} waiting for you."


# ---------- auth ----------

def _client_ip(request):
    fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
    return (fwd.split(",")[0].strip() if fwd else request.META.get("REMOTE_ADDR", "")) or "unknown"


class LoginView(auth_views.LoginView):
    """The dashboard login. After LOGIN_FAIL_LIMIT wrong passwords from one address it locks for LOGIN_LOCK_SECONDS."""
    template_name = "dashboard/login.html"
    authentication_form = StaffAuthForm
    redirect_authenticated_user = True

    def _key(self):
        return "login-fails:" + _client_ip(self.request)

    def _locked(self):
        return cache.get(self._key(), 0) >= settings.LOGIN_FAIL_LIMIT

    def post(self, request, *args, **kwargs):
        if self._locked():
            form = self.get_form()
            form.errors.clear()
            form.add_error(None, "Too many wrong passwords. Try again in 15 minutes.")
            return self.render_to_response(self.get_context_data(form=form), status=429)
        return super().post(request, *args, **kwargs)

    def form_invalid(self, form):
        key = self._key()
        cache.set(key, cache.get(key, 0) + 1, settings.LOGIN_LOCK_SECONDS)
        return super().form_invalid(form)

    def form_valid(self, form):
        cache.delete(self._key())
        return super().form_valid(form)

    def get_default_redirect_url(self):
        return reverse("dash:home")


@require_POST
def logout_view(request):
    from django.contrib.auth import logout
    logout(request)
    return redirect("dash:login")


# ---------- overview ----------

@staff_required
def home(request):
    today = timezone.localdate()
    start = today - timedelta(days=29)
    rows = {v.date: v for v in DailyVisit.objects.filter(date__gte=start)}
    days = []
    for i in range(30):
        d = start + timedelta(days=i)
        v = rows.get(d)
        days.append({"date": d, "visitors": v.visitors if v else 0, "views": v.page_views if v else 0})
    top, marks = _scale(max(d["visitors"] for d in days))
    for i, d in enumerate(days):
        d["h"] = round(d["visitors"] / top * 100, 2)
        d["before"] = d["visitors"] - days[i - 1]["visitors"] if i else None
        d["named"] = (29 - i) % 7 == 0  # one date a week under the chart, counted back from today
    week = sum(d["visitors"] for d in days[-7:])
    prev_week = sum(d["visitors"] for d in days[-14:-7])
    totals = DailyVisit.objects.aggregate(v=Sum("visitors"), p=Sum("page_views"))
    counts = _nav_counts()
    waiting = counts["nav_unread"] + counts["nav_pending"]
    return _render(request, "home.html", {
        "section": "home",
        "headline": _waiting(counts["nav_unread"], counts["nav_pending"]),
        # one orange key for each person waiting, teal when it is all done
        "keys": ",".join(["ask"] * min(waiting, 6) + ["mark", "enter"] if waiting else ["enter", "open", "slash", "close", "enter"]),
        "days": days,
        "marks": [(m, round(m / top * 100, 2)) for m in marks],
        "week": week,
        "trend": week - prev_week,
        "trend_abs": abs(week - prev_week),
        "month": sum(d["visitors"] for d in days),
        "total_visitors": totals["v"] or 0,
        "total_views": totals["p"] or 0,
        "latest": Message.objects.all()[:5],
        "areas": [(slug, c[1], c[0].objects.count()) for slug, c in CONTENT.items()],
    })


@staff_required
@require_POST
def toggle_available(request):
    s = SiteSettings.load()
    s.available = not s.available
    s.save()
    messages.success(request, "Marked as available for projects." if s.available else "Marked as not available.")
    return redirect(request.POST.get("next") or "dash:home")


# ---------- inbox ----------

@staff_required
def inbox(request):
    show = request.GET.get("show", "new")
    qs = Message.objects.all()
    if show == "new":
        qs = qs.filter(handled=False)
    elif show == "done":
        qs = qs.filter(handled=True)
    kind = request.GET.get("kind")
    if kind in ("message", "call"):
        qs = qs.filter(kind=kind)
    return _render(request, "inbox.html", {"section": "inbox", "items": qs, "show": show, "kind": kind or ""})


@staff_required
def message_detail(request, pk):
    msg = get_object_or_404(Message, pk=pk)
    wa = "".join(c for c in msg.phone if c.isdigit())
    return _render(request, "message.html", {"section": "inbox", "m": msg, "wa": wa})


@staff_required
@require_POST
def message_toggle(request, pk):
    msg = get_object_or_404(Message, pk=pk)
    msg.handled = not msg.handled
    msg.save(update_fields=["handled"])
    messages.success(request, "Marked as done." if msg.handled else "Moved back to new.")
    return redirect(request.POST.get("next") or "dash:inbox")


@staff_required
@require_POST
def message_delete(request, pk):
    get_object_or_404(Message, pk=pk).delete()
    messages.success(request, "Message deleted.")
    return redirect("dash:inbox")


# ---------- testimonials ----------

class InviteForm(forms.ModelForm):
    class Meta:
        model = TestimonialInvite
        fields = ["client_label"]
        labels = {"client_label": "Client (only you see this)"}


@staff_required
def testimonials(request):
    form = InviteForm(request.POST or None)
    new_link = None
    if request.method == "POST" and form.is_valid():
        inv = form.save()
        new_link = request.build_absolute_uri(reverse("testimonial", args=[inv.token]))
        messages.success(request, f"Link ready for {inv.client_label}. Copy it and send it to them.")
        form = InviteForm()
    invites = [
        (i, request.build_absolute_uri(reverse("testimonial", args=[i.token])))
        for i in TestimonialInvite.objects.all()[:30]
    ]
    return _render(request, "testimonials.html", {
        "section": "testimonials",
        "form": form,
        "new_link": new_link,
        "pending": Testimonial.objects.filter(approved=False),
        "approved": Testimonial.objects.filter(approved=True),
        "invites": invites,
    })


@staff_required
@require_POST
def testimonial_toggle(request, pk):
    t = get_object_or_404(Testimonial, pk=pk)
    t.approved = not t.approved
    t.save(update_fields=["approved"])
    messages.success(request, "Now visible on your home page." if t.approved else "Hidden from the site.")
    return redirect("dash:testimonials")


@staff_required
@require_POST
def testimonial_delete(request, pk):
    get_object_or_404(Testimonial, pk=pk).delete()
    messages.success(request, "Testimonial deleted.")
    return redirect("dash:testimonials")


@staff_required
@require_POST
def invite_delete(request, pk):
    get_object_or_404(TestimonialInvite, pk=pk).delete()
    messages.success(request, "Link cancelled. It no longer works.")
    return redirect("dash:testimonials")


# ---------- content (generic) ----------

def _content(slug):
    if slug not in CONTENT:
        raise Http404
    return CONTENT[slug]


@staff_required
def content_list(request, slug):
    model, label, singular, fields, columns, help_text = _content(slug)
    rows = [(obj, getattr(obj, columns[0]), [v for v in (_cell(obj, c) for c in columns[1:]) if v]) for obj in model.objects.all()]
    return _render(request, "content_list.html", {
        "section": slug, "slug": slug, "label": label, "singular": singular,
        "rows": rows, "help": help_text,
    })


@staff_required
def content_edit(request, slug, pk=None):
    model, label, singular, fields, columns, help_text = _content(slug)
    obj = get_object_or_404(model, pk=pk) if pk else None
    Form = model_form(model, fields)
    form = Form(request.POST or None, request.FILES or None, instance=obj)
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, f"{singular.capitalize()} saved.")
        return redirect("dash:content", slug=slug)
    return _render(request, "form.html", {
        "section": slug, "slug": slug, "label": label, "form": form, "obj": obj, "parts": _parts(form, slug),
        "title": f"Edit {singular}" if obj else f"New {singular}", "name": getattr(obj, columns[0]) if obj else f"New {singular}",
        "back": reverse("dash:content", args=[slug]),
    })


@staff_required
@require_POST
def content_delete(request, slug, pk):
    model, *_ = _content(slug)
    get_object_or_404(model, pk=pk).delete()
    messages.success(request, "Deleted.")
    return redirect("dash:content", slug=slug)


# ---------- settings ----------

@staff_required
def settings_view(request):
    Form = model_form(SiteSettings, SETTINGS_FIELDS)
    form = Form(request.POST or None, request.FILES or None, instance=SiteSettings.load())
    if request.method == "POST" and form.is_valid():
        form.save()
        messages.success(request, "Site settings saved.")
        return redirect("dash:settings")
    return _render(request, "form.html", {
        "section": "settings", "form": form, "parts": _parts(form, "settings"), "title": "Site settings", "name": "Site settings",
        "help": "Your headline, photo, About text, contact details and social links.",
    })
