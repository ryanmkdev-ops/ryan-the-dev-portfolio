from django import template

from core.strings import t as translate

register = template.Library()


@register.simple_tag(takes_context=True)
def t(context, key):
    return translate(key, context.get("lang", "en"))


@register.simple_tag(takes_context=True)
def tr(context, obj, field):
    return obj.tr(field, context.get("lang", "en"))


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


@register.filter
def clean_label(label):
    import re
    return re.sub(r"\s*(\((EN|FR)\)|\b(en|fr))$", "", str(label)).strip().capitalize()
