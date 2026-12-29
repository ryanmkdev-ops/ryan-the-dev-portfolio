from django import template

from core.strings import t as translate

register = template.Library()


@register.simple_tag(takes_context=True)
def t(context, key):
    return translate(key, context.get("lang", "en"))


@register.simple_tag(takes_context=True)
def tr(context, obj, field):
    return obj.tr(field, context.get("lang", "en"))


@register.simple_tag(takes_context=True)
def ptitle(context, project):
    """Project titles are stored in English only: in French, show the French project type."""
    return (project.kind_fr or project.title) if context.get("lang") == "fr" else project.title


@register.simple_tag(takes_context=True)
def svc(context, service, part):
    """The short home-page line for a service ("was": the problem, "fix": what changes). A service added later uses its own text."""
    key = f"{part}_{service.icon}"
    line = translate(key, context.get("lang", "en"))
    return line if line != key else service.tr("text" if part == "fix" else "title", context.get("lang", "en"))


@register.filter
def first_part(value):
    return str(value).split("|")[0]


@register.filter
def widget_kind(bound_field):
    w = bound_field.field.widget
    name = type(w).__name__
    if name == "CheckboxInput":
        return "checkbox"
    if "File" in name:
        return "file"
    if name == "Textarea":
        return "textarea"
    if "Select" in name:
        return "select"
    return "text"


@register.filter
def lang_suffix(name):
    return name[-2:].upper() if name.endswith(("_en", "_fr")) else ""


# field names that need better words, or their own capitals
LABELS = {
    "Url": "Link to the live site", "Kind": "Type", "Slug": "Page address", "Country": "Country code", "Screenshot long": "Tall screenshot",
    "Hero title": "Headline", "Hero sub": "Line under the headline", "About": "About text", "Order": "Position", "Portrait": "Your photo",
    "Whatsapp": "WhatsApp", "Github": "GitHub", "Tiktok": "TikTok", "Linkedin": "LinkedIn",
}


@register.filter
def clean_label(label):
    import re
    name = re.sub(r"\s*(\((EN|FR)\)|\b(en|fr))$", "", str(label)).strip().capitalize()
    return LABELS.get(name, name)
