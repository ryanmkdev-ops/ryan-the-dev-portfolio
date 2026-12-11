import uuid

from django.db import models
from django.utils import timezone


class Bilingual(models.Model):
    """Helper: `obj.tr('title', 'fr')` returns title_fr, falling back to title_en."""

    class Meta:
        abstract = True

    def tr(self, field, lang):
        value = getattr(self, f"{field}_{lang}", "") or ""
        return value or getattr(self, f"{field}_en", "")


class SiteSettings(Bilingual):
    available = models.BooleanField("Show 'Available for new projects'", default=True)
    hero_title_en = models.CharField(max_length=120, default="Ticketing, booking and Mobile Money for Zambia and the DRC")
    hero_title_fr = models.CharField(max_length=120, default="Billetterie, réservation et Mobile Money en Zambie et en RDC")
    hero_sub_en = models.TextField(blank=True)
    hero_sub_fr = models.TextField(blank=True)
    about_en = models.TextField(blank=True)
    about_fr = models.TextField(blank=True)
    value_en = models.CharField("Working value (EN)", max_length=200, blank=True)
    value_fr = models.CharField("Working value (FR)", max_length=200, blank=True)
    portrait = models.ImageField(upload_to="site/", blank=True, help_text="Transparent PNG/WebP cutout")
    email = models.EmailField(blank=True)
    whatsapp = models.CharField(max_length=30, blank=True, help_text="International format, e.g. +260965546355")
    github = models.URLField(blank=True)
    instagram = models.URLField(blank=True)
    tiktok = models.URLField(blank=True)
    linkedin = models.URLField(blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "Site settings"

    def __str__(self):
        return "Site settings"

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    @property
    def whatsapp_digits(self):
        return "".join(c for c in self.whatsapp if c.isdigit())


class Stat(Bilingual):
    value = models.CharField(max_length=20, help_text="e.g. 2, 24h, EN/FR")
    label_en = models.CharField(max_length=60)
    label_fr = models.CharField(max_length=60)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return f"{self.value} {self.label_en}"


class Service(Bilingual):
    icon = models.CharField(max_length=20, default="web", help_text="web, app, mobile, pay, ticket, more")
    title_en = models.CharField(max_length=80)
    title_fr = models.CharField(max_length=80)
    text_en = models.TextField()
    text_fr = models.TextField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.title_en


class ProcessStep(Bilingual):
    title_en = models.CharField(max_length=60)
    title_fr = models.CharField(max_length=60)
    text_en = models.TextField()
    text_fr = models.TextField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return self.title_en


class Project(Bilingual):
    STATUS = [("live", "Live"), ("soon", "Coming soon")]
    title = models.CharField(max_length=100)
    kind_en = models.CharField("Type (EN)", max_length=80, help_text="e.g. Ticketing system")
    kind_fr = models.CharField("Type (FR)", max_length=80)
    summary_en = models.TextField()
    summary_fr = models.TextField()
    country = models.CharField(max_length=2, default="ZM", help_text="ISO code: ZM, CD …")
    tags = models.CharField(max_length=200, help_text="Comma separated: Django, QR, PDF")
    image = models.ImageField(upload_to="projects/", blank=True)
    url = models.URLField(blank=True)
    status = models.CharField(max_length=4, choices=STATUS, default="live")
    featured = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)
    # case study
    slug = models.SlugField(max_length=80, blank=True, help_text="The page address: /work/<slug>/. Filled from the title if empty.")
    client_en = models.CharField("Client (EN)", max_length=120, blank=True, help_text="e.g. A church in Likasi, DRC")
    client_fr = models.CharField("Client (FR)", max_length=120, blank=True)
    year = models.PositiveSmallIntegerField(null=True, blank=True)
    role_en = models.CharField("My role (EN)", max_length=120, blank=True, help_text="e.g. Design and full-stack development")
    role_fr = models.CharField("My role (FR)", max_length=120, blank=True)
    problem_en = models.TextField("The problem (EN)", blank=True)
    problem_fr = models.TextField("The problem (FR)", blank=True)
    flow_en = models.TextField("How it works (EN)", blank=True, help_text="One step per line")
    flow_fr = models.TextField("How it works (FR)", blank=True, help_text="One step per line")
    results_en = models.TextField("Results (EN)", blank=True, help_text="Only real numbers. Leave empty to hide the section.")
    results_fr = models.TextField("Results (FR)", blank=True)
    screenshot_long = models.ImageField(upload_to="projects/", blank=True, help_text="A tall full-page screenshot: it scrolls inside the browser frame on hover")
    testimonial = models.ForeignKey("Testimonial", null=True, blank=True, on_delete=models.SET_NULL, help_text="An approved testimonial from this client")

    class Meta:
        ordering = ["-featured", "order"]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            from django.utils.text import slugify
            self.slug = slugify(self.title)[:80]
        super().save(*args, **kwargs)

    def get_absolute_url(self):
        from django.urls import reverse
        return reverse("project", args=[self.slug]) if self.slug else reverse("projects")

    def flow_steps(self, lang):
        return [line.strip(" -•\t") for line in self.tr("flow", lang).splitlines() if line.strip()]

    @property
    def tag_list(self):
        return [t.strip() for t in self.tags.split(",") if t.strip()]

    @property
    def flag(self):
        code = self.country.upper()
        if len(code) != 2:
            return ""
        return "".join(chr(0x1F1E6 + ord(c) - ord("A")) for c in code)


class ProjectFeature(Bilingual):
    project = models.ForeignKey(Project, related_name="features", on_delete=models.CASCADE)
    title_en = models.CharField(max_length=100)
    title_fr = models.CharField(max_length=100)
    text_en = models.TextField()
    text_fr = models.TextField()
    image = models.ImageField(upload_to="projects/features/", blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["project", "order"]
        verbose_name = "Project feature"

    def __str__(self):
        return f"{self.project.title}: {self.title_en}"


class FAQ(Bilingual):
    question_en = models.CharField(max_length=200)
    question_fr = models.CharField(max_length=200)
    answer_en = models.TextField()
    answer_fr = models.TextField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order"]
        verbose_name = "FAQ"
        verbose_name_plural = "FAQ"

    def __str__(self):
        return self.question_en


class Skill(models.Model):
    GROUPS = [("front", "Frontend"), ("back", "Backend"), ("mobile", "Mobile"), ("tools", "Tools")]
    name = models.CharField(max_length=40)
    group = models.CharField(max_length=10, choices=GROUPS)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["group", "order"]

    def __str__(self):
        return self.name


class Message(models.Model):
    KINDS = [("message", "Message"), ("call", "Call request")]
    kind = models.CharField(max_length=10, choices=KINDS, default="message")
    name = models.CharField(max_length=100)
    email = models.EmailField()
    phone = models.CharField(max_length=30, blank=True)
    subject = models.CharField(max_length=150, blank=True)
    body = models.TextField(blank=True)
    preferred_time = models.CharField(max_length=100, blank=True)
    language = models.CharField(max_length=2, default="en")
    created = models.DateTimeField(auto_now_add=True)
    handled = models.BooleanField(default=False)

    class Meta:
        ordering = ["handled", "-created"]
        verbose_name = "Inbox item"
        verbose_name_plural = "Inbox"

    def __str__(self):
        return f"{self.get_kind_display()} — {self.name}"


class TestimonialInvite(models.Model):
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False)
    client_label = models.CharField(max_length=100, help_text="For you only, e.g. 'Church Likasi'")
    created = models.DateTimeField(auto_now_add=True)
    used = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created"]

    def __str__(self):
        return self.client_label


class Testimonial(models.Model):
    invite = models.OneToOneField(TestimonialInvite, null=True, blank=True, on_delete=models.SET_NULL)
    name = models.CharField(max_length=100)
    role = models.CharField(max_length=100, blank=True, help_text="e.g. Owner, Cake shop")
    quote = models.TextField(max_length=600)
    rating = models.PositiveSmallIntegerField(default=5)
    approved = models.BooleanField(default=False)
    created = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created"]

    def __str__(self):
        return f"{self.name} ({'approved' if self.approved else 'pending'})"


class DailyVisit(models.Model):
    date = models.DateField(unique=True, default=timezone.localdate)
    visitors = models.PositiveIntegerField(default=0)
    page_views = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-date"]

    def __str__(self):
        return str(self.date)
